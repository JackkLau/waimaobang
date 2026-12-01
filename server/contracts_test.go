package main

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
)

func TestMultiSKUContracts(t *testing.T) {
	db := testDB(t)
	a := &app{db: db, demo: true}
	h := a.routes()
	_, err := db.Exec(`INSERT INTO quotes(id,customer_id,product_id,quantity,unit_price,currency,terms) VALUES
 ('qa-1','c-01','mug',50,4.50,'USD','FOB'),('qa-2','c-01','tote',80,3.75,'USD','FOB'),
 ('qa-3','c-02','board',20,5,'USD','FOB'),('qa-4','c-01','jar',20,4,'EUR','FOB'),('qa-5','c-01','mug',20,5,'USD','FOB');
 INSERT INTO sales_records(id,kind,quote_id,attrs) VALUES('qa-version','quoteVersion','qa-2','{"version":"1","margin":"SENSITIVE-MARGIN"}')`)
	if err != nil {
		t.Fatal(err)
	}
	call := func(path string, body any, want int) string {
		t.Helper()
		w := request(h, "POST", path, body, nil)
		if w.Code != want {
			t.Fatalf("POST %s: %d, expected %d: %s", path, w.Code, want, w.Body.String())
		}
		var response struct{ ID string }
		_ = json.Unmarshal(w.Body.Bytes(), &response)
		return response.ID
	}
	basket := map[string]any{"quoteIds": []string{"qa-1", "qa-2"}, "buyerReference": "BUY-234", "acceptedBy": "PRIVATE-CONTACT", "evidence": "PRIVATE-REFERENCE", "delivery": "2027-01-19", "paymentTerms": "30% deposit"}
	for _, ids := range [][]string{{"qa-1", "qa-1"}, {"qa-1", "qa-3"}, {"qa-1", "qa-4"}, {"qa-1", "qa-5"}} {
		body := map[string]any{"quoteIds": ids}
		call("/api/contracts", body, 400)
	}
	call("/api/contracts", basket, 409)
	var count int
	if e := db.QueryRow("SELECT count(*) FROM orders WHERE quote_id='qa-1'").Scan(&count); e != nil || count != 0 {
		t.Fatalf("partial order survived rollback %v %d", e, count)
	}
	if _, err = db.Exec(`INSERT INTO sales_records(id,kind,quote_id,parent_id,attrs) VALUES('accepted','confirmation','qa-2','qa-version','{"acceptedBy":"PRIVATE-CONTACT","purchaseOrder":"ORDER-77"}')`); err != nil {
		t.Fatal(err)
	}
	contract := call("/api/contracts", basket, 201)
	basket["quoteIds"] = []string{"qa-2", "qa-1"}
	if again := call("/api/contracts", basket, 201); again != contract {
		t.Fatal("retry duplicated contract")
	}
	var first, second string
	if e := db.QueryRow("SELECT min(order_id) FILTER(WHERE quote_id='qa-1'),min(order_id) FILTER(WHERE quote_id='qa-2') FROM trade_contract_lines WHERE contract_id=$1", contract).Scan(&first, &second); e != nil {
		t.Fatal(e)
	}
	if first == "" || second == "" || first == second {
		t.Fatal("line orders missing")
	}
	call("/api/payments", map[string]any{"orderId": first, "amount": 30, "reference": "WIRED"}, 201)
	call("/api/shipments", map[string]any{"orderId": first, "quantity": 20, "trackingNo": "FIRST", "carrier": "Line", "origin": "Shanghai", "destination": "Rotterdam"}, 201)
	pack := func(order, batch, party string, quantity int) string {
		return call("/api/fulfillment", fulfillmentInput{Kind: "packing", OrderID: order, Owner: "Warehouse", Title: batch, Status: "已核实", Fields: map[string]string{"batch": batch, "cartons": "1", "perCarton": strconv.Itoa(quantity), "netKg": "8.5", "grossKg": "10", "dimensions": "40×35×22 cm", "cartonNos": batch, "marks": "WMB", "consignee": party}}, 201)
	}
	p1 := pack(first, "A1", "Final Receiver Ltd", 12)
	p2 := pack(second, "B1", "Final Receiver Ltd", 8)
	wrong := pack(second, "B2", "Different Receiver", 4)
	batch := contractBatchInput{PackingIDs: []string{p1, wrong}, Reference: "SHIP-MULTI-1", Invoice: "CI-GROUP-1", InvoiceDate: "2026-11-27", Seller: "Export Co.", Buyer: "Northline", Consignee: "Final Receiver Ltd", Carrier: "Line", Origin: "Shanghai", Destination: "Rotterdam"}
	call("/api/contracts/"+contract+"/batches", batch, 400)
	batch.PackingIDs = []string{p1, p2}
	bid := call("/api/contracts/"+contract+"/batches", batch, 201)
	if again := call("/api/contracts/"+contract+"/batches", batch, 201); again != bid {
		t.Fatal("duplicate batch")
	}
	for _, fmt := range []string{"invoice", "packing"} {
		w := request(h, "GET", "/api/contracts/batches/"+bid+"/print/"+fmt, nil, nil)
		s := w.Body.String()
		if w.Code != 200 || !strings.Contains(s, "DW-003") || !strings.Contains(s, "BG-002") || !strings.Contains(s, "Final Receiver Ltd") {
			t.Fatalf("wrong %s print: %s", fmt, s)
		}
		if fmt == "invoice" && !strings.Contains(s, "USD 84.00") {
			t.Fatal(s)
		}
		if fmt == "packing" && (!strings.Contains(s, "2 cartons") || !strings.Contains(s, "Gross 20 kg")) {
			t.Fatal(s)
		}
	}
	if _, err = db.Exec(`INSERT INTO team_members(id,login,display_name,role,secret_hash) VALUES('agent-a','a','A','sales','x'),('agent-b','b','B','sales','x');
 INSERT INTO customer_owners(customer_id,member_id) VALUES('c-01','agent-a')`); err != nil {
		t.Fatal(err)
	}
	scoped := func(user, role string) string {
		t.Helper()
		r := httptest.NewRequest("GET", "/api/contracts", nil)
		r = r.WithContext(context.WithValue(r.Context(), actorKey{}, actor{ID: user, Role: role}))
		w := httptest.NewRecorder()
		a.contractsList(w, r)
		if w.Code != 200 {
			t.Fatal(w.Body.String())
		}
		return w.Body.String()
	}
	reps := scoped("agent-a", "sales")
	if !strings.Contains(reps, contract) || strings.Contains(reps, "PRIVATE-CONTACT") || strings.Contains(reps, "SENSITIVE-MARGIN") || strings.Contains(reps, "PRIVATE-REFERENCE") {
		t.Fatal("scoped evidence incorrect " + reps)
	}
	if strings.Contains(scoped("agent-b", "sales"), contract) {
		t.Fatal("another representative could see contract")
	}
	managerView := scoped("workspace-admin", "admin")
	if !strings.Contains(managerView, "PRIVATE-CONTACT") || !strings.Contains(managerView, "SENSITIVE-MARGIN") {
		t.Fatal("manager archive missing")
	}
	var listing struct {
		Contracts []struct {
			Total float64
			Lines []struct {
				Paid    float64
				Shipped int
			}
		}
	}
	if err = json.Unmarshal([]byte(managerView), &listing); err != nil || len(listing.Contracts) != 1 || listing.Contracts[0].Total != 525 || listing.Contracts[0].Lines[0].Paid != 30 || listing.Contracts[0].Lines[0].Shipped != 20 {
		t.Fatalf("failed contract totals/line execution %v %+v", err, listing)
	}
	var code string
	if err = db.QueryRow("SELECT code FROM trade_contracts WHERE id=$1", contract).Scan(&code); err != nil {
		t.Fatal(err)
	}
	search := request(h, "GET", "/api/search?q="+code, nil, nil)
	if search.Code != 200 || !strings.Contains(search.Body.String(), contract) {
		t.Fatalf("contract search %d %s", search.Code, search.Body.String())
	}

	archive := request(h, "POST", "/api/contracts/"+contract+"/archive", map[string]string{}, nil)
	if archive.Code != 200 || !strings.Contains(archive.Body.String(), "PRIVATE-REFERENCE") {
		t.Fatalf("protected evidence export %d %s", archive.Code, archive.Body.String())
	}
	if err = db.QueryRow("SELECT count(*) FROM team_audit WHERE path=$1 AND status=200", "/api/contracts/"+contract+"/archive").Scan(&count); err != nil || count != 1 {
		t.Fatalf("archive export audit count=%d %v", count, err)
	}

}
