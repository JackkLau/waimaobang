package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

type operation func(context.Context, *sql.Tx, string, json.RawMessage) (string, error)

func (a *app) mutation(action operation) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var body json.RawMessage
		if err := readJSON(w, r, &body); err != nil {
			fail(w, err)
			return
		}
		tx, err := a.db.BeginTx(r.Context(), nil)
		if err != nil {
			fail(w, err)
			return
		}
		defer tx.Rollback()
		id, err := action(r.Context(), tx, r.PathValue("id"), body)
		if err != nil {
			fail(w, err)
			return
		}
		if err = tx.Commit(); err != nil {
			fail(w, err)
			return
		}
		status := http.StatusCreated
		if r.Method == http.MethodPut {
			status = http.StatusOK
		}
		writeJSON(w, status, map[string]string{"id": id})
	}
}

func unpack(body json.RawMessage, target any) error {
	if len(body) == 0 || body[0] != '{' {
		return invalid("请提交 JSON 对象")
	}
	d := json.NewDecoder(bytes.NewReader(body))
	d.DisallowUnknownFields()
	if err := d.Decode(target); err != nil {
		return invalid("请求字段或数据格式无效")
	}
	return nil
}
func clean(value *string, max int, required bool) bool {
	*value = strings.TrimSpace(*value)
	return (!required || *value != "") && utf8.RuneCountInString(*value) <= max && !strings.ContainsRune(*value, '\x00')
}
func logActivity(ctx context.Context, tx *sql.Tx, kind, title, detail string) error {
	_, err := tx.ExecContext(ctx, "INSERT INTO activities(id,kind,title,detail) VALUES($1,$2,$3,$4)", newID(), kind, title, detail)
	return err
}

type customerFields struct{ Company, Contact, Email, Country string }

func (v *customerFields) valid() bool {
	if !clean(&v.Company, 180, true) || !clean(&v.Contact, 120, true) || !clean(&v.Email, 254, true) || !clean(&v.Country, 100, true) {
		return false
	}
	v.Email = strings.ToLower(v.Email)
	address, err := mail.ParseAddress(v.Email)
	return err == nil && address.Address == v.Email && strings.Contains(v.Email, "@")
}
func (a *app) customer(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v customerFields
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !v.valid() {
		return "", invalid("请填写公司、联系人、有效邮箱和国家或地区")
	}
	id := newID()
	_, err := tx.ExecContext(ctx, "INSERT INTO customers(id,company,contact,email,country) VALUES($1,$2,$3,$4,$5)", id, v.Company, v.Contact, v.Email, v.Country)
	if err != nil {
		return "", err
	}
	if p := principalFor(ctx); p.Role == "sales" {
		if _, err = tx.ExecContext(ctx, "INSERT INTO customer_owners VALUES($1,$2)", id, p.ID); err != nil {
			return "", err
		}
	}
	return id, logActivity(ctx, tx, "customer", "已创建客户", v.Company)
}
func (a *app) note(ctx context.Context, tx *sql.Tx, customerID string, b json.RawMessage) (string, error) {
	if err := requireCustomer(ctx, tx, customerID); err != nil {
		return "", err
	}
	var v struct{ Text string }
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.Text, 4000, true) {
		return "", invalid("请填写 1 至 4000 字的跟进记录")
	}
	id := newID()
	_, err := tx.ExecContext(ctx, "INSERT INTO customer_notes(id,customer_id,text) VALUES($1,$2,$3)", id, customerID, v.Text)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "customer", "已添加跟进记录", v.Text)
}
func (a *app) inquiry(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		customerFields
		ProductID string `json:"productId"`
		Quantity  int
		Message   string
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !v.valid() || !clean(&v.ProductID, 100, true) || v.Quantity < 1 || v.Quantity > 100000000 || !clean(&v.Message, 4000, false) {
		return "", invalid("请填写公司、联系人、有效邮箱、国家、产品及正整数数量")
	}
	var customerID string
	// A buyer can submit again. Preserve the CRM profile when the email is already known.
	err := tx.QueryRowContext(ctx, `INSERT INTO customers(id,company,contact,email,country) VALUES($1,$2,$3,$4,$5)
	ON CONFLICT (lower(email)) DO UPDATE SET email=customers.email RETURNING id`, newID(), v.Company, v.Contact, v.Email, v.Country).Scan(&customerID)
	if err != nil {
		return "", err
	}
	id := newID()
	_, err = tx.ExecContext(ctx, "INSERT INTO inquiries(id,customer_id,product_id,quantity,message) VALUES($1,$2,$3,$4,$5)", id, customerID, v.ProductID, v.Quantity, v.Message)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "inquiry", "收到新询盘", v.Company)
}

