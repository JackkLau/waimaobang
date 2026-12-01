package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
)

func lockSalesEmails(ctx context.Context, tx *sql.Tx, emails ...string) error {
	keys := make(map[string]bool)
	for _, email := range emails {
		key := strings.ToLower(strings.TrimSpace(email))
		if key != "" {
			keys[key] = true
		}
	}
	ordered := make([]string, 0, len(keys))
	for key := range keys {
		ordered = append(ordered, key)
	}
	sort.Strings(ordered)
	for _, key := range ordered {
		if _, e := tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(hashtextextended($1,851228735))", key); e != nil {
			return e
		}
	}
	return nil
}
func salesSuppressed(ctx context.Context, tx *sql.Tx, email string) (bool, error) {
	if err := lockSalesEmails(ctx, tx, email); err != nil {
		return false, err
	}
	var denied bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM sales_record_list WHERE kind='contact' AND lower(attrs->>'email')=lower($1) AND COALESCE(attrs->>'refusedAt','')<>'')`, email).Scan(&denied)
	return denied, err
}

// The caller holds the email advisory lock through customer creation.
func salesLeadEmailExists(ctx context.Context, tx *sql.Tx, email string) (bool, error) {
	var found bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT 1 FROM customers WHERE lower(email)=lower($1)
		UNION ALL SELECT 1 FROM sales_record_list WHERE kind='contact' AND lower(attrs->>'email')=lower($1))`, email).Scan(&found)
	return found, err
}

type importLead struct{ Company, Contact, Email, Country, Source, Campaign, CollectedAt string }

