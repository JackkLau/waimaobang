package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/lib/pq"
	"net/http"
	"net/mail"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

type salesRecord struct {
	Kind       string            `json:"kind"`
	CustomerID string            `json:"customerId"`
	ProductID  string            `json:"productId"`
	InquiryID  string            `json:"inquiryId"`
	QuoteID    string            `json:"quoteId"`
	ParentID   string            `json:"parentId"`
	Revision   int               `json:"revision"`
	Attrs      map[string]string `json:"attrs"`
}
type salesRule struct{ links, required, optional string }

var salesRules = map[string]salesRule{
	"routing":      {"", "title ownerId hours enabled", "market category"},
	"assignment":   {"inquiry", "owner state deadline", "ownerId market category source intent assignedBy respondedAt reason"},
	"contact":      {"customer", "name source", "email phone whatsapp wechat linkedin primaryEmail role timezone domain registration country channel basis refusedAt"},
	"verification": {"customer", "legalName registration country registryStatus checkedAt evidence conclusion", "poName difference reviewer domain"},
	"outreach":     {"customer", "email channel basis sentAt message", "reply nextDate owner subject templateId templateLanguage contactId"},
	"followup":     {"customer", "channel owner nextDate activity", "commitment status attachment"},
	"opportunity":  {"customer product", "stage amount currency closeDate owner nextAction", "lossReason"},
	"spec":         {"product", "style version material model specification", "englishSpec chineseSpec visibility"},
	"packing":      {"product", "version perCarton length width height gross net", "packageNote"},
	"supply":       {"product", "supplier version minQty unitCost currency leadDays validFrom validUntil", "taxNote"},
	"rfq":          {"inquiry product", "specification quantity neededDate supplier", "response price currency validUntil conditions"},
	"sample":       {"customer product", "version stage fee currency payer", "tracking feedback confirmedBy confirmedDate"},
	"cost":         {"product", "quantity unitCost costCurrency currency rate rateDate packing freight other price incoterm place", "supplierRef note"},
	"quoteVersion": {"quote", "version quantity price currency incoterm place payment delivery validUntil tierText margin specialTerm state", "reviewer approvalNote evidence seller sellerAddress buyerSnapshot skuSnapshot nameSnapshot specificationSnapshot packingSnapshot"},
	"confirmation": {"quote parent", "purchaseOrder acceptedBy confirmationDate customerTerms differences resolution", "attachment contract"},
}
var numericFields = map[string]bool{"amount": true, "perCarton": true, "length": true, "width": true, "height": true, "gross": true, "net": true, "minQty": true, "unitCost": true, "leadDays": true, "quantity": true, "price": true, "fee": true, "rate": true, "packing": true, "freight": true, "other": true, "margin": true}
var salesEnums = map[string][]string{"assignment.state": {"待领取", "已领取", "已退回", "已首响"}, "opportunity.stage": {"询价", "寄样", "报价", "谈判", "成交", "丢单"}, "sample.stage": {"申请", "已寄出", "待确认", "需复样", "已签样"}, "quoteVersion.state": {"草稿", "待审批", "已批准", "已发出"}, "quoteVersion.specialTerm": {"否", "是"}, "followup.status": {"待办", "完成"}, "verification.conclusion": {"一致", "待复核", "已复核"}}

var representativeKinds = []string{"assignment", "contact", "verification", "outreach", "followup", "opportunity", "sample"}