var moneyPattern = regexp.MustCompile(`^(0|[1-9][0-9]{0,11})(\.[0-9]{1,2})?$`)
var currencyPattern = regexp.MustCompile(`^[A-Z]{3}$`)

func positiveMoney(n json.Number) bool {
	s := n.String()
	return moneyPattern.MatchString(s) && strings.Trim(s, "0.") != ""
}
func (a *app) quote(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		InquiryID       string `json:"inquiryId"`
		CustomerID      string `json:"customerId"`
		ProductID       string `json:"productId"`
		Quantity        int
		UnitPrice       json.Number `json:"unitPrice"`
		Currency, Terms string
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	v.Currency = strings.ToUpper(strings.TrimSpace(v.Currency))
	if !clean(&v.InquiryID, 100, false) || !clean(&v.CustomerID, 100, true) || !clean(&v.ProductID, 100, true) || v.Quantity < 1 || v.Quantity > 100000000 || !positiveMoney(v.UnitPrice) || !currencyPattern.MatchString(v.Currency) || !clean(&v.Terms, 800, false) {
		return "", invalid("请核对客户、商品、数量、两位小数以内的单价和三位币种代码")
	}
	if err := requireCustomer(ctx, tx, v.CustomerID); err != nil {
		return "", err
	}
	if v.InquiryID != "" {
		var customer, product, status string
		err := tx.QueryRowContext(ctx, "SELECT customer_id,product_id,status FROM inquiries WHERE id=$1 FOR UPDATE", v.InquiryID).Scan(&customer, &product, &status)
		if err != nil {
			return "", err
		}
		if customer != v.CustomerID || product != v.ProductID {
			return "", invalid("报价客户和商品必须与询盘一致")
		}
		if status == "converted" {
			return "", conflict("该询盘已有订单")
		}
		if _, err = tx.ExecContext(ctx, "UPDATE inquiries SET status='quoted' WHERE id=$1", v.InquiryID); err != nil {
			return "", err
		}
	}
	id := newID()
	_, err := tx.ExecContext(ctx, `INSERT INTO quotes(id,inquiry_id,customer_id,product_id,quantity,unit_price,currency,terms)
	VALUES($1,NULLIF($2,''),$3,$4,$5,$6,$7,$8)`, id, v.InquiryID, v.CustomerID, v.ProductID, v.Quantity, v.UnitPrice.String(), v.Currency, v.Terms)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "quote", "已创建报价", v.Currency+" "+v.UnitPrice.String())
}
func (a *app) order(ctx context.Context, tx *sql.Tx, quoteID string, b json.RawMessage) (string, error) {
	var acceptance struct {
		AcceptedBy   string `json:"acceptedBy"`
		Evidence     string `json:"evidence"`
		Delivery     string `json:"delivery"`
		PaymentTerms string `json:"paymentTerms"`
	}
	if err := unpack(b, &acceptance); err != nil {
		return "", err
	}
	var cust string
	if err := tx.QueryRowContext(ctx, "SELECT customer_id FROM quotes WHERE id=$1", quoteID).Scan(&cust); err != nil {
		return "", err
	}
	if err := requireCustomer(ctx, tx, cust); err != nil {
		return "", err
	}
	var inquiryID sql.NullString
	if err := tx.QueryRowContext(ctx, "SELECT inquiry_id FROM quotes WHERE id=$1 FOR UPDATE", quoteID).Scan(&inquiryID); err != nil {
		return "", err
	}
	var existing string
	err := tx.QueryRowContext(ctx, "SELECT id FROM orders WHERE quote_id=$1", quoteID).Scan(&existing)
	if err == nil {
		return existing, nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	var confirmationState string
	if err = tx.QueryRowContext(ctx, "SELECT state FROM quote_handover WHERE id=$1", quoteID).Scan(&confirmationState); err != nil {
		return "", err
	}
	if confirmationState == "pending" {
		return "", conflict("请先在销售与商品协作中归档最新报价版本的买方确认")
	}
	if confirmationState == "manual" && (!clean(&acceptance.AcceptedBy, 120, true) || !clean(&acceptance.Evidence, 500, true) || !clean(&acceptance.PaymentTerms, 600, true) || !clean(&acceptance.Delivery, 300, true)) {
		return "", invalid("请登记买方确认人、书面凭据编号、交期及付款条款")
	}
	if inquiryID.Valid {
		var status string
		if err = tx.QueryRowContext(ctx, "SELECT status FROM inquiries WHERE id=$1 FOR UPDATE", inquiryID.String).Scan(&status); err != nil {
			return "", err
		}
		if status == "converted" {
			return "", conflict("该询盘的其他报价已转为订单")
		}
		if _, err = tx.ExecContext(ctx, "UPDATE inquiries SET status='converted' WHERE id=$1", inquiryID.String); err != nil {
			return "", err
		}
	}
	id := newID()
	var code string
	err = tx.QueryRowContext(ctx, `INSERT INTO orders(id,code,customer_id,quote_id,product_id,quantity,total,currency)
	SELECT $1,'WMB-'||to_char(now(),'YYMM')||'-'||nextval('order_code_seq'),customer_id,id,product_id,quantity,quantity*unit_price,currency
	FROM quotes WHERE id=$2 RETURNING code`, id, quoteID).Scan(&code)
	if err != nil {
		return "", err
	}
	if confirmationState == "manual" {
		evidence, err := json.Marshal(acceptance)
		if err != nil {
			return "", err
		}
		if _, err = tx.ExecContext(ctx, `UPDATE sales_order_archive SET snapshot=jsonb_set(snapshot,'{confirmation}',jsonb_build_object('attrs',$2::jsonb,'recordedAt',now(),'recordedBy',$3::text)) WHERE order_id=$1`, id, string(evidence), principalFor(ctx).Name); err != nil {
			return "", err
		}
	}
	if _, err = tx.ExecContext(ctx, "UPDATE quotes SET status='converted' WHERE id=$1", quoteID); err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "order", "订单已确认", code)
}

