package main

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestSalesCriticalFlows(t *testing.T) {
	db := testDB(t)
	a := app{db: db, demo: true}
	ctx := context.WithValue(context.Background(), actorKey{}, manager)
	run := func(contextValue context.Context, action operation, id string, input any) (string, error) {
		t.Helper()
		tx, e := db.BeginTx(contextValue, nil)
		if e != nil {
			t.Fatal(e)
		}
		defer tx.Rollback()
		body, _ := json.Marshal(input)
		res, e := action(contextValue, tx, id, body)
		if e != nil {
			return "", e
		}
		return res, tx.Commit()
	}
	must := func(action operation, id string, input any) string {
		t.Helper()
		r, e := run(ctx, action, id, input)
		if e != nil {
			t.Fatalf("%s: %v", id, e)
		}
		return r
	}
	var c, p, q string
	if e := db.QueryRow("SELECT customer_id,product_id,id FROM quotes WHERE status='draft' LIMIT 1").Scan(&c, &p, &q); e != nil {
		t.Fatal(e)
	}
	contact := salesRecord{Kind: "contact", CustomerID: c, Attrs: map[string]string{"name": "Buyer", "email": "blocked@example.test", "source": "Trade show", "refusedAt": "2026-01-01"}}
	cid := must(a.salesSave, "", contact)
	outreach := salesRecord{Kind: "outreach", CustomerID: c, Attrs: map[string]string{"email": "blocked@example.test", "channel": "Email", "basis": "Buyer inquiry", "sentAt": "2026-01-01", "message": "Quote", "reply": "Please provide new price"}}
	if _, e := run(ctx, a.salesSave, "", outreach); e == nil {
		t.Fatal("rejected marketing contact was permitted")
	}
	outreach.Attrs["email"] = "buyer@example.test"
	oid := must(a.salesSave, "", outreach)
	inquiry := must(a.salesReply, oid, map[string]any{"productId": p, "quantity": 65})
	if inquiry != must(a.salesReply, oid, map[string]any{"productId": p, "quantity": 65}) {
		t.Fatal("reply conversion duplicated")
	}
	salesCtx := context.WithValue(context.Background(), actorKey{}, actor{ID: "rep-test", Role: "sales"})
	if _, e := run(salesCtx, a.salesSave, "", outreach); e == nil {
		t.Fatal("unassigned customer was writable")
	}
	if _, e := db.Exec(`INSERT INTO team_members(id,login,display_name,role,secret_hash) VALUES('rep-test','rep-test','Rep','sales',decode('aa','hex')); `); e != nil {
		t.Fatal(e)
	}
	if _, e := db.Exec("INSERT INTO customer_owners(customer_id,member_id) VALUES($1,'rep-test')", c); e != nil {
		t.Fatal(e)
	}
	contact.Revision = 1
	delete(contact.Attrs, "refusedAt")
	if _, e := run(salesCtx, a.salesSave, cid, contact); e != nil {
		t.Fatal(e)
	}
	if _, e := run(salesCtx, a.salesSave, cid, contact); e == nil {
		t.Fatal("stale revision accepted")
	}
	ver := salesRecord{Kind: "quoteVersion", QuoteID: q, Attrs: map[string]string{"version": "V1", "quantity": "120", "price": "9.50", "currency": "USD", "incoterm": "FOB", "place": "Shanghai", "payment": "T/T", "delivery": "30 days", "validUntil": "2099-01-01", "tierText": "120+ 9.50", "margin": "8", "specialTerm": "否", "state": "草稿"}}
	vid := must(a.salesSave, "", ver)
	ver.Revision = 1
	if _, e := run(ctx, a.order, q, struct{}{}); e == nil {
		t.Fatal("unconfirmed version converted")
	}
	ver.Attrs["state"] = "已发出"
	if _, e := run(ctx, a.salesSave, vid, ver); e == nil {
		t.Fatal("low-margin quote bypassed approval")
	}
	ver.Attrs["state"] = "待审批"
	must(a.salesSave, vid, ver)
	ver.Revision++
	ver.Attrs["state"] = "已批准"
	ver.Attrs["reviewer"] = "Lead"
	must(a.salesSave, vid, ver)
	ver.Revision++
	ver.Attrs["state"] = "已发出"
	must(a.salesSave, vid, ver)
	ver.Revision++
	ver.Attrs["price"] = "8"
	if _, e := run(ctx, a.salesSave, vid, ver); e == nil {
		t.Fatal("sent version edited")
	}
	conf := salesRecord{Kind: "confirmation", QuoteID: q, ParentID: vid, Attrs: map[string]string{"purchaseOrder": "BUYER-PO", "acceptedBy": "Buyer", "confirmationDate": "2026-01-01", "customerTerms": "T/T", "differences": "一致", "resolution": "客户已书面确认"}}
	must(a.salesSave, "", conf)
	order := must(a.order, q, struct{}{})
	var total string
	if e := db.QueryRow("SELECT snapshot->'order'->>'total' FROM sales_order_archive WHERE order_id=$1", order).Scan(&total); e != nil || total != "1140.00" {
		t.Fatalf("frozen amount %s %v", total, e)
	}
	var form bytes.Buffer
	mp := multipart.NewWriter(&form)
	for k, v := range map[string]string{"company": "Public test", "email": "public@example.test", "country": "UK", "contact": "Buyer", "quantity": "30", "productId": p, "destination": "London", "language": "en", "sourcePage": "/catalog"} {
		mp.WriteField(k, v)
	}
	f, _ := mp.CreateFormFile("file", "spec.pdf")
	f.Write([]byte("%PDF-1.4\nSample"))
	mp.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/sales/public-inquiry", &form)
	req.Header.Set("Content-Type", mp.FormDataContentType())
	w := httptest.NewRecorder()
	a.salesInquiry(w, req)
	if w.Code != 201 {
		t.Fatal(w.Code, w.Body.String())
	}
	var hasFile bool
	if e := db.QueryRow("SELECT EXISTS(SELECT 1 FROM sales_inquiry_details i JOIN team_files f ON i.file_id=f.id WHERE i.destination='London' AND f.audience='sales_lead')").Scan(&hasFile); e != nil || !hasFile {
		t.Fatal("public document was not privately persisted", e)
	}
	req = httptest.NewRequest("GET", "/api/sales/state", nil).WithContext(salesCtx)
	w = httptest.NewRecorder()
	a.salesState(w, req)
	if w.Code != 200 || strings.Contains(w.Body.String(), vid) || !strings.Contains(w.Body.String(), cid) {
		t.Fatal("sales role did not receive assigned CRM-only view")
	}
}

