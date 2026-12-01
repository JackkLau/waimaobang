package main

import (
	"encoding/json"
	"html/template"
	"net/http"
	"strconv"
)

type fulfillmentDoc struct {
	Title    string
	Fields   map[string]string
	Version  int
	Snapshot struct {
		OrderCode, Customer, SKU, Name, Unit, Terms, Currency, UnitPrice, Amount string
		Quantity                                                                 int64
		Packing                                                                  map[string]string
		PackingLines                                                             []map[string]string
	}
}

var fulfillmentPrintPage = template.Must(template.New("print").Parse(`<!doctype html><html lang="en"><meta charset="UTF-8"><title>{{.Title}} · {{.Fields.invoice}}</title><style>
body{max-width:850px;margin:40px auto;padding:24px;color:#18263a;font:15px/1.5 system-ui}header{border-bottom:3px solid #234269}h1{font-size:28px}h2{font-size:17px;margin-top:25px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #b9c4ce;padding:8px;text-align:left}p{white-space:pre-line}footer{margin-top:40px;color:#546272}@media print{body{margin:0;padding:12px}}
</style><header><h1>{{.Title}}</h1><p>Invoice {{.Fields.invoice}} · Order {{.Snapshot.OrderCode}} · Date {{.Fields.invoiceDate}} · Revision {{.Version}}</p></header>
<table><tr><th>Seller / 卖方</th><th>Buyer / 买方</th></tr><tr><td><p>{{.Fields.seller}}</p></td><td><p>{{.Fields.buyer}}</p></td></tr></table>
<h2>Goods / 货物</h2><table><tr><th>SKU</th><th>Product</th><th>Quantity</th><th>Unit</th>{{if eq .Title "Commercial Invoice"}}<th>Unit price</th><th>Amount</th>{{end}}</tr>
<tr><td>{{.Snapshot.SKU}}</td><td>{{.Snapshot.Name}}</td><td>{{.Snapshot.Quantity}}</td><td>{{.Snapshot.Unit}}</td>{{if eq .Title "Commercial Invoice"}}<td>{{.Snapshot.Currency}} {{.Snapshot.UnitPrice}}</td><td>{{.Snapshot.Currency}} {{.Snapshot.Amount}}</td>{{end}}</tr></table>
{{if eq .Title "Commercial Invoice"}}<h2>Terms / 成交条件</h2><p>{{.Snapshot.Terms}}</p><p><strong>Total / 合计：{{.Snapshot.Currency}} {{.Snapshot.Amount}}</strong></p>
{{else}}<h2>Packing / 实装</h2>{{range .Snapshot.PackingLines}}<table><tr><th>Batch / 批次</th><td>{{.batch}}</td></tr><tr><th>Cartons / 箱号</th><td>{{.cartonNos}} · {{.cartons}} cartons × {{.perCarton}} units</td></tr>
<tr><th>Net / gross weight</th><td>{{.netKg}} kg / {{.grossKg}} kg</td></tr><tr><th>Carton dimensions</th><td>{{.dimensions}}</td></tr><tr><th>Shipping marks</th><td>{{.marks}}</td></tr></table>{{end}}
{{if eq .Title "Customs Declaration Worksheet"}}<h2>Declaration details / 申报资料草稿</h2><p>HS / 税号：{{.Fields.code}}
Specifications & origin / 申报要素：{{.Fields.elements}}
Transaction value / 成交金额：{{.Snapshot.Currency}} {{.Snapshot.Amount}}</p>{{end}}{{end}}
<footer>Prepared from order {{.Snapshot.OrderCode}} and verified packing records. {{with .Fields.reviewer}}Reviewed by {{.}}.{{end}}</footer></html>`))

func (a *app) fulfillmentPrint(w http.ResponseWriter, r *http.Request) {
	if principalFor(r.Context()).Role == "finance" {
		respondError(w, 403, "财务岗位仅可浏览退税资料")
		return
	}
	titles := map[string]string{"invoice": "Commercial Invoice", "packing": "Packing List", "declaration": "Customs Declaration Worksheet"}
	title, ok := titles[r.PathValue("format")]
	if !ok {
		respondError(w, 404, "单证模板不存在")
		return
	}
	var raw []byte
	var err error
	if version := r.URL.Query().Get("version"); version != "" {
		n, e := strconv.Atoi(version)
		if e != nil || n < 1 {
			fail(w, invalid("版本号无效"))
			return
		}
		err = a.db.QueryRowContext(r.Context(), "SELECT record FROM fulfillment_revisions WHERE record_id=$1 AND version=$2 AND record->>'kind'='documents'", r.PathValue("id"), n).Scan(&raw)
	} else {
		err = a.db.QueryRowContext(r.Context(), "SELECT to_jsonb(f) FROM fulfillment_view f WHERE id=$1 AND kind='documents'", r.PathValue("id")).Scan(&raw)
	}
	if err != nil {
		fail(w, err)
		return
	}
	var doc fulfillmentDoc
	if err = json.Unmarshal(raw, &doc); err != nil {
		fail(w, err)
		return
	}
	if len(doc.Snapshot.PackingLines) == 0 {
		doc.Snapshot.PackingLines = []map[string]string{doc.Snapshot.Packing}
	}
	doc.Title = title
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'")
	_ = fulfillmentPrintPage.Execute(w, doc)
}
