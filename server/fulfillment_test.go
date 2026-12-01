package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
)

func TestFulfillmentOrderFilesAndRevisions(t *testing.T) {
	db := testDB(t)
	a := &app{db: db, demo: true}
	mux := http.NewServeMux()
	registerFulfillment(mux, a)
	_, err := db.Exec("INSERT INTO team_files(id,filename,mime,content,owner_id,audience) VALUES('evidence','quality-report.pdf','application/pdf',decode('25504446','hex'),'workspace-admin','operations')")
	if err != nil {
		t.Fatal(err)
	}
	file := []fulfillmentAttachment{{ID: "evidence", Name: "client-provided-name"}}
	send := func(method, path string, v fulfillmentInput, want int) string {
		t.Helper()
		w := request(mux, method, path, v, nil)
		if w.Code != want {
			t.Fatalf("%s %s (%s): want %d got %d %s", method, path, v.Kind, want, w.Code, w.Body.String())
		}
		if want >= 300 {
			return ""
		}
		var result struct{ ID string }
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result.ID
	}
	post := func(v fulfillmentInput, want int) string {
		t.Helper()
		return send("POST", "/api/fulfillment", v, want)
	}
	draft := func(kind, status string, fields map[string]string) fulfillmentInput {
		return fulfillmentInput{Kind: kind, Title: kind + " test", Owner: "W. Li", Status: status, OrderID: "o-9", Fields: fields}
	}
	schedule := draft("schedule", "客户确认", map[string]string{"batch": "B-1", "quantity": "1000"})
	schedule.DueDate = "2027-01-05"
	scheduleID := post(schedule, 201)
	schedule.Fields["quantity"] = "5000"
	post(schedule, 409)
	schedule.Version = 1
	schedule.Fields["quantity"] = "900"
	send("PUT", "/api/fulfillment/"+scheduleID, schedule, 400)
	schedule.Fields["reason"] = "Buyer revised quantity"
	schedule.Fields["confirmation"] = "Confirmed by email"
	send("PUT", "/api/fulfillment/"+scheduleID, schedule, 200)
	send("PUT", "/api/fulfillment/"+scheduleID, schedule, 409)
	prod := draft("production", "已完成", map[string]string{"factory": "Factory Test", "batch": "B-1", "quantity": "900", "completed": "900"})
	prod.RelatedID = scheduleID
	prod.DueDate = "2027-01-05"
	prodID := post(prod, 201)
	insp := draft("inspection", "不合格待返工", map[string]string{"batch": "B-1", "sample": "S-4", "result": "Glaze defect"})
	insp.RelatedID = prodID
	post(insp, 400)
	insp.Fields["rework"] = "Factory A to reglaze"
	insp.Fields["recheck"] = "2027-01-03"
	iid := post(insp, 201)
	insp.Version = 1
	insp.Status = "已放行"
	insp.Fields["releasedBy"] = "Q. Chen"
	insp.Attachments = file
	send("PUT", "/api/fulfillment/"+iid, insp, 200)
	packing := draft("packing", "已核实", map[string]string{"batch": "BOX-1", "cartons": "2", "perCarton": "10", "cartonNos": "A1–A2", "netKg": "12", "grossKg": "11", "dimensions": "40×30×22 cm", "marks": "FRONT 1/2", "consignee": "Final Receiver Ltd"})
	packing.ShipmentID = "s-9"
	packing.RelatedID = iid
	post(packing, 400)
	packing.Fields["grossKg"] = "14"
	pid := post(packing, 201)
	excessive := packing
	excessive.Fields = map[string]string{}
	for k, v := range packing.Fields {
		excessive.Fields[k] = v
	}
	excessive.Fields["perCarton"] = "4000"
	post(excessive, 409)
	doc := draft("documents", "已复核", map[string]string{"invoice": "INV-44", "seller": "Factory <A>", "buyer": "Northline", "invoiceDate": "2026-11-26", "currency": "EUR", "elements": "Stoneware mug, CN", "code": "691200", "reviewer": "L. Zhao"})
	doc.RelatedID = pid
	post(doc, 400)
	doc.Fields["currency"] = "USD"
	did := post(doc, 201)
	for _, format := range []string{"invoice", "packing", "declaration"} {
		w := request(mux, "GET", "/api/fulfillment/"+did+"/print/"+format+"?version=1", nil, nil)
		if w.Code != 200 || !strings.Contains(w.Body.String(), "INV-44") || !strings.Contains(w.Body.String(), "Factory &lt;A&gt;") {
			t.Fatalf("bad %s printable: %d %s", format, w.Code, w.Body.String())
		}
		if format == "invoice" && !strings.Contains(w.Body.String(), "USD 92.00") {
			t.Fatal("partial invoice must use 20 units at frozen 4.60")
		}
	}
	secondPack := packing
	secondPack.Fields = map[string]string{}
	for key, value := range packing.Fields {
		secondPack.Fields[key] = value
	}
	secondPack.Fields["batch"] = "BOX-2"
	secondPack.Fields["cartons"] = "1"
	secondPack.Fields["cartonNos"] = "A3"
	secondPackID := post(secondPack, 201)
	grouped := doc
	grouped.Fields = map[string]string{}
	for key, value := range doc.Fields {
		grouped.Fields[key] = value
	}
	grouped.Fields["invoice"] = "INV-45"
	grouped.PackingIDs = []string{pid}
	post(grouped, 400)
	grouped.PackingIDs = []string{secondPackID}
	groupedID := post(grouped, 201)
	for _, format := range []string{"invoice", "packing"} {
		w := request(mux, "GET", "/api/fulfillment/"+groupedID+"/print/"+format, nil, nil)
		need := "USD 138.00"
		if format == "packing" {
			need = "BOX-2"
		}
		if w.Code != 200 || !strings.Contains(w.Body.String(), need) {
			t.Fatalf("combined shipment %s did not include %s", format, need)
		}
	}
	customs := draft("customs", "已放行", map[string]string{"broker": "C. Li", "mandate": "BR-11", "declaration": "DEC-5", "eventDate": "2026-11-26"})
	customs.RelatedID = did
	customs.ShipmentID = "s-9"
	post(customs, 400)
	customs.Attachments = file
	cid := post(customs, 201)
	bill := draft("bill", "已放单", map[string]string{"number": "BL-58", "type": "Sea waybill", "shipper": "Origin Ltd.", "consignee": "Northline", "notify": "Agent", "origin": "Wrong port", "destination": "Los Angeles", "seal": "C11/S1", "release": "Approved by F. Li"})
	bill.ShipmentID = "s-9"
	bill.Attachments = file
	bill.RelatedID = did
	post(bill, 400)
	bill.Fields["origin"] = "Ningbo"
	post(bill, 201)
	tax := draft("tax", "已复核", map[string]string{"business": "外贸企业一般出口", "code": "691200", "rate": "101", "effective": "2026-11-01", "declaration": "DEC-5/1", "purchase": "VAT-5", "sale": "INV-44", "transport": "BL-58", "review": "Checked"})
	tax.RelatedID = cid
	tax.Attachments = file
	post(tax, 400)
	tax.Fields["rate"] = "10"
	tid := post(tax, 201)
	claim := draft("claim", "已处理", map[string]string{"batch": "BOX-1", "issue": "Transit damage", "quantity": "3", "responsibility": "Shipping inspection", "resolution": "Credit agreed"})
	claim.DueDate = "2026-12-31"
	claim.Attachments = file
	claim.ShipmentID = "s-9"
	post(claim, 201)
	hs := fulfillmentInput{Kind: "classification", Title: "Export classification", Owner: "L", Status: "已复核", ProductID: "mug", Fields: map[string]string{"market": "CN", "code": "no", "tariff": "2026", "effective": "2026-01-01", "spec": "Stoneware", "basis": "Heading note", "reviewer": "L"}}
	post(hs, 400)
	hs.Fields["code"] = "691200"
	post(hs, 201)
	cert := fulfillmentInput{Kind: "certificate", Title: "Market test", Owner: "L", Status: "已核验", ProductID: "mug", DueDate: "2026-12-01", Fields: map[string]string{"market": "DE", "model": "M-2", "requirement": "Product test", "source": "https://example.org/rules", "certificate": "CERT-1", "issuer": "Test lab"}}
	post(cert, 400)
	cert.Attachments = file
	post(cert, 201)
	hold := fulfillmentInput{Kind: "compliance", Title: "End user check", Owner: "L", Status: "暂缓", ProductID: "mug", CustomerID: "c-01", Fields: map[string]string{"market": "US", "item": "Mug", "endUser": "Northline", "endUse": "Retail", "basis": "Pending documents", "reason": "Need supporting documents", "reviewer": "L"}}
	hid := post(hold, 201)
	_, err = db.Exec("INSERT INTO quotes(id,customer_id,product_id,quantity,unit_price,currency,terms) VALUES('hold-test','c-01','mug',5,3,'USD','FOB')")
	if err == nil || !strings.Contains(err.Error(), "合规复核暂缓") {
		t.Fatalf("quote hold failed %v", err)
	}
	_, err = db.Exec("INSERT INTO shipments(id,order_id,tracking_no,carrier,origin,destination,quantity) VALUES('hold-ship','o-9','H','C','A','B',1)")
	if err == nil || !strings.Contains(err.Error(), "合规复核暂缓") {
		t.Fatalf("shipment hold failed %v", err)
	}
	hold.Status = "可继续"
	hold.Version = 1
	send("PUT", "/api/fulfillment/"+hid, hold, 200)
	if _, err = db.Exec("INSERT INTO quotes(id,customer_id,product_id,quantity,unit_price,currency,terms) VALUES('hold-test','c-01','mug',5,3,'USD','FOB')"); err != nil {
		t.Fatal(err)
	}
	h := request(mux, "GET", "/api/fulfillment/"+iid+"/history", nil, nil)
	var revisions []struct {
		Version     int
		Attachments []fulfillmentAttachment
	}
	if err = json.Unmarshal(h.Body.Bytes(), &revisions); err != nil || len(revisions) != 2 || revisions[0].Attachments[0].Name != "quality-report.pdf" {
		t.Fatalf("revision evidence %s", h.Body.String())
	}
	r := httptest.NewRequest("GET", "/api/fulfillment", nil)
	r = r.WithContext(context.WithValue(r.Context(), actorKey{}, actor{ID: "f", Role: "finance"}))
	w := httptest.NewRecorder()
	a.fulfillmentList(w, r)
	var seen struct {
		Records []struct{ ID, Kind string }
		Specs   []fulfillmentSpec
	}
	if e := json.Unmarshal(w.Body.Bytes(), &seen); e != nil || len(seen.Records) != 1 || seen.Records[0].ID != tid || len(seen.Specs) != 1 || seen.Specs[0].Key != "tax" {
		t.Fatal("finance scope failed", w.Body.String())
	}
	lst := request(mux, "GET", "/api/fulfillment", nil, nil)
	if e := json.Unmarshal(lst.Body.Bytes(), &seen); e != nil {
		t.Fatal(e)
	}
	kinds := map[string]bool{}
	for _, r := range seen.Records {
		kinds[r.Kind] = true
	}
	if len(kinds) != 12 {
		var keys []string
		for k := range kinds {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		t.Fatalf("expected all kinds, got %v", keys)
	}
}