func (a *app) salesImport(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct{ Rows []importLead }
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if len(v.Rows) == 0 || len(v.Rows) > 100 {
		return "", invalid("每批可导入1至100行")
	}
	if err := lockContactDirectory(ctx, tx); err != nil {
		return "", err
	}
	emails := make([]string, 0, len(v.Rows))
	for _, row := range v.Rows {
		emails = append(emails, row.Email)
	}
	if err := lockSalesEmails(ctx, tx, emails...); err != nil {
		return "", err
	}
	for i, row := range v.Rows {
		f := customerFields{row.Company, row.Contact, row.Email, row.Country}
		if !f.valid() || !clean(&row.Source, 160, true) {
			return "", invalid("第" + strconv.Itoa(i+1) + "行缺少有效联系信息或来源")
		}
		blocked, e := salesSuppressed(ctx, tx, f.Email)
		if e != nil {
			return "", e
		}
		if blocked {
			return "", conflict("拒联联系人：" + f.Email)
		}
		duplicate, e := salesLeadEmailExists(ctx, tx, f.Email)
		if e != nil {
			return "", e
		}
		if duplicate {
			return "", conflict("第" + strconv.Itoa(i+1) + "行邮箱已登记在客户或联系人名下")
		}
		raw, _ := json.Marshal(f)
		id, e := a.customer(ctx, tx, "", raw)
		if e != nil {
			return "", e
		}
		contact, _ := json.Marshal(salesRecord{Kind: "contact", CustomerID: id, Attrs: map[string]string{"name": f.Contact, "email": f.Email, "source": row.Source + " " + row.Campaign, "country": f.Country}})
		if _, e = a.salesSave(ctx, tx, "", contact); e != nil {
			return "", e
		}
		note, _ := json.Marshal(map[string]string{"text": "导入来源：" + row.Source + "；活动：" + row.Campaign + "；采集时间：" + row.CollectedAt})
		if _, e = a.note(ctx, tx, id, note); e != nil {
			return "", e
		}
	}
	return strconv.Itoa(len(v.Rows)), nil
}
func (a *app) salesMerge(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct{ CanonicalID, AliasID, Reason string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if v.CanonicalID == v.AliasID || !clean(&v.Reason, 800, true) {
		return "", invalid("选择两个不同客户并填写合并依据")
	}
	if _, err := tx.ExecContext(ctx, "LOCK TABLE sales_customer_alias IN SHARE ROW EXCLUSIVE MODE"); err != nil {
		return "", err
	}
	var blocked bool
	e := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM sales_customer_alias WHERE alias_id IN ($1,$2))", v.CanonicalID, v.AliasID).Scan(&blocked)
	if e != nil {
		return "", e
	}
	if blocked {
		return "", conflict("该客户已合并，请刷新后操作")
	}
	var note, contact, email string
	e = tx.QueryRowContext(ctx, "SELECT company,contact,email FROM customers WHERE id=$1 FOR UPDATE", v.AliasID).Scan(&note, &contact, &email)
	if e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "INSERT INTO sales_customer_alias(alias_id,canonical_id,reason) VALUES($1,$2,$3)", v.AliasID, v.CanonicalID, v.Reason); e != nil {
		return "", e
	}
	// Preserve an existing owner on the retained account. The alias must never continue to confer access.
	if _, e = tx.ExecContext(ctx, `INSERT INTO customer_owners(customer_id,member_id) SELECT $2,member_id FROM customer_owners WHERE customer_id=$1 ON CONFLICT(customer_id) DO NOTHING`, v.AliasID, v.CanonicalID); e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "DELETE FROM customer_owners WHERE customer_id=$1", v.AliasID); e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "UPDATE sales_customer_alias SET canonical_id=$2 WHERE canonical_id=$1", v.AliasID, v.CanonicalID); e != nil {
		return "", e
	}
	// Coalesce duplicate contacts without deleting the original contact or erasing an objection.
	var emails []string
	rows, err := tx.QueryContext(ctx, "SELECT COALESCE(attrs->>'email','') FROM sales_records WHERE kind='contact' AND customer_id IN ($1,$2) ORDER BY id FOR UPDATE", v.CanonicalID, v.AliasID)
	if err != nil {
		return "", err
	}
	for rows.Next() {
		var email string
		if err = rows.Scan(&email); err != nil {
			rows.Close()
			return "", err
		}
		emails = append(emails, email)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return "", err
	}
	if err = lockSalesEmails(ctx, tx, emails...); err != nil {
		return "", err
	}
	_, e = tx.ExecContext(ctx, `INSERT INTO sales_contact_merges(archived_id,keeper_id)
 SELECT old.id,kept.id FROM sales_records old JOIN sales_records kept ON kept.kind='contact' AND kept.customer_id=$2 AND lower(kept.attrs->>'email')=lower(old.attrs->>'email')
 WHERE old.kind='contact' AND old.customer_id=$1 AND COALESCE(old.attrs->>'email','')<>'' ON CONFLICT(archived_id) DO NOTHING`, v.AliasID, v.CanonicalID)
	if e != nil {
		return "", e
	}
	_, e = tx.ExecContext(ctx, `WITH pairs AS (
 SELECT kept.id,old.id AS archived,old.attrs AS original,kept.attrs ||
 COALESCE((SELECT jsonb_object_agg(f.key,f.value) FROM jsonb_each(old.attrs) f
  WHERE f.key IN ('phone','whatsapp','wechat','linkedin') AND COALESCE(kept.attrs->>f.key,'')='' AND COALESCE(old.attrs->>f.key,'')<>''),'{}') ||
 CASE WHEN old.attrs->>'refusedAt'>COALESCE(kept.attrs->>'refusedAt','') THEN jsonb_build_object('refusedAt',old.attrs->>'refusedAt') ELSE '{}'::jsonb END AS merged
 FROM sales_contact_merges rel JOIN sales_records old ON old.id=rel.archived_id JOIN sales_records kept ON kept.id=rel.keeper_id WHERE old.customer_id=$1),
 bumped AS(UPDATE sales_records kept SET attrs=p.merged,revision=kept.revision+1,updated_at=now() FROM pairs p
 WHERE kept.id=p.id AND kept.attrs IS DISTINCT FROM p.merged RETURNING kept.id,kept.revision,kept.attrs,kept.customer_id,p.archived,p.original)
 INSERT INTO sales_history(record_id,revision,snapshot) SELECT id,revision,jsonb_build_object('id',id,'kind','contact','customerId',customer_id,'revision',revision,'updatedAt',now(),'attrs',attrs,'mergedContactId',archived,'mergedContact',original,'reason','合并客户联系方式及拒联状态') FROM bumped`, v.AliasID)
	if e != nil {
		return "", e
	}
	// Repoint existing outreach records and keep their original recipient in revision history.
	_, e = tx.ExecContext(ctx, `WITH moved AS (
	 UPDATE sales_records r SET customer_id=$2,attrs=jsonb_set(r.attrs,'{contactId}',to_jsonb(m.keeper_id)),revision=r.revision+1,updated_at=now()
	 FROM sales_contact_merges m WHERE r.kind='outreach' AND r.customer_id=$1 AND r.attrs->>'contactId'=m.archived_id
	 RETURNING r.id,r.revision,r.attrs,r.customer_id)
	 INSERT INTO sales_history(record_id,revision,snapshot) SELECT id,revision,jsonb_build_object('id',id,'kind','outreach','customerId',customer_id,'revision',revision,'updatedAt',now(),'attrs',attrs,'reason','合并后关联保留的联系人') FROM moved`, v.AliasID, v.CanonicalID)
	if e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "UPDATE sales_records SET customer_id=$2 WHERE customer_id=$1 AND NOT EXISTS(SELECT 1 FROM sales_contact_merges m WHERE m.archived_id=sales_records.id)", v.AliasID, v.CanonicalID); e != nil {
		return "", e
	}
	for _, table := range []string{"customer_notes", "inquiries", "quotes", "orders"} {
		if _, e = tx.ExecContext(ctx, "UPDATE "+table+" SET customer_id=$2 WHERE customer_id=$1", v.AliasID, v.CanonicalID); e != nil {
			return "", e
		}
	}
	var exists bool
	e = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM sales_records WHERE kind='contact' AND customer_id=$1 AND lower(attrs->>'email')=lower($2))", v.CanonicalID, email).Scan(&exists)
	if e != nil {
		return "", e
	}
	if !exists {
		raw, _ := json.Marshal(salesRecord{Kind: "contact", CustomerID: v.CanonicalID, Attrs: map[string]string{"name": contact, "email": email, "source": "合并客户 " + note}})
		if _, e = a.salesSave(ctx, tx, "", raw); e != nil {
			return "", e
		}
	}
	raw, _ := json.Marshal(map[string]string{"text": "已合并公司：" + note + "（" + email + "），依据：" + v.Reason})
	return a.note(ctx, tx, v.CanonicalID, raw)
}
func (a *app) salesInquiry(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 6<<20)
	if err := r.ParseMultipartForm(6 << 20); err != nil {
		respondError(w, 400, "Invalid form or attachment exceeds 5 MB.")
		return
	}
	defer r.MultipartForm.RemoveAll()
	qty, e := strconv.Atoi(r.FormValue("quantity"))
	if e != nil {
		respondError(w, 400, "Check your requested quantity.")
		return
	}
	lang := r.FormValue("language")
	if lang != "en" && lang != "zh" {
		lang = "en"
	}
	dst, source := r.FormValue("destination"), r.FormValue("sourcePage")
	if !clean(&dst, 240, true) || !clean(&source, 250, false) {
		respondError(w, 400, "Enter a delivery destination.")
		return
	}
	raw, _ := json.Marshal(map[string]any{"company": r.FormValue("company"), "contact": r.FormValue("contact"), "country": r.FormValue("country"), "email": r.FormValue("email"), "productId": r.FormValue("productId"), "quantity": qty, "message": r.FormValue("message")})
	tx, e := a.db.BeginTx(r.Context(), nil)
	if e != nil {
		fail(w, e)
		return
	}
	defer tx.Rollback()
	id, e := a.inquiry(r.Context(), tx, "", raw)
	if e != nil {
		fail(w, e)
		return
	}
	fid, name := "", ""
	f, h, e := r.FormFile("file")
	if e == nil {
		defer f.Close()
		content, err := io.ReadAll(io.LimitReader(f, 5<<20+1))
		if err != nil || len(content) > 5<<20 || len(content) == 0 {
			respondError(w, 400, "Invalid file size.")
			return
		}
		typ := http.DetectContentType(content)
		if typ != "application/pdf" && typ != "image/jpeg" && typ != "image/png" {
			respondError(w, 400, "Choose a PDF, PNG or JPEG attachment.")
			return
		}
		name = h.Filename
		fid, e = saveAttachment(r.Context(), tx, name, content)
		if e != nil {
			fail(w, e)
			return
		}
	} else if !errors.Is(e, http.ErrMissingFile) {
		fail(w, invalid("无效附件"))
		return
	}
	_, e = tx.ExecContext(r.Context(), "INSERT INTO sales_inquiry_details(inquiry_id,destination,language,source_page,filename,file_id) VALUES($1,$2,$3,$4,$5,$6)", id, dst, lang, source, name, fid)
	if e != nil {
		fail(w, e)
		return
	}
	if e = tx.Commit(); e != nil {
		fail(w, e)
		return
	}
	writeJSON(w, 201, map[string]string{"id": id})
}
func (a *app) salesInquiryFile(w http.ResponseWriter, r *http.Request) {
	var id string
	e := a.db.QueryRowContext(r.Context(), "SELECT file_id FROM sales_inquiry_details WHERE inquiry_id=$1 AND file_id<>''", r.PathValue("id")).Scan(&id)
	if e != nil {
		fail(w, e)
		return
	}
	http.Redirect(w, r, "/api/files/"+id, http.StatusTemporaryRedirect)
}
func (a *app) salesReply(ctx context.Context, tx *sql.Tx, id string, body json.RawMessage) (string, error) {
	var v struct {
		ProductID string
		Quantity  int
	}
	if e := unpack(body, &v); e != nil {
		return "", e
	}
	if v.Quantity < 1 || v.Quantity > 100000000 {
		return "", invalid("请填写有效数量")
	}
	var c, reply string
	if e := tx.QueryRowContext(ctx, "SELECT customer_id,COALESCE(attrs->>'reply','') FROM sales_records WHERE id=$1 AND kind='outreach' FOR UPDATE", id).Scan(&c, &reply); e != nil {
		return "", e
	}
	if e := requireCustomer(ctx, tx, c); e != nil {
		return "", e
	}
	if reply == "" {
		return "", invalid("请先保存买家回复")
	}
	var existing string
	e := tx.QueryRowContext(ctx, "SELECT inquiry_id FROM sales_outreach_inquiries WHERE outreach_id=$1", id).Scan(&existing)
	if e == nil {
		return existing, nil
	}
	if !errors.Is(e, sql.ErrNoRows) {
		return "", e
	}
	out := newID()
	if _, e = tx.ExecContext(ctx, "INSERT INTO inquiries(id,customer_id,product_id,quantity,message) VALUES($1,$2,$3,$4,$5)", out, c, v.ProductID, v.Quantity, reply); e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "INSERT INTO sales_outreach_inquiries(outreach_id,inquiry_id) VALUES($1,$2)", id, out); e != nil {
		return "", e
	}
	return out, logActivity(ctx, tx, "inquiry", "开发回复已转为询盘", reply)
}