func registerSales(mux *http.ServeMux, a *app) {
	mux.HandleFunc("GET /api/sales/state", a.workspaceAuth(a.salesState))
	mux.HandleFunc("GET /api/sales/history/{id}", a.workspaceAuth(a.salesHistory))
	mux.HandleFunc("GET /api/sales/archive/{id}", a.workspaceAuth(a.salesArchive))
	mux.HandleFunc("POST /api/sales/records", a.workspaceAuth(a.mutation(a.salesSave)))
	mux.HandleFunc("PUT /api/sales/records/{id}", a.workspaceAuth(a.mutation(a.salesSave)))
	mux.HandleFunc("POST /api/sales/import", a.workspaceAuth(a.mutation(a.salesImport)))
	mux.HandleFunc("POST /api/sales/outreach/{id}/inquiry", a.workspaceAuth(a.mutation(a.salesReply)))
	mux.HandleFunc("POST /api/sales/merge", a.workspaceAuth(a.mutation(a.salesMerge)))
	mux.HandleFunc("POST /api/sales/public-inquiry", a.salesInquiry)
	mux.HandleFunc("GET /api/sales/public-spec/{id}", func(w http.ResponseWriter, r *http.Request) {
		a.salesRead(w, r, `SELECT COALESCE((SELECT jsonb_build_object('style',attrs->>'style','material',attrs->>'material','model',attrs->>'model','specification',attrs->>'specification') FROM sales_records WHERE kind='spec' AND product_id=$1 AND attrs->>'visibility'='公开' ORDER BY updated_at DESC,id DESC LIMIT 1),'{}'::jsonb)`, r.PathValue("id"))
	})
	mux.HandleFunc("GET /api/sales/inquiry-files/{id}", a.workspaceAuth(a.salesInquiryFile))
}
func (a *app) salesRead(w http.ResponseWriter, r *http.Request, sqlText string, args ...any) {
	var data json.RawMessage
	if err := a.db.QueryRowContext(r.Context(), sqlText, args...).Scan(&data); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, data)
}
func (a *app) salesState(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	if p.Role == "sales" {
		a.salesRead(w, r, `SELECT json_build_object('records',COALESCE((SELECT json_agg(t ORDER BY t."updatedAt" DESC,t.id) FROM sales_record_list t JOIN customer_owners o ON o.customer_id=t."customerId" WHERE o.member_id=$1 AND t.kind=ANY($2)),'[]'),'aliases','[]'::json,'archives','[]'::json,'intakes','[]'::json,'salespeople','[]'::json)`, p.ID, pq.Array(representativeKinds))
		return
	}
	a.salesRead(w, r, `SELECT json_build_object(
'records',COALESCE((SELECT json_agg(t ORDER BY t."updatedAt" DESC,t.id) FROM sales_record_list t),'[]'),
'aliases',COALESCE((SELECT json_agg(json_build_object('aliasId',alias_id,'canonicalId',canonical_id,'reason',reason)) FROM sales_customer_alias),'[]'),
'intakes',COALESCE((SELECT json_agg(json_build_object('inquiryId',inquiry_id,'destination',destination,'language',language,'source',source_page,'filename',filename)) FROM sales_inquiry_details),'[]'),
'salespeople',COALESCE((SELECT json_agg(json_build_object('value',id,'label',display_name)) FROM team_members WHERE role='sales' AND active),'[]'),
'archives',COALESCE((SELECT json_agg(order_id) FROM sales_order_archive),'[]'))`)
}
func (a *app) salesHistory(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	if p.Role == "sales" {
		a.salesRead(w, r, `SELECT COALESCE(json_agg(h.snapshot ORDER BY h.revision DESC),'[]') FROM sales_history h JOIN sales_records s ON s.id=h.record_id JOIN customer_owners o ON s.customer_id=o.customer_id WHERE h.record_id=$1 AND o.member_id=$2 AND s.kind=ANY($3)`, r.PathValue("id"), p.ID, pq.Array(representativeKinds))
		return
	}
	a.salesRead(w, r, `SELECT COALESCE(json_agg(snapshot ORDER BY revision DESC),'[]') FROM sales_history WHERE record_id=$1`, r.PathValue("id"))
}
func (a *app) salesArchive(w http.ResponseWriter, r *http.Request) {
	a.salesRead(w, r, `SELECT snapshot FROM sales_order_archive WHERE order_id=$1`, r.PathValue("id"))
}
func validSalesRecord(v *salesRecord) error {
	rule, ok := salesRules[v.Kind]
	if !ok {
		return invalid("记录类型无效")
	}
	links := map[string]string{"customer": v.CustomerID, "product": v.ProductID, "inquiry": v.InquiryID, "quote": v.QuoteID, "parent": v.ParentID}
	for _, k := range strings.Fields(rule.links) {
		if links[k] == "" {
			return invalid("请关联所需的客户、商品或业务单据")
		}
	}
	allowed := map[string]bool{}
	for _, k := range strings.Fields(rule.required + " " + rule.optional) {
		allowed[k] = true
	}
	for k, raw := range v.Attrs {
		val := strings.TrimSpace(raw)
		v.Attrs[k] = val
		if !allowed[k] || len(val) > 12000 {
			return invalid("录入字段无效或过长")
		}
		if val == "" {
			continue
		}
		if numericFields[k] {
			n, err := strconv.ParseFloat(val, 64)
			if err != nil || !(n >= 0 || k == "margin" && n >= -100000) || n > 1e12 {
				return invalid("请核对数值字段")
			}
		}
		if (k == "currency" || k == "costCurrency") && !currencyPattern.MatchString(val) {
			return invalid("请使用三位大写币种代码")
		}
		if strings.Contains(" deadline sentAt respondedAt checkedAt refusedAt nextDate closeDate validFrom validUntil neededDate confirmedDate rateDate confirmationDate ", " "+k+" ") {
			if _, err := time.Parse("2006-01-02", val[:min(10, len(val))]); err != nil {
				return invalid("日期无效")
			}
		}
		if options, ok := salesEnums[v.Kind+"."+k]; ok {
			valid := false
			for _, s := range options {
				if s == val {
					valid = true
				}
			}
			if !valid {
				return invalid("状态无效")
			}
		}
	}
	for _, k := range strings.Fields(rule.required) {
		if v.Attrs[k] == "" {
			return invalid("必填字段缺失：" + k)
		}
	}
	for _, k := range []string{"quantity", "minQty", "perCarton"} {
		if v.Attrs[k] != "" {
			n, e := strconv.ParseInt(v.Attrs[k], 10, 32)
			if e != nil || n < 1 || n > 100000000 {
				return invalid("数量必须为有效正整数")
			}
		}
	}
	if v.Kind == "packing" {
		for _, k := range []string{"length", "width", "height", "gross", "net"} {
			n, _ := strconv.ParseFloat(v.Attrs[k], 64)
			if n <= 0 {
				return invalid("箱规和重量必须大于零")
			}
		}
		g, _ := strconv.ParseFloat(v.Attrs["gross"], 64)
		n, _ := strconv.ParseFloat(v.Attrs["net"], 64)
		if n > g {
			return invalid("净重不可超过毛重")
		}
	}
	if v.Kind == "opportunity" && v.Attrs["stage"] == "丢单" && v.Attrs["lossReason"] == "" {
		return invalid("请填写丢单原因")
	}
	if v.Kind == "contact" {
		if err := validateContactChannels(v.Attrs); err != nil {
			return err
		}
		if v.Attrs["email"] == "" {
			delete(v.Attrs, "email")
		}
	}
	if v.Kind == "outreach" {
		if lang := v.Attrs["templateLanguage"]; lang != "" && lang != "en" && lang != "zh" {
			return invalid("模板语言须为 en 或 zh")
		}
		if strings.ContainsAny(v.Attrs["subject"], "\r\n") {
			return invalid("邮件主题须填写在同一行")
		}
	}
	if (v.Kind == "contact" || v.Kind == "outreach") && v.Attrs["email"] != "" {
		em := strings.ToLower(v.Attrs["email"])
		a, e := mail.ParseAddress(em)
		if e != nil || a.Address != em {
			return invalid("请提供有效的联系人邮箱")
		}
		v.Attrs["email"] = em
	}
	if v.Kind == "assignment" && v.Attrs["state"] == "已首响" && v.Attrs["respondedAt"] == "" {
		return invalid("请记录实际首响时间")
	}
	if v.Kind == "sample" && v.Attrs["stage"] == "已签样" && (v.Attrs["confirmedBy"] == "" || v.Attrs["confirmedDate"] == "") {
		return invalid("签样需要确认人和日期")
	}
	if v.Kind == "supply" && v.Attrs["validFrom"] > v.Attrs["validUntil"] {
		return invalid("供货条件有效期无效")
	}
	if v.Kind == "cost" {
		r, _ := strconv.ParseFloat(v.Attrs["rate"], 64)
		p, _ := strconv.ParseFloat(v.Attrs["price"], 64)
		if r <= 0 || p <= 0 {
			return invalid("换算汇率和报价必须大于零")
		}
	}
	return nil
}
func (a *app) salesSave(ctx context.Context, tx *sql.Tx, id string, body json.RawMessage) (string, error) {
	var v salesRecord
	if err := unpack(body, &v); err != nil {
		return "", err
	}
	if err := validSalesRecord(&v); err != nil {
		return "", err
	}
	p := principalFor(ctx)
	if p.Role == "sales" {
		if !slices.Contains(representativeKinds, v.Kind) || v.QuoteID != "" || v.ParentID != "" {
			return "", problem{403, "无权访问此类销售数据"}
		}
		if id != "" {
			var allowed bool
			if e := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM sales_records r JOIN customer_owners o ON r.customer_id=o.customer_id WHERE r.id=$1 AND o.member_id=$2 AND r.kind=ANY($3))", id, p.ID, pq.Array(representativeKinds)).Scan(&allowed); e != nil {
				return "", e
			}
			if !allowed {
				return "", problem{403, "不属于当前业务员的客户记录"}
			}
		}
	}
	var primary string
	if v.Kind == "contact" || v.Kind == "outreach" {
		if v.QuoteID != "" || v.ProductID != "" || v.InquiryID != "" || v.ParentID != "" {
			return "", invalid("联系人及触达记录只关联客户公司")
		}
		var err error
		primary, err = lockContactCustomer(ctx, tx, v.CustomerID)
		if err != nil {
			return "", err
		}
	}
	creating := id == ""
	var old map[string]string
	if !creating {
		var kind string
		var rev int
		var prev []byte
		if err := tx.QueryRowContext(ctx, "SELECT kind,revision,attrs FROM sales_records WHERE id=$1 FOR UPDATE", id).Scan(&kind, &rev, &prev); err != nil {
			return "", err
		}
		if kind != v.Kind || v.Revision != rev {
			return "", conflict("记录已修改，请刷新后重试")
		}
		if err := json.Unmarshal(prev, &old); err != nil {
			return "", err
		}
	} else {
		id = newID()
	}
	if v.QuoteID != "" {
		var status, c, p string
		if err := tx.QueryRowContext(ctx, "SELECT status,customer_id,product_id FROM quotes WHERE id=$1 FOR UPDATE", v.QuoteID).Scan(&status, &c, &p); err != nil {
			return "", err
		}
		if status == "converted" {
			return "", conflict("报价已转单，成交版本已冻结")
		}
		v.CustomerID = c
		v.ProductID = p
	}
	if v.InquiryID != "" {
		var c, p string
		if err := tx.QueryRowContext(ctx, "SELECT customer_id,product_id FROM inquiries WHERE id=$1", v.InquiryID).Scan(&c, &p); err != nil {
			return "", err
		}
		if v.CustomerID != "" && c != v.CustomerID {
			return "", invalid("客户与询盘不一致")
		}
		v.CustomerID = c
		if v.ProductID == "" {
			v.ProductID = p
		}
	}
	if v.Kind != "contact" && v.Kind != "outreach" {
		if err := requireCustomer(ctx, tx, v.CustomerID); err != nil {
			return "", err
		}
	}
	for _, key := range []string{"attachment", "contract", "chineseSpec", "englishSpec", "evidence"} {
		val := v.Attrs[key]
		if !strings.HasPrefix(val, "/api/files/") {
			continue
		}
		var available bool
		if e := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM team_files WHERE id=$1 AND ($2='admin' OR audience=$2 AND ($2<>'sales' OR owner_id=$3)))", strings.TrimPrefix(val, "/api/files/"), p.Role, p.ID).Scan(&available); e != nil {
			return "", e
		}
		if !available {
			return "", invalid("附件不存在或不可见")
		}
	}
	if v.Kind == "routing" || v.Kind == "assignment" && v.Attrs["ownerId"] != "" {
		owner := v.Attrs["ownerId"]
		var n string
		if e := tx.QueryRowContext(ctx, "SELECT display_name FROM team_members WHERE id=$1 AND role='sales' AND active", owner).Scan(&n); e != nil {
			return "", invalid("请选择在职业务员")
		}
		if v.Kind == "routing" {
			hours, e := strconv.Atoi(v.Attrs["hours"])
			if e != nil || hours < 1 || hours > 720 {
				return "", invalid("首响时限须为1到720小时")
			}
			if v.Attrs["enabled"] != "启用" && v.Attrs["enabled"] != "停用" {
				return "", invalid("请选择规则状态")
			}
		}
		if v.Kind == "assignment" {
			v.Attrs["owner"] = n
			if p.Role == "sales" && owner != p.ID {
				return "", problem{403, "只有主管可以移交负责人"}
			}
			if _, e := tx.ExecContext(ctx, "INSERT INTO customer_owners VALUES($1,$2) ON CONFLICT(customer_id) DO UPDATE SET member_id=excluded.member_id", v.CustomerID, owner); e != nil {
				return "", e
			}
		}
	}
	if v.Kind == "contact" {
		if err := updateContactProfile(ctx, tx, v, old, primary); err != nil {
			return "", err
		}
	}
	if v.Kind == "outreach" {
		if err := validateOutreachChange(ctx, tx, v.CustomerID, old, v.Attrs); err != nil {
			return "", err
		}
	}
	if v.Kind == "quoteVersion" {
		if err := checkSalesVersion(ctx, tx, id, v, old); err != nil {
			return "", err
		}
	}
	if v.Kind == "confirmation" {
		if !creating {
			return "", conflict("确认文件已冻结")
		}
		if err := salesAccept(ctx, tx, v); err != nil {
			return "", err
		}
	}
	if !creating {
		var valid bool
		if err := tx.QueryRowContext(ctx, `SELECT customer_id IS NOT DISTINCT FROM NULLIF($2,'') AND product_id IS NOT DISTINCT FROM NULLIF($3,'') AND inquiry_id IS NOT DISTINCT FROM NULLIF($4,'') AND quote_id IS NOT DISTINCT FROM NULLIF($5,'') AND parent_id IS NOT DISTINCT FROM NULLIF($6,'') FROM sales_records WHERE id=$1`, id, v.CustomerID, v.ProductID, v.InquiryID, v.QuoteID, v.ParentID).Scan(&valid); err != nil {
			return "", err
		}
		if !valid {
			return "", conflict("现存记录的业务关联不可变更")
		}
	}
	attrs, _ := json.Marshal(v.Attrs)
	_, err := tx.ExecContext(ctx, `INSERT INTO sales_records(id,kind,customer_id,product_id,inquiry_id,quote_id,parent_id,attrs) VALUES($1,$2,NULLIF($3,''),NULLIF($4,''),NULLIF($5,''),NULLIF($6,''),NULLIF($7,''),$8)
 ON CONFLICT(id) DO UPDATE SET attrs=EXCLUDED.attrs,revision=sales_records.revision+1,updated_at=now()`, id, v.Kind, v.CustomerID, v.ProductID, v.InquiryID, v.QuoteID, v.ParentID, string(attrs))
	if err != nil {
		return "", err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO sales_history(record_id,revision,snapshot) SELECT id,revision,to_jsonb(t) FROM sales_record_list t WHERE id=$1`, id)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "sales", "已更新销售业务记录", v.Kind)
}

type salesTier struct {
	Quantity int    `json:"quantity"`
	Price    string `json:"price"`
}

var legacyTier = regexp.MustCompile(`^([0-9]+)\+?\s+([0-9]+(?:\.[0-9]{1,2})?)$`)

func parseSalesTiers(raw string) ([]salesTier, error) {
	var tiers []salesTier
	if strings.HasPrefix(strings.TrimSpace(raw), "[") {
		if e := json.Unmarshal([]byte(raw), &tiers); e != nil {
			return nil, invalid("报价阶梯格式不正确")
		}
	} else {
		for _, line := range strings.Split(raw, "\n") {
			m := legacyTier.FindStringSubmatch(strings.TrimSpace(line))
			if len(m) == 0 {
				return nil, invalid("每个阶梯须有数量和单价")
			}
			n, e := strconv.Atoi(m[1])
			if e != nil {
				return nil, invalid("阶梯数量无效")
			}
			tiers = append(tiers, salesTier{n, m[2]})
		}
	}
	last := 0
	for _, v := range tiers {
		if v.Quantity <= last || v.Quantity > 100000000 || !positiveMoney(json.Number(v.Price)) {
			return nil, invalid("阶梯数量必须递增，单价须为正数且最多两位小数")
		}
		last = v.Quantity
	}
	if len(tiers) == 0 || len(tiers) > 20 {
		return nil, invalid("请填写1至20档报价")
	}
	return tiers, nil
}

func checkSalesVersion(ctx context.Context, tx *sql.Tx, id string, v salesRecord, old map[string]string) error {
	if old != nil {
		var latest string
		if e := tx.QueryRowContext(ctx, `SELECT s.id FROM sales_records s JOIN sales_history h ON h.record_id=s.id AND h.revision=1 WHERE s.quote_id=$1 AND s.kind='quoteVersion' ORDER BY h.id DESC LIMIT 1`, v.QuoteID).Scan(&latest); e != nil {
			return e
		}
		if latest != id {
			return conflict("已有更新报价版本，旧版本仅供查阅")
		}
	}

	tiers, e := parseSalesTiers(v.Attrs["tierText"])
	if e != nil {
		return e
	}
	quantity, _ := strconv.Atoi(v.Attrs["quantity"])
	price, _ := strconv.ParseFloat(v.Attrs["price"], 64)
	var selected float64
	for _, tier := range tiers {
		if quantity >= tier.Quantity {
			selected, _ = strconv.ParseFloat(tier.Price, 64)
		}
	}
	if selected == 0 || selected != price {
		return invalid("成交数量与其适用阶梯的单价不符")
	}
	state := v.Attrs["state"]
	if old == nil && state != "草稿" {
		return invalid("新报价版本须先保存为草稿")
	}
	if old != nil {
		prev := old["state"]
		if prev == "已发出" {
			return conflict("发出版本已锁定，请新建版本")
		}
		if prev != state {
			ok := prev == "草稿" && (state == "待审批" || state == "已发出") || prev == "待审批" && (state == "已批准" || state == "草稿") || prev == "已批准" && state == "已发出"
			if !ok {
				return invalid("请按起草、审批、发出顺序处理")
			}
		}
		if prev == "待审批" || prev == "已批准" {
			if state != "草稿" {
				for k, val := range old {
					if k != "state" && k != "reviewer" && k != "approvalNote" && v.Attrs[k] != val {
						return conflict("审批期间请先退回草稿再修改价格条款")
					}
				}
			}
		}
		if state == "已批准" {
			role := principalFor(ctx).Role
			if role != "admin" && role != "sales_lead" {
				return problem{403, "仅主管可以批准报价"}
			}
			if v.Attrs["reviewer"] == "" {
				return invalid("请记录审批人")
			}
		}
		margin, _ := strconv.ParseFloat(v.Attrs["margin"], 64)
		if state == "已发出" && prev != "已批准" && (margin < 10 || v.Attrs["specialTerm"] == "是") {
			return conflict("低于10%毛利或特殊账期需先审批")
		}
	}
	// Only the server derives the buyer and product fields stored in issued documents.
	for _, k := range []string{"buyerSnapshot", "skuSnapshot", "nameSnapshot", "specificationSnapshot", "packingSnapshot"} {
		delete(v.Attrs, k)
	}
	if state == "已发出" {
		var buyer, sku, name, spec, pack string
		if e := tx.QueryRowContext(ctx, `SELECT c.company,p.sku,p.name,
  COALESCE((SELECT attrs->>'specification' FROM sales_records WHERE product_id=p.id AND kind='spec' ORDER BY updated_at DESC,id DESC LIMIT 1),''),
  COALESCE((SELECT concat(attrs->>'version',' / ',attrs->>'perCarton',' per carton / ',attrs->>'length',' × ',attrs->>'width',' × ',attrs->>'height',' cm / GW ',attrs->>'gross',' kg / NW ',attrs->>'net',' kg') FROM sales_records WHERE product_id=p.id AND kind='packing' ORDER BY updated_at DESC,id DESC LIMIT 1),'')
  FROM quotes q JOIN customers c ON c.id=q.customer_id JOIN products p ON p.id=q.product_id WHERE q.id=$1`, v.QuoteID).Scan(&buyer, &sku, &name, &spec, &pack); e != nil {
			return e
		}
		v.Attrs["buyerSnapshot"] = buyer
		v.Attrs["skuSnapshot"] = sku
		v.Attrs["nameSnapshot"] = name
		v.Attrs["specificationSnapshot"] = spec
		v.Attrs["packingSnapshot"] = pack
	}
	var accepted bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM sales_records WHERE kind='confirmation' AND quote_id=$1)`, v.QuoteID).Scan(&accepted); err != nil {
		return err
	}
	if accepted {
		return conflict("客户已确认报价")
	}
	if !positiveMoney(json.Number(v.Attrs["price"])) {
		return invalid("成交单价须为大于零且最多两位小数")
	}
	return nil
}
func salesAccept(ctx context.Context, tx *sql.Tx, v salesRecord) error {
	var attrs []byte
	var latest string
	e := tx.QueryRowContext(ctx, `SELECT id,attrs FROM sales_records WHERE kind='quoteVersion' AND quote_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 1`, v.QuoteID).Scan(&latest, &attrs)
	if errors.Is(e, sql.ErrNoRows) {
		return invalid("请选择已发出的报价版本")
	}
	if e != nil {
		return e
	}
	var version map[string]string
	if e = json.Unmarshal(attrs, &version); e != nil {
		return e
	}
	if latest != v.ParentID || version["state"] != "已发出" {
		return conflict("只能确认当前已发出的版本")
	}
	if version["validUntil"] < time.Now().UTC().Format("2006-01-02") {
		return conflict("报价已过期，请重新报价")
	}
	_, e = tx.ExecContext(ctx, `UPDATE quotes SET quantity=$2,unit_price=$3,currency=$4,terms=$5 WHERE id=$1`, v.QuoteID, version["quantity"], version["price"], version["currency"], version["incoterm"]+" "+version["place"]+" / "+version["payment"]+" / "+version["delivery"])
	return e
}
