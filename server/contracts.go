package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"sort"
	"strings"
)

func registerContracts(mux *http.ServeMux, a *app) {
	mux.HandleFunc("GET /api/contracts", a.workspaceAuth(a.contractsList))
	mux.HandleFunc("POST /api/contracts/{id}/archive", a.workspaceAuth(a.contractArchive))
	mux.HandleFunc("POST /api/contracts", a.workspaceAuth(a.mutation(a.saveContract)))
	mux.HandleFunc("POST /api/contracts/{id}/batches", a.workspaceAuth(a.mutation(a.saveContractBatch)))
	mux.HandleFunc("GET /api/contracts/batches/{id}/print/{format}", a.workspaceAuth(a.contractBatchPrint))
}
func (a *app) contractsList(w http.ResponseWriter, r *http.Request) {
	actor := principalFor(r.Context())
	var body json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `WITH allowed AS (SELECT c.id FROM trade_contracts c WHERE $1<>'sales' OR EXISTS(SELECT 1 FROM customer_owners o WHERE o.customer_id=c.customer_id AND o.member_id=$2))
 SELECT json_build_object('contracts',coalesce((SELECT json_agg(contract_scoped_document(to_jsonb(v),$1) ORDER BY v."createdAt" DESC) FROM trade_contracts_view v JOIN allowed a ON a.id=v.id),'[]'),
 'batches',coalesce((SELECT json_agg(json_build_object('id',b.id,'contractId',b.contract_id,'reference',b.reference,'invoice',b.invoice,'carrier',b.carrier,'origin',b.origin,'destination',b.destination,'createdAt',b.created_at) ORDER BY b.created_at DESC) FROM contract_batches b JOIN allowed a ON a.id=b.contract_id),'[]'),
 'packings',coalesce((SELECT json_agg(json_build_object('id',f.id,'orderId',f.order_id,'contractId',l.contract_id,'title',f.title,'batch',f.fields->>'batch','quantity',(f.fields->>'cartons')::bigint*(f.fields->>'perCarton')::bigint,
 'carrier',s.carrier,'origin',s.origin,'destination',s.destination,'consignee',party.consignee)) FROM fulfillment_records f JOIN packing_consignee party ON party.id=f.id JOIN trade_contract_lines l ON l.order_id=f.order_id JOIN allowed a ON a.id=l.contract_id LEFT JOIN shipments s ON s.id=f.shipment_id
 WHERE $1 IN ('admin','operations') AND f.kind='packing' AND f.status='已核实' AND NOT EXISTS(SELECT 1 FROM contract_batch_lines x WHERE x.packing_id=f.id)),'[]'))`, actor.Role, actor.ID).Scan(&body)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, body)
}

// Export through a protected POST so the shared team audit records the download.
func (a *app) contractArchive(w http.ResponseWriter, r *http.Request) {
	var empty struct{}
	if err := readJSON(w, r, &empty); err != nil {
		fail(w, err)
		return
	}
	p := principalFor(r.Context())
	var record json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `SELECT contract_scoped_document(to_jsonb(v),$2) FROM trade_contracts_view v
 WHERE v.id=$1 AND ($2<>'sales' OR EXISTS(SELECT 1 FROM customer_owners ow WHERE ow.customer_id=v."customerId" AND ow.member_id=$3))`, r.PathValue("id"), p.Role, p.ID).Scan(&record)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, record)
}
func listFingerprint(ids []string) ([]string, string, error) {
	if len(ids) < 2 || len(ids) > 80 {
		return nil, "", invalid("请选择 2 至 80 项不同记录")
	}
	sorted := append([]string(nil), ids...)
	sort.Strings(sorted)
	for i, id := range sorted {
		if len(id) > 100 || strings.TrimSpace(id) == "" || strings.ContainsRune(id, 0) || i > 0 && sorted[i-1] == id {
			return nil, "", invalid("记录无效或重复")
		}
	}
	encoded, _ := json.Marshal(sorted)
	hash := sha256.Sum256(encoded)
	return sorted, hex.EncodeToString(hash[:]), nil
}

type contractConfirmation struct {
	AcceptedBy   string `json:"acceptedBy"`
	Evidence     string `json:"evidence"`
	Delivery     string `json:"delivery"`
	PaymentTerms string `json:"paymentTerms"`
}
type contractInput struct {
	QuoteIDs       []string `json:"quoteIds"`
	BuyerReference string   `json:"buyerReference"`
	contractConfirmation
}

