package main

import (
	"encoding/json"
	"html/template"
	"net/http"
)

type contractPrint struct {
	Title, Code, Currency, Reference, Invoice, Date, Seller, Buyer, Consignee, Carrier, Origin, Destination, Total, Gross, Net, Cartons string
	Lines                                                                                                                               []struct {
		SKU, Name, Unit, UnitPrice, Amount string
		Qty                                int
		Packing                            map[string]string
	}
}

var contractPaper = template.Must(template.New("contract").Parse(`<!doctype html><html><meta charset="utf-8"><title>{{.Title}} · {{.Invoice}}</title><style>body{max-width:1050px;margin:36px auto;padding:20px;font:14px/1.5 system-ui;color:#18263a}h1{border-bottom:3px solid #264566}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border:1px solid #bcc8d4;padding:8px;text-align:left}td{white-space:pre-line}footer{margin-top:22px}@media print{body{margin:0;padding:0}}</style><h1>{{.Title}}</h1><p>Commercial invoice {{.Invoice}} · {{.Date}} · Contract {{.Code}} · Batch {{.Reference}}</p><table><tr><th>Seller / 卖方</th><th>Buyer / 买方</th></tr><tr><td>{{.Seller}}</td><td>{{.Buyer}}</td></tr></table><p>Consignee / 实际收货主体：{{.Consignee}}</p><p>{{.Carrier}} · {{.Origin}} → {{.Destination}}</p>
{{if eq .Title "Commercial Invoice"}}<table><tr><th>SKU</th><th>Goods</th><th>Qty</th><th>Unit</th><th>Unit price</th><th>Amount</th></tr>{{range .Lines}}<tr><td>{{.SKU}}</td><td>{{.Name}}</td><td>{{.Qty}}</td><td>{{.Unit}}</td><td>{{.UnitPrice}}</td><td>{{.Amount}}</td></tr>{{end}}</table><h2>Total / 合计：{{.Currency}} {{.Total}}</h2>
{{else}}<table><tr><th>SKU / Goods</th><th>Cartons / marks</th><th>Qty</th><th>Carton dimensions</th><th>Net kg</th><th>Gross kg</th></tr>{{range .Lines}}<tr><td>{{.SKU}} · {{.Name}}</td><td>{{.Packing.batch}} · {{.Packing.cartonNos}}<br>{{.Packing.marks}}</td><td>{{.Packing.cartons}} × {{.Packing.perCarton}} = {{.Qty}}</td><td>{{.Packing.dimensions}}</td><td>{{.Packing.netKg}}</td><td>{{.Packing.grossKg}}</td></tr>{{end}}</table><strong>{{.Cartons}} cartons · Net {{.Net}} kg · Gross {{.Gross}} kg</strong>{{end}}<footer>Prepared from approved packing records for consolidated batch {{.Reference}}.</footer></html>`))

func (a *app) contractBatchPrint(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	format := r.PathValue("format")
	title := map[string]string{"invoice": "Commercial Invoice", "packing": "Packing List"}[format]
	if title == "" {
		respondError(w, 404, "单证类型无效")
		return
	}
	var v contractPrint
	var raw json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `SELECT c.code,c.currency,b.reference,b.invoice,b.invoice_date::text,b.seller,b.buyer,b.consignee,b.carrier,b.origin,b.destination,
 sum(x.amount)::text,sum((x.packing->>'grossKg')::numeric)::text,sum((x.packing->>'netKg')::numeric)::text,sum((x.packing->>'cartons')::int)::text,
 json_agg(json_build_object('sku',x.sku,'name',x.name,'unit',x.unit,'qty',x.quantity,'amount',x.amount::text,'unitPrice',x.unit_price::text,'packing',x.packing) ORDER BY l.position,x.packing_id)
 FROM contract_batches b JOIN trade_contracts c ON c.id=b.contract_id JOIN contract_batch_lines x ON x.batch_id=b.id JOIN trade_contract_lines l ON l.order_id=x.order_id
 WHERE b.id=$1 AND ($2<>'sales' OR EXISTS(SELECT 1 FROM customer_owners own WHERE own.customer_id=c.customer_id AND own.member_id=$3)) GROUP BY c.id,b.id`, r.PathValue("id"), p.Role, p.ID).Scan(&v.Code, &v.Currency, &v.Reference, &v.Invoice, &v.Date, &v.Seller, &v.Buyer, &v.Consignee, &v.Carrier, &v.Origin, &v.Destination, &v.Total, &v.Gross, &v.Net, &v.Cartons, &raw)
	if err != nil {
		fail(w, err)
		return
	}
	if err = json.Unmarshal(raw, &v.Lines); err != nil {
		fail(w, err)
		return
	}
	v.Title = title
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'")
	_ = contractPaper.Execute(w, v)
}
