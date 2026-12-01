package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

type fulfillmentAttachment struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
type fulfillmentInput struct {
	PackingIDs                                                                                          []string
	Kind, ProductID, OrderID, CustomerID, QuoteID, ShipmentID, RelatedID, Owner, Title, Status, DueDate string
	Fields                                                                                              map[string]string
	Attachments                                                                                         []fulfillmentAttachment
	Version                                                                                             int
}

func registerFulfillment(mux *http.ServeMux, a *app) {
	mux.HandleFunc("GET /api/fulfillment", a.workspaceAuth(a.fulfillmentList))
	mux.HandleFunc("POST /api/fulfillment", a.workspaceAuth(a.mutation(a.saveFulfillment)))
	mux.HandleFunc("PUT /api/fulfillment/{id}", a.workspaceAuth(a.mutation(a.saveFulfillment)))
	mux.HandleFunc("GET /api/fulfillment/{id}/history", a.workspaceAuth(a.fulfillmentHistory))
	mux.HandleFunc("GET /api/fulfillment/{id}/print/{format}", a.workspaceAuth(a.fulfillmentPrint))
}
func (a *app) fulfillmentList(w http.ResponseWriter, r *http.Request) {
	var rows json.RawMessage
	finance := principalFor(r.Context()).Role == "finance"
	specs := fulfillmentSpecs
	if finance {
		tax, _ := fulfillmentSpecFor("tax")
		specs = []fulfillmentSpec{tax}
	}
	if err := a.db.QueryRowContext(r.Context(), `SELECT coalesce(json_agg(row_to_json(f) ORDER BY "updatedAt" DESC,id),'[]') FROM fulfillment_view f WHERE NOT $1::boolean OR f.kind='tax'`, finance).Scan(&rows); err != nil {
		fail(w, err)
		return
	}
	presets := json.RawMessage("{}")
	if !finance {
		err := a.db.QueryRowContext(r.Context(), `SELECT coalesce(json_object_agg(product_id,attrs),'{}') FROM
    (SELECT DISTINCT ON(product_id) product_id,attrs FROM sales_records WHERE kind='packing' AND product_id IS NOT NULL ORDER BY product_id,updated_at DESC,id DESC) last`).Scan(&presets)
		if err != nil {
			fail(w, err)
			return
		}
	}
	writeJSON(w, 200, map[string]any{"specs": specs, "records": rows, "packingPresets": presets})
}
func (a *app) fulfillmentHistory(w http.ResponseWriter, r *http.Request) {
	var rows json.RawMessage
	err := a.db.QueryRowContext(r.Context(), "SELECT coalesce(json_agg(record ORDER BY version DESC),'[]') FROM fulfillment_revisions WHERE record_id=$1 AND ($2<>'finance' OR record->>'kind'='tax')", r.PathValue("id"), principalFor(r.Context()).Role).Scan(&rows)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, rows)
}
func validFulfillmentDate(s string) bool { _, err := time.Parse("2006-01-02", s); return err == nil }

var fulfillCode = regexp.MustCompile(`^[0-9]{6,12}$`)
var fulfillDecimal = regexp.MustCompile(`^(0|[1-9][0-9]{0,7})(\.[0-9]{1,3})?$`)