func (a *app) saveContract(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	role := principalFor(ctx).Role
	if role != "admin" && role != "sales" && role != "sales_lead" {
		return "", problem{403, "当前岗位无法创建销售合同"}
	}
	var v contractInput
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.BuyerReference, 180, false) {
		return "", invalid("客户采购单号过长")
	}
	sorted, digest, err := listFingerprint(v.QuoteIDs)
	if err != nil {
		return "", err
	}
	var customer, currency string
	products := map[string]string{}
	distinct := map[string]bool{}
	for _, id := range sorted {
		var buyer, unit, product string
		if err = tx.QueryRowContext(ctx, "SELECT customer_id,currency,product_id FROM quotes WHERE id=$1 FOR UPDATE", id).Scan(&buyer, &unit, &product); err != nil {
			return "", err
		}
		if err = requireCustomer(ctx, tx, buyer); err != nil {
			return "", err
		}
		if customer != "" && (customer != buyer || currency != unit) {
			return "", invalid("合同各行必须属于同一客户并使用相同币种")
		}
		if distinct[product] {
			return "", invalid("请为每个不同 SKU 只选择一份报价")
		}
		distinct[product] = true
		products[id] = product
		customer = buyer
		currency = unit
	}
	var prev, previousRef string
	err = tx.QueryRowContext(ctx, "SELECT id,buyer_reference FROM trade_contracts WHERE fingerprint=$1", digest).Scan(&prev, &previousRef)
	if err == nil {
		if previousRef != v.BuyerReference {
			return "", conflict("这组商品行已归入使用不同采购单号的合同")
		}
		return prev, nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	id := newID()
	var code string
	err = tx.QueryRowContext(ctx, `INSERT INTO trade_contracts(id,code,customer_id,currency,fingerprint,buyer_reference)
 VALUES($1,'CT-'||to_char(now(),'YYMM')||'-'||lpad(nextval('contract_codes')::text,6,'0'),$2,$3,$4,$5) RETURNING code`, id, customer, currency, digest, v.BuyerReference).Scan(&code)
	if err != nil {
		return "", err
	}
	acceptance, err := json.Marshal(v.contractConfirmation)
	if err != nil {
		return "", err
	}
	for i, q := range v.QuoteIDs {
		order, err := a.order(ctx, tx, q, acceptance)
		if err != nil {
			return "", err
		}
		var matches bool
		if err := tx.QueryRowContext(ctx, "SELECT customer_id=$2 AND currency=$3 AND product_id=$4 FROM orders WHERE id=$1", order, customer, currency, products[q]).Scan(&matches); err != nil {
			return "", err
		}
		if !matches {
			return "", invalid("成交订单的客户、商品或币种与合同不一致")
		}
		result, err := tx.ExecContext(ctx, `INSERT INTO trade_contract_lines(contract_id,position,order_id,quote_id,product_id,evidence)
  SELECT $1,$2,$3,$4,$5,snapshot FROM sales_order_archive WHERE order_id=$3`, id, i+1, order, q, products[q])
		if err != nil {
			return "", err
		}
		affected, err := result.RowsAffected()
		if err != nil {
			return "", err
		}
		if affected != 1 {
			return "", conflict("订单冻结资料尚未归档，暂不能汇入合同")
		}
	}
	return id, logActivity(ctx, tx, "order", "多商品销售合同已建立", code)
}

type contractBatchInput struct {
	PackingIDs                                                                              []string `json:"packingIds"`
	Reference, Invoice, InvoiceDate, Seller, Buyer, Consignee, Carrier, Origin, Destination string
}