func TestSalesAutomaticRouting(t *testing.T) {
	db := testDB(t)
	a := app{db: db}
	ctx := context.WithValue(context.Background(), actorKey{}, manager)
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback()
	if _, err = tx.Exec("INSERT INTO team_members(id,login,display_name,role,secret_hash) VALUES('route-rep','route-login','Channel Rep','sales',decode('aa','hex'))"); err != nil {
		t.Fatal(err)
	}
	v := salesRecord{Kind: "routing", Attrs: map[string]string{"title": "UK textiles", "ownerId": "route-rep", "hours": "4", "enabled": "启用", "market": "UK", "category": "Textiles"}}
	b, _ := json.Marshal(v)
	if _, err = a.salesSave(ctx, tx, "", b); err != nil {
		t.Fatal(err)
	}
	b, _ = json.Marshal(map[string]any{"company": "Buyer", "email": "route@private.example", "country": "UK", "contact": "Rep", "quantity": 300, "productId": "towels", "message": "New request"})
	inq, e := a.inquiry(ctx, tx, "", b)
	if e != nil {
		t.Fatal(e)
	}
	var owner, deadline string
	if e = tx.QueryRow("SELECT attrs->>'owner',attrs->>'deadline' FROM sales_records WHERE kind='assignment' AND inquiry_id=$1", inq).Scan(&owner, &deadline); e != nil || owner != "Channel Rep" || deadline == "" {
		t.Fatalf("routing failed %s %s %v", owner, deadline, e)
	}
	b, _ = json.Marshal(map[string]any{"company": "New Buyer", "email": "new@private.example", "country": "DE", "contact": "Rep", "quantity": 300, "productId": "towels", "message": "New request"})
	other, e := a.inquiry(ctx, tx, "", b)
	if e != nil {
		t.Fatal(e)
	}
	var count int
	if e = tx.QueryRow("SELECT count(*) FROM sales_records WHERE kind='assignment' AND inquiry_id=$1", other).Scan(&count); e != nil || count != 0 {
		t.Fatalf("rule matched wrong market %d %v", count, e)
	}
}