func (v *fulfillmentInput) validate(s fulfillmentSpec) error {
	if !clean(&v.Title, 180, true) || !clean(&v.Owner, 100, true) || !slices.Contains(s.Statuses, v.Status) {
		return invalid("请填写标题、负责人和有效状态")
	}
	if (s.Due || v.DueDate != "") && !validFulfillmentDate(v.DueDate) {
		return invalid("请填写有效的截止日期")
	}
	if len(v.Attachments) > 12 {
		return invalid("每项记录最多关联 12 个文件")
	}
	allowed := map[string]bool{}
	for _, f := range s.Fields {
		allowed[f.Key] = true
		value := v.Fields[f.Key]
		if !clean(&value, 4000, f.Required) {
			return invalid("请核对" + f.Label)
		}
		if v.Fields != nil {
			v.Fields[f.Key] = value
		}
		if value == "" {
			continue
		}
		switch f.Type {
		case "integer", "nonnegative":
			i, e := strconv.Atoi(value)
			if e != nil || i > 100000000 || i < 0 || (i == 0 && f.Type == "integer") {
				return invalid(f.Label + "须为有效整数")
			}
		case "decimal", "percent":
			n, e := strconv.ParseFloat(value, 64)
			if e != nil || !fulfillDecimal.MatchString(value) || (f.Type == "decimal" && n <= 0) || (f.Type == "percent" && n > 100) {
				return invalid("请核对" + f.Label)
			}
		case "date":
			if !validFulfillmentDate(value) {
				return invalid("日期格式无效：" + f.Label)
			}
		case "url":
			u, e := url.Parse(value)
			if e != nil || u.Host == "" || u.User != nil || (u.Scheme != "https" && u.Scheme != "http") {
				return invalid("请填写完整的资料网址")
			}
		}
	}
	for key := range v.Fields {
		if !allowed[key] {
			return invalid("包含未识别的业务字段")
		}
	}
	if c := v.Fields["code"]; c != "" && !fulfillCode.MatchString(c) {
		return invalid("商品税号须为 6–12 位数字")
	}
	f := v.Fields
	switch v.Kind {
	case "certificate":
		if f["issued"] != "" && f["issued"] > v.DueDate {
			return invalid("有效期不能早于签发日期")
		}
		if v.Status == "已核验" && (f["certificate"] == "" || f["issuer"] == "" || len(v.Attachments) == 0) {
			return invalid("核验证书需要证书号、签发机构及证书或测试报告")
		}
	case "schedule":
		if (v.Version > 0 || v.Status == "已取消") && (f["reason"] == "" || f["confirmation"] == "" && len(v.Attachments) == 0) {
			return invalid("修改交付计划须记录原因及客户确认")
		}
	case "production":
		if v.count("completed") > v.count("quantity") || v.Status == "已完成" && v.count("completed") != v.count("quantity") {
			return invalid("请核对实完数量；完成任务时须达到任务数")
		}
	case "inspection":
		if (v.Status == "不合格待返工" || v.Status == "待复验") && (f["rework"] == "" || f["recheck"] == "") {
			return invalid("请填写返工负责人、措施与复验日期")
		}
		if v.Status == "已放行" && (f["releasedBy"] == "" || len(v.Attachments) == 0) {
			return invalid("放行需要验货报告与放行人")
		}
	case "packing":
		gross, _ := strconv.ParseFloat(f["grossKg"], 64)
		net, _ := strconv.ParseFloat(f["netKg"], 64)
		if gross < net {
			return invalid("毛重不能小于净重")
		}
	case "documents":
		if v.RelatedID == "" {
			return invalid("请关联已核实的装箱记录")
		}
		if v.Status == "已复核" && f["reviewer"] == "" {
			return invalid("请填写单证复核人")
		}
	case "customs":
		if v.Status != "待委托" && (f["declaration"] == "" || len(v.Attachments) == 0) {
			return invalid("请填写申报编号并上传对应回执")
		}
	case "bill":
		if slices.Contains([]string{"已签发", "已放单"}, v.Status) && len(v.Attachments) == 0 {
			return invalid("请上传承运人或货代回件")
		}
		if v.Status == "已放单" && f["release"] == "" {
			return invalid("请填写放单指示和审批人")
		}
	case "tax":
		if v.Status == "待补件" && f["missing"] == "" {
			return invalid("请列出待补资料")
		}
		if v.Status == "已复核" && (f["declaration"] == "" || f["purchase"] == "" || f["sale"] == "" || f["transport"] == "" || f["missing"] != "" || f["review"] == "" || len(v.Attachments) == 0) {
			return invalid("请补齐报关、购销、运输凭证及附件，清除缺件后填写复核意见")
		}
	case "claim":
		if v.Status == "已处理" && (f["resolution"] == "" || len(v.Attachments) == 0) {
			return invalid("请上传凭证并填写处理结果")
		}
	}
	return nil
}
func (v fulfillmentInput) count(key string) int64 {
	i, _ := strconv.ParseInt(v.Fields[key], 10, 64)
	return i
}