func (a *app) saveContractBatch(ctx context.Context, tx *sql.Tx, contract string, b json.RawMessage) (string, error) {
	actor := principalFor(ctx)
	if actor.Role != "admin" && actor.Role != "operations" {
		return "", problem{403, "仅单证与运营岗位可编制拼运批次"}
	}
	var v contractBatchInput
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	sorted, digest, err := listFingerprint(v.PackingIDs)
	if err != nil {
		return "", err
	}
	for _, field := range []*string{&v.Reference, &v.Invoice, &v.Seller, &v.Buyer, &v.Consignee, &v.Carrier, &v.Origin, &v.Destination} {
		if !clean(field, 500, true) {
			return "", invalid("请填写批次号、发票号、买卖方抬头、实际收货主体及完整航线")
		}
	}
	if !validFulfillmentDate(v.InvoiceDate) {
		return "", invalid("请填写有效的开票日期")
	}
	var locked string
	if err = tx.QueryRowContext(ctx, "SELECT id FROM trade_contracts WHERE id=$1 FOR UPDATE", contract).Scan(&locked); err != nil {
		return "", err
	}
	var previous string
	var same bool
	err = tx.QueryRowContext(ctx, "SELECT id,(reference,invoice,invoice_date,seller,buyer,consignee,carrier,origin,destination)=($3,$4,$5::date,$6,$7,$8,$9,$10,$11) FROM contract_batches WHERE contract_id=$1 AND fingerprint=$2", contract, digest, v.Reference, v.Invoice, v.InvoiceDate, v.Seller, v.Buyer, v.Consignee, v.Carrier, v.Origin, v.Destination).Scan(&previous, &same)
	if err == nil {
		if !same {
			return "", conflict("同一组装箱记录已用于其他拼运资料")
		}
		return previous, nil
	}
	if err != sql.ErrNoRows {
		return "", err
	}
	id := newID()
	_, err = tx.ExecContext(ctx, "INSERT INTO contract_batches(id,contract_id,reference,invoice,invoice_date,seller,buyer,consignee,carrier,origin,destination,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)", id, contract, v.Reference, v.Invoice, v.InvoiceDate, v.Seller, v.Buyer, v.Consignee, v.Carrier, v.Origin, v.Destination, digest)
	if err != nil {
		return "", err
	}
	orders := map[string]bool{}
	for _, packing := range sorted {
		var order, carrier, origin, dest, actual, declared, billParty string
		err = tx.QueryRowContext(ctx, `SELECT f.order_id,coalesce(s.carrier,''),coalesce(s.origin,''),coalesce(s.destination,''),party.consignee,coalesce(party.declared,''),coalesce(party.bill_party,'') FROM fulfillment_records f JOIN packing_consignee party ON party.id=f.id JOIN trade_contract_lines l ON l.order_id=f.order_id LEFT JOIN shipments s ON s.id=f.shipment_id
   WHERE l.contract_id=$1 AND f.id=$2 AND f.kind='packing' AND f.status='已核实' FOR SHARE OF f`, contract, packing).Scan(&order, &carrier, &origin, &dest, &actual, &declared, &billParty)
		if err != nil {
			return "", err
		}
		sameParty := func(a, b string) bool {
			return strings.EqualFold(strings.Join(strings.Fields(a), " "), strings.Join(strings.Fields(b), " "))
		}
		if actual == "" || !sameParty(actual, v.Consignee) || declared != "" && billParty != "" && !sameParty(declared, billParty) {
			return "", invalid("请核实每个装箱批次的实际收货主体；收货主体与提单、拼运主单须一致")
		}
		if carrier != "" && (!strings.EqualFold(carrier, v.Carrier) || !strings.EqualFold(origin, v.Origin) || !strings.EqualFold(dest, v.Destination)) {
			return "", invalid("已登记货件的承运人与航线须与拼运批次一致")
		}
		orders[order] = true
		_, err = tx.ExecContext(ctx, `INSERT INTO contract_batch_lines(batch_id,packing_id,order_id,sku,name,unit,quantity,unit_price,amount,packing,packing_version)
  SELECT $1,f.id,o.id,l.evidence#>>'{product,sku}',l.evidence#>>'{product,name}',l.evidence#>>'{product,unit}',q.qty,round(o.total/o.quantity,2),round(o.total*q.qty/o.quantity,2),f.fields,f.version
  FROM fulfillment_records f JOIN orders o ON o.id=f.order_id JOIN trade_contract_lines l ON l.order_id=o.id CROSS JOIN LATERAL (SELECT (f.fields->>'cartons')::integer*(f.fields->>'perCarton')::integer AS qty) q WHERE f.id=$2`, id, packing)
		if err != nil {
			return "", err
		}
	}
	if len(orders) < 2 {
		return "", invalid("合同拼运批次至少应包含两个不同商品行")
	}
	return id, logActivity(ctx, tx, "shipment", "已生成多行拼运单证", v.Reference+" · "+v.Invoice)
}
