package main

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"testing"
	"time"
)

func TestShipmentQuantityAndDelivery(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, demo: true}).routes()
	const order = "o-12" // This seeded order contains 2,600 units and has no shipments.
	book := func(tracking string, quantity any, include bool) *httptest.ResponseRecorder {
		body := map[string]any{"orderId": order, "trackingNo": tracking, "carrier": "Freight", "origin": "Shanghai", "destination": "Singapore"}
		if include {
			body["quantity"] = quantity
		}
		return request(h, "POST", "/api/shipments", body, nil)
	}
	checkID := func(w *httptest.ResponseRecorder) string {
		t.Helper()
		if w.Code != 201 {
			t.Fatalf("booking failed: %d %s", w.Code, w.Body.String())
		}
		var result struct{ ID string }
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result.ID
	}
	deliver := func(id string) {
		t.Helper()
		w := request(h, "POST", "/api/shipments/"+id+"/events", map[string]any{"status": "delivered", "location": "Singapore", "occurredAt": time.Now().UTC().Format(time.RFC3339Nano)}, nil)
		if w.Code != 201 {
			t.Fatalf("delivery failed %d %s", w.Code, w.Body.String())
		}
	}
	checkStatus := func(expected string) {
		t.Helper()
		var status string
		if err := db.QueryRow("SELECT status FROM orders WHERE id=$1", order).Scan(&status); err != nil || status != expected {
			t.Fatalf("order status %q; want %q, err %v", status, expected, err)
		}
	}
	for _, bad := range []any{0, -1, 1.5, nil, "12"} {
		if result := book("invalid", bad, true); result.Code != 400 {
			t.Fatalf("invalid quantity %v returned %d", bad, result.Code)
		}
	}
	first := checkID(book("batch-one", 1000, true))
	checkStatus("confirmed")
	deliver(first)
	checkStatus("in_transit")
	results := make(chan *httptest.ResponseRecorder, 2)
	for _, no := range []string{"batch-two-A", "batch-two-B"} {
		go func(tracking string) { results <- book(tracking, 900, true) }(no)
	}
	a, b := <-results, <-results
	if a.Code == 409 {
		a, b = b, a
	}
	second := checkID(a)
	if b.Code != 409 {
		t.Fatalf("concurrent over-allocation returned %d", b.Code)
	}
	third := checkID(book("batch-three", nil, false))
	if w := book("batch-extra", nil, false); w.Code != 409 {
		t.Fatalf("fully allocated order admitted another shipment %d", w.Code)
	}
	state := request(h, "GET", "/api/workspace", nil, nil)
	var snapshot struct {
		Shipments []struct {
			ID, OrderID       string
			Quantity          int
			QuantityEstimated bool
		}
	}
	if err := json.Unmarshal(state.Body.Bytes(), &snapshot); err != nil {
		t.Fatal(err)
	}
	want := map[string]int{first: 1000, second: 900, third: 700}
	for _, s := range snapshot.Shipments {
		if s.OrderID == order {
			if want[s.ID] != s.Quantity || s.QuantityEstimated {
				t.Fatalf("unexpected shipment %+v", s)
			}
			delete(want, s.ID)
		}
	}
	if len(want) > 0 {
		t.Fatalf("workspace is missing shipments: %v", want)
	}
	deliver(second)
	checkStatus("in_transit")
	deliver(third)
	checkStatus("delivered")
}

func TestLegacyShipmentMigration(t *testing.T) {
	db := emptyTestDB(t)
	if _, err := db.Exec("CREATE TABLE schema_migrations(name text PRIMARY KEY,applied_at timestamptz DEFAULT now())"); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{"migrations/001_init.sql", "migrations/002_views.sql", "migrations/003_catalog.sql", "migrations/004_product_order.sql"} {
		body, err := migrations.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec(string(body)); err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec("INSERT INTO schema_migrations(name) VALUES($1)", file); err != nil {
			t.Fatal(err)
		}
	}
	_, err := db.Exec(`
	INSERT INTO customers(id,company,contact,email,country) VALUES('customer','Store','Buyer','buyer@example.test','Canada');
	INSERT INTO quotes(id,customer_id,product_id,quantity,unit_price,currency,terms) VALUES
	  ('q-a','customer','tote',7,1,'USD',''),('q-b','customer','tote',1,1,'USD','');
	INSERT INTO orders(id,code,customer_id,quote_id,product_id,quantity,total,currency,status) VALUES
	  ('o-a','A','customer','q-a','tote',7,7,'USD','delivered'),('o-b','B','customer','q-b','tote',1,1,'USD','delivered');
	INSERT INTO shipments(id,order_id,tracking_no,carrier,origin,destination,status) VALUES
	  ('c','o-a','C','F','Shanghai','Vancouver','delivered'),('b','o-a','B','F','Shanghai','Vancouver','delivered'),
	  ('a','o-a','A','F','Shanghai','Vancouver','delivered'),('e','o-b','E','F','Shanghai','Vancouver','delivered'),
	  ('d','o-b','D','F','Shanghai','Vancouver','delivered');`)
	if err != nil {
		t.Fatal(err)
	}
	if err = migrate(context.Background(), db, false); err != nil {
		t.Fatal(err)
	}
	var values string
	if err = db.QueryRow("SELECT string_agg(quantity::text,',' ORDER BY id) FROM shipments WHERE quantity_estimated").Scan(&values); err != nil || values != "3,2,2,1,1" {
		t.Fatalf("estimated quantities %s: %v", values, err)
	}
	if err = db.QueryRow("SELECT string_agg(status,',' ORDER BY id) FROM orders").Scan(&values); err != nil || values != "delivered,in_transit" {
		t.Fatalf("migrated statuses %s: %v", values, err)
	}
}