func mergeLink(given *string, actual string) error {
	if *given != "" && *given != actual {
		return invalid("关联的商品、客户、订单或货件不一致")
	}
	*given = actual
	return nil
}
func (a *app) saveFulfillment(ctx context.Context, tx *sql.Tx, id string, body json.RawMessage) (string, error) {
	var v fulfillmentInput
	if err := unpack(body, &v); err != nil {
		return "", err
	}
	spec, ok := fulfillmentSpecFor(v.Kind)
	if !ok {
		return "", invalid("未知业务环节")
	}
	if principalFor(ctx).Role == "finance" && v.Kind != "tax" {
		return "", problem{403, "财务岗位仅可操作退税资料"}
	}
	if err := v.validate(spec); err != nil {
		return "", err
	}
	if v.Attachments == nil {
		v.Attachments = []fulfillmentAttachment{}
	}
	actor := principalFor(ctx)
	for i, file := range v.Attachments {
		if err := tx.QueryRowContext(ctx, "SELECT filename FROM team_files WHERE id=$1 AND ($2='admin' OR owner_id=$3 AND owner_id<>'' OR audience=$2 AND $2<>'sales')", file.ID, actor.Role, actor.ID).Scan(&v.Attachments[i].Name); err != nil {
			return "", err
		}
	}
	var ordered, shipped int64
	var origin, dest, currency string
	if v.ShipmentID != "" {
		var order string
		if err := tx.QueryRowContext(ctx, "SELECT order_id,quantity,origin,destination FROM shipments WHERE id=$1", v.ShipmentID).Scan(&order, &shipped, &origin, &dest); err != nil {
			return "", err
		}
		if err := mergeLink(&v.OrderID, order); err != nil {
			return "", err
		}
	}
	if v.OrderID != "" {
		var product, customer, quote string
		if err := tx.QueryRowContext(ctx, "SELECT product_id,customer_id,quote_id,quantity,currency FROM orders WHERE id=$1 FOR UPDATE", v.OrderID).Scan(&product, &customer, &quote, &ordered, &currency); err != nil {
			return "", err
		}
		for _, link := range []struct {
			p     *string
			value string
		}{{&v.ProductID, product}, {&v.CustomerID, customer}, {&v.QuoteID, quote}} {
			if err := mergeLink(link.p, link.value); err != nil {
				return "", err
			}
		}
	} else if v.QuoteID != "" {
		var product, customer string
		if err := tx.QueryRowContext(ctx, "SELECT product_id,customer_id FROM quotes WHERE id=$1", v.QuoteID).Scan(&product, &customer); err != nil {
			return "", err
		}
		if err := mergeLink(&v.ProductID, product); err != nil {
			return "", err
		}
		if err := mergeLink(&v.CustomerID, customer); err != nil {
			return "", err
		}
	}
	if v.ProductID == "" || spec.Scope == "customer" && v.CustomerID == "" || (spec.Scope == "order" || spec.Scope == "shipment") && v.OrderID == "" || spec.Scope == "shipment" && v.ShipmentID == "" {
		return "", invalid("请关联该阶段要求的商品、客户、订单或货件")
	}
	if id != "" {
		var kind, product, order string
		var version int
		err := tx.QueryRowContext(ctx, "SELECT kind,product_id,coalesce(order_id,''),version FROM fulfillment_records WHERE id=$1 FOR UPDATE", id).Scan(&kind, &product, &order, &version)
		if err != nil {
			return "", err
		}
		if kind != v.Kind || product != v.ProductID || order != v.OrderID {
			return "", invalid("已保存记录的业务类型、商品及订单不能改绑")
		}
		if version != v.Version {
			return "", conflict("记录已更新，请刷新后重试")
		}
	} else if v.Version != 0 {
		return "", invalid("新建记录的版本号无效")
	}
	var packing map[string]string
	if v.RelatedID != "" {
		var kind, order, status, ship string
		var raw []byte
		if err := tx.QueryRowContext(ctx, "SELECT kind,coalesce(order_id,''),status,fields,coalesce(shipment_id,'') FROM fulfillment_records WHERE id=$1", v.RelatedID).Scan(&kind, &order, &status, &raw, &ship); err != nil {
			return "", err
		}
		if kind != spec.Related || order != v.OrderID || ship != "" && v.ShipmentID != "" && ship != v.ShipmentID {
			return "", invalid("前序资料须属于同一订单与正确的业务环节")
		}
		if v.Kind == "documents" {
			if status != "已核实" {
				return "", invalid("请先核实装箱数据")
			}
			if err := json.Unmarshal(raw, &packing); err != nil {
				return "", err
			}
			if v.ShipmentID == "" {
				v.ShipmentID = ship
			}
		}
	}
	if v.Kind == "schedule" || v.Kind == "production" || v.Kind == "packing" {
		var reserved, inShipment int64
		err := tx.QueryRowContext(ctx, `SELECT coalesce(sum(q),0),coalesce(sum(q) FILTER(WHERE shipment_id=$4),0) FROM
   (SELECT shipment_id,CASE WHEN kind='packing' THEN (fields->>'cartons')::bigint*(fields->>'perCarton')::bigint ELSE (fields->>'quantity')::bigint END q
    FROM fulfillment_records WHERE kind=$1 AND order_id=$2 AND id<>$3 AND status<>'已取消') existing`, v.Kind, v.OrderID, id, v.ShipmentID).Scan(&reserved, &inShipment)
		if err != nil {
			return "", err
		}
		q := v.count("quantity")
		if v.Kind == "packing" {
			q = v.count("cartons") * v.count("perCarton")
		}
		if v.Status != "已取消" && (q > ordered-reserved || v.Kind == "packing" && v.ShipmentID != "" && q > shipped-inShipment) {
			return "", conflict("该批数量超过订单或货件剩余可分配数量")
		}
	}
	if v.Kind == "claim" && (v.count("quantity") > ordered || v.ShipmentID != "" && v.count("quantity") > shipped) {
		return "", invalid("涉及数量超过订单或货件数量")
	}
	if v.Kind == "bill" && (!strings.EqualFold(origin, v.Fields["origin"]) || !strings.EqualFold(dest, v.Fields["destination"])) && v.Fields["variance"] == "" {
		return "", invalid("提单港口与货件不一致，请记录差异及处置")
	}
	snapshot := map[string]any{}
	if v.Kind == "documents" {
		if !strings.EqualFold(currency, v.Fields["currency"]) {
			return "", invalid("商业发票币种与订单不一致")
		}
		var sku, name, unit, code, client, terms, unitPrice, amount string
		if len(v.PackingIDs) > 60 {
			return "", invalid("每份单证最多合并 60 个附加装箱批次")
		}
		if len(v.PackingIDs) > 0 {
			party := ""
			for _, id := range append([]string{v.RelatedID}, v.PackingIDs...) {
				var actual, declared, bill string
				if err := tx.QueryRowContext(ctx, "SELECT consignee,coalesce(declared,''),coalesce(bill_party,'') FROM packing_consignee WHERE id=$1", id).Scan(&actual, &declared, &bill); err != nil {
					return "", err
				}
				norm := func(v string) string { return strings.ToLower(strings.Join(strings.Fields(v), " ")) }
				actual = norm(actual)
				if actual == "" || party != "" && actual != party || declared != "" && bill != "" && norm(declared) != norm(bill) {
					return "", invalid("合并制单须先确认各批次的同一实际收货主体")
				}
				party = actual
			}
		}
		lines := []map[string]string{packing}
		seen := map[string]bool{v.RelatedID: true}
		for _, extra := range v.PackingIDs {
			if seen[extra] {
				return "", invalid("装箱批次重复")
			}
			seen[extra] = true
			var raw []byte
			var ship string
			if err := tx.QueryRowContext(ctx, "SELECT fields,coalesce(shipment_id,'') FROM fulfillment_records WHERE id=$1 AND order_id=$2 AND kind='packing' AND status='已核实'", extra, v.OrderID).Scan(&raw, &ship); err != nil {
				return "", err
			}
			if ship != v.ShipmentID {
				return "", invalid("合并的装箱批次须属于同一出运货件")
			}
			var line map[string]string
			if err := json.Unmarshal(raw, &line); err != nil {
				return "", err
			}
			lines = append(lines, line)
		}
		var quantity int64
		for _, line := range lines {
			cartons, _ := strconv.ParseInt(line["cartons"], 10, 64)
			per, _ := strconv.ParseInt(line["perCarton"], 10, 64)
			quantity += cartons * per
		}
		if quantity < 1 || quantity > ordered {
			return "", invalid("装箱数量与订单数量不一致")
		}
		err := tx.QueryRowContext(ctx, `SELECT coalesce(ar.snapshot#>>'{product,sku}',p.sku),coalesce(ar.snapshot#>>'{product,name}',p.name),coalesce(ar.snapshot#>>'{product,unit}',p.unit),o.code,c.company,
    coalesce(ar.snapshot#>>'{quote,terms}',q.terms),round(o.total/o.quantity,2)::text,round(o.total*$2::bigint/o.quantity,2)::text
   FROM orders o JOIN products p ON p.id=o.product_id JOIN customers c ON c.id=o.customer_id JOIN quotes q ON q.id=o.quote_id LEFT JOIN sales_order_archive ar ON ar.order_id=o.id WHERE o.id=$1`, v.OrderID, quantity).Scan(&sku, &name, &unit, &code, &client, &terms, &unitPrice, &amount)
		if err != nil {
			return "", err
		}
		snapshot = map[string]any{"orderCode": code, "customer": client, "sku": sku, "name": name, "unit": unit, "terms": terms, "currency": currency, "quantity": quantity, "unitPrice": unitPrice, "amount": amount, "packing": packing, "packingLines": lines, "packingIds": v.PackingIDs}
	}
	fields, _ := json.Marshal(v.Fields)
	files, _ := json.Marshal(v.Attachments)
	snap, _ := json.Marshal(snapshot)
	creating := id == ""
	if creating {
		id = newID()
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO fulfillment_records(id,kind,product_id,order_id,customer_id,quote_id,shipment_id,related_id,owner,title,status,due_date,fields,attachments,snapshot)
 VALUES($1,$2,$3,nullif($4,''),nullif($5,''),nullif($6,''),nullif($7,''),nullif($8,''),$9,$10,$11,nullif($12,'')::date,$13,$14,$15)
 ON CONFLICT(id) DO UPDATE SET customer_id=excluded.customer_id,quote_id=excluded.quote_id,shipment_id=excluded.shipment_id,related_id=excluded.related_id,owner=excluded.owner,title=excluded.title,status=excluded.status,due_date=excluded.due_date,fields=excluded.fields,attachments=excluded.attachments,snapshot=excluded.snapshot,version=fulfillment_records.version+1,updated_at=now()`, id, v.Kind, v.ProductID, v.OrderID, v.CustomerID, v.QuoteID, v.ShipmentID, v.RelatedID, v.Owner, v.Title, v.Status, v.DueDate, string(fields), string(files), string(snap))
	if err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO fulfillment_revisions(record_id,version,record) SELECT id,version,to_jsonb(f) FROM fulfillment_view f WHERE id=$1", id); err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "fulfillment", spec.Label+" · "+v.Status, v.Title+" · "+v.Owner)
}