var shipmentStates = map[string]bool{"booked": true, "picked_up": true, "in_transit": true, "customs": true, "delivered": true, "exception": true}

func (a *app) shipment(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		OrderID                      string `json:"orderId"`
		TrackingNo                   string `json:"trackingNo"`
		Carrier, Origin, Destination string
		Quantity                     json.RawMessage
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.OrderID, 100, true) || !clean(&v.TrackingNo, 100, true) || !clean(&v.Carrier, 120, true) || !clean(&v.Origin, 160, true) || !clean(&v.Destination, 160, true) {
		return "", invalid("请填写订单、运单号、承运人、起运地和目的地")
	}
	id := newID()
	var orderCode string
	var ordered, allocated int
	if err := tx.QueryRowContext(ctx, "SELECT code,quantity FROM orders WHERE id=$1 FOR UPDATE", v.OrderID).Scan(&orderCode, &ordered); err != nil {
		return "", err
	}
	// Read committed takes a fresh snapshot here after any concurrent order lock holder commits.
	if err := tx.QueryRowContext(ctx, "SELECT coalesce(sum(quantity),0) FROM shipments WHERE order_id=$1", v.OrderID).Scan(&allocated); err != nil {
		return "", err
	}
	remaining := ordered - allocated
	quantity := remaining
	if v.Quantity != nil {
		var supplied int
		if err := json.Unmarshal(v.Quantity, &supplied); err != nil || supplied <= 0 {
			return "", invalid("发货数量须为正整数")
		}
		quantity = supplied
	}
	if remaining < 1 || quantity > remaining {
		return "", conflict("发货数量超过订单剩余可发数量")
	}
	_, err := tx.ExecContext(ctx, "INSERT INTO shipments(id,order_id,tracking_no,carrier,origin,destination,quantity) VALUES($1,$2,$3,$4,$5,$6,$7)", id, v.OrderID, v.TrackingNo, v.Carrier, v.Origin, v.Destination, quantity)
	if err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO shipment_events(id,shipment_id,status,location,occurred_at) VALUES($1,$2,'booked',$3,date_trunc('minute',now()))", newID(), id, v.Origin); err != nil {
		return "", err
	}
	if err = syncOrderStatus(ctx, tx, v.OrderID); err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "shipment", "已新建货件", orderCode+" · "+v.Carrier+" · "+v.TrackingNo)
}
func syncOrderStatus(ctx context.Context, tx *sql.Tx, orderID string) error {
	_, err := tx.ExecContext(ctx, "SELECT refresh_order_shipping_status($1)", orderID)
	return err
}
func (a *app) event(ctx context.Context, tx *sql.Tx, shipmentID string, b json.RawMessage) (string, error) {
	var v struct {
		Status, Location string
		OccurredAt       string `json:"occurredAt"`
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !shipmentStates[v.Status] || !clean(&v.Location, 160, true) {
		return "", invalid("请填写有效的物流状态与地点")
	}
	occurred, err := time.Parse(time.RFC3339, v.OccurredAt)
	if err != nil || occurred.After(time.Now().Add(5*time.Minute)) {
		return "", invalid("请填写含时区的实际事件时间")
	}
	var orderID string
	err = tx.QueryRowContext(ctx, "SELECT o.id FROM orders o JOIN shipments s ON s.order_id=o.id WHERE s.id=$1 FOR UPDATE OF o", shipmentID).Scan(&orderID)
	if err != nil {
		return "", err
	}
	id := newID()
	err = tx.QueryRowContext(ctx, `INSERT INTO shipment_events(id,shipment_id,status,location,occurred_at) VALUES($1,$2,$3,$4,$5)
	ON CONFLICT(shipment_id,status,location,occurred_at) DO NOTHING RETURNING id`, id, shipmentID, v.Status, v.Location, occurred).Scan(&id)
	if err == sql.ErrNoRows {
		err = tx.QueryRowContext(ctx, "SELECT id FROM shipment_events WHERE shipment_id=$1 AND status=$2 AND location=$3 AND occurred_at=$4", shipmentID, v.Status, v.Location, occurred).Scan(&id)
		return id, err
	}
	if err != nil {
		return "", err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE shipments SET status=(SELECT status FROM shipment_events WHERE shipment_id=$1 ORDER BY occurred_at DESC,created_at DESC,id LIMIT 1) WHERE id=$1`, shipmentID); err != nil {
		return "", err
	}
	if err = syncOrderStatus(ctx, tx, orderID); err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "shipment", "物流节点已更新", v.Location+" · "+v.Status)
}
func (a *app) payment(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	return a.recordOrderPayment(ctx, tx, b, false)
}

func (a *app) recordOrderPayment(ctx context.Context, tx *sql.Tx, b json.RawMessage, viaPlan bool) (string, error) {
	var v struct {
		OrderID   string `json:"orderId"`
		Amount    json.Number
		Reference string
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.OrderID, 100, true) || !clean(&v.Reference, 180, true) || !positiveMoney(v.Amount) {
		return "", invalid("请核对订单、收款金额与收款流水号")
	}
	var code, currency string
	if err := tx.QueryRowContext(ctx, "SELECT code,currency FROM orders WHERE id=$1 FOR UPDATE", v.OrderID).Scan(&code, &currency); err != nil {
		return "", err
	}
	var id string
	var same bool
	err := tx.QueryRowContext(ctx, "SELECT id,amount=$3::numeric FROM payments WHERE order_id=$1 AND reference=$2", v.OrderID, v.Reference, v.Amount.String()).Scan(&id, &same)
	if err == nil {
		if !same {
			return "", conflict("同一流水号已登记了不同金额")
		}
		return id, nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	var enough bool
	err = tx.QueryRowContext(ctx, `SELECT o.total-COALESCE((SELECT sum(amount) FROM payments WHERE order_id=o.id),0)
 - CASE WHEN $3 THEN 0 ELSE COALESCE((SELECT sum(p.amount-COALESCE((SELECT sum(a.amount) FROM td_allocations a WHERE a.plan_id=p.id),0)) FROM td_plans p WHERE p.order_id=o.id),0) END
 >=$2::numeric FROM orders o WHERE o.id=$1`, v.OrderID, v.Amount.String(), viaPlan).Scan(&enough)
	if err != nil {
		return "", err
	}
	if !enough {
		if !viaPlan {
			return "", conflict("金额超过未分配给应收计划的订单余额；已安排的款项请到应收与核销登记")
		}
		return "", conflict("收款金额超过订单待收余额")
	}
	id = newID()
	_, err = tx.ExecContext(ctx, "INSERT INTO payments(id,order_id,amount,currency,reference) VALUES($1,$2,$3,$4,$5)", id, v.OrderID, v.Amount.String(), currency, v.Reference)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "payment", "已登记收款", code+" · "+currency+" "+v.Amount.String())
}