func TestSalesMergeAndSuppression(t *testing.T) {
	db := testDB(t)
	a := app{db: db}
	ctx := context.WithValue(context.Background(), actorKey{}, manager)
	tx, e := db.BeginTx(ctx, nil)
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	create := func(op operation, id string, v any) string {
		t.Helper()
		b, _ := json.Marshal(v)
		result, e := op(ctx, tx, id, b)
		if e != nil {
			t.Fatal(e)
		}
		return result
	}
	c := create(a.customer, "", customerFields{"Corp", "Buyer", "first@dedupe.example", "UK"})
	alias := create(a.customer, "", customerFields{"Corp", "Buyer2", "second@dedupe.example", "UK"})
	if _, e = tx.Exec("INSERT INTO team_members(id,login,display_name,role,secret_hash) VALUES('sales-a','sales-a','A','sales',decode('aa','hex')),('sales-b','sales-b','B','sales',decode('bb','hex'))"); e != nil {
		t.Fatal(e)
	}
	if _, e = tx.Exec("INSERT INTO customer_owners VALUES($1,'sales-a'),($2,'sales-b')", c, alias); e != nil {
		t.Fatal(e)
	}
	contact := salesRecord{Kind: "contact", CustomerID: c, Attrs: map[string]string{"name": "Buyer", "email": "purchasing@dedupe.example", "source": "Show"}}
	first := create(a.salesSave, "", contact)
	contact.CustomerID = alias
	contact.Attrs["refusedAt"] = "2026-01-05"
	create(a.salesSave, "", contact)
	create(a.salesMerge, "", map[string]string{"canonicalId": c, "aliasId": alias, "reason": "Company registration verified"})
	var owners int
	var owner string
	if e = tx.QueryRow("SELECT count(*) FROM customer_owners WHERE customer_id=$1", alias).Scan(&owners); e != nil || owners != 0 {
		t.Fatal("alias retained CRM grant", owners, e)
	}
	if e = tx.QueryRow("SELECT member_id FROM customer_owners WHERE customer_id=$1", c).Scan(&owner); e != nil || owner != "sales-a" {
		t.Fatal("canonical owner changed", owner, e)
	}
	var refused string
	if e = tx.QueryRow("SELECT attrs->>'refusedAt' FROM sales_records WHERE id=$1", first).Scan(&refused); e != nil || refused != "2026-01-05" {
		t.Fatal(refused, e)
	}
	var seen int
	if e = tx.QueryRow("SELECT count(*) FROM workspace_customers WHERE id=$1", alias).Scan(&seen); e != nil || seen != 0 {
		t.Fatal("merged customer still present", e)
	}
	if e = tx.Commit(); e != nil {
		t.Fatal(e)
	}
	lock, e := db.BeginTx(ctx, nil)
	if e != nil {
		t.Fatal(e)
	}
	defer lock.Rollback()
	contact.CustomerID = c
	contact.Attrs["email"] = "later@dedupe.example"
	b, _ := json.Marshal(contact)
	if _, e = a.salesSave(ctx, lock, "", b); e != nil {
		t.Fatal(e)
	}
	results := make(chan error, 1)
	go func() {
		probe, err := db.BeginTx(ctx, nil)
		if err != nil {
			results <- err
			return
		}
		defer probe.Rollback()
		payload, _ := json.Marshal(map[string]any{"rows": []importLead{{Company: "Race", Contact: "Buyer", Email: "later@dedupe.example", Country: "UK", Source: "Show"}}})
		_, err = a.salesImport(ctx, probe, "", payload)
		results <- err
	}()
	select {
	case e := <-results:
		t.Fatalf("import completed before suppression transaction: %v", e)
	case <-time.After(40 * time.Millisecond):
	}
	if e = lock.Commit(); e != nil {
		t.Fatal(e)
	}
	select {
	case err := <-results:
		if err == nil || !strings.Contains(err.Error(), "拒联") {
			t.Fatalf("import ignored suppression %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("import stuck on suppression lock")
	}
}
