package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"sort"
	"strings"
	"testing"
	"time"
)

func request(h http.Handler, method, path string, body any, cookie *http.Cookie) *httptest.ResponseRecorder {
	data, _ := json.Marshal(body)
	r := httptest.NewRequest(method, "http://localhost"+path, bytes.NewReader(data))
	r.Header.Set("Content-Type", "application/json")
	if cookie != nil {
		r.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestProtectedWorkspaceAndInputBoundaries(t *testing.T) {
	h := (&app{password: "test-password"}).routes()
	for _, tc := range []struct {
		method, path string
		body         any
		want         int
	}{
		{"GET", "/api/workspace", nil, 401},
		{"POST", "/api/payments", map[string]any{"orderId": "test", "amount": 1, "reference": "ref"}, 401},
		{"POST", "/api/products", map[string]any{}, 401},
		{"PUT", "/api/products/tote", map[string]any{}, 401},
		{"POST", "/api/session", map[string]string{"password": "incorrect"}, 401},
		{"POST", "/api/session", map[string]string{"unexpected": "data"}, 400},
	} {
		w := request(h, tc.method, tc.path, tc.body, nil)
		if w.Code != tc.want {
			t.Fatalf("%s %s returned %d: %s", tc.method, tc.path, w.Code, w.Body.String())
		}
	}
	r := httptest.NewRequest("POST", "http://app.example/api/session", strings.NewReader("{}"))
	r.Header.Set("Origin", "https://unrelated.example")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("cross-origin write was accepted")
	}
	for _, invalidAmount := range []string{"0", "0.00", "-1", "0.001", "1e5", "9999999999999"} {
		if positiveMoney(json.Number(invalidAmount)) {
			t.Errorf("accepted invalid money %s", invalidAmount)
		}
	}
	for _, amount := range []string{"0.01", "100", "1234.56"} {
		if !positiveMoney(json.Number(amount)) {
			t.Errorf("rejected money %s", amount)
		}
	}
}

func TestProductImages(t *testing.T) {
	for _, src := range []string{"http://catalog.example/photo.jpg", "https://127.0.0.1/box", "https://10.0.0.9/a", "https://localhost/a", "https://files.local/a", "/products/../secret.png", "//cdn.example/a", "javascript:alert(1)", "https://account@cdn.example/a"} {
		if _, ok := productImage(src); ok {
			t.Errorf("accepted invalid image %q", src)
		}
	}
	for _, src := range []string{"", "/products/box-A.png", "https://cdn.example.com/images/box?width=200"} {
		if _, ok := productImage(src); !ok {
			t.Errorf("rejected valid image %q", src)
		}
	}
}

func emptyTestDB(t *testing.T) *sql.DB {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to run PostgreSQL integration tests")
	}
	uri, err := url.Parse(dsn)
	if err != nil {
		t.Fatal(err)
	}
	admin, err := sql.Open("postgres", dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Close() })
	schema := "test_wmb_" + newID()
	if _, err = admin.Exec("CREATE SCHEMA " + schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := admin.Exec("DROP SCHEMA " + schema + " CASCADE"); err != nil {
			t.Error(err)
		}
	})
	options := uri.Query()
	options.Set("search_path", schema)
	uri.RawQuery = options.Encode()
	db, err := sql.Open("postgres", uri.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	return db
}

func testDB(t *testing.T) *sql.DB {
	t.Helper()
	db := emptyTestDB(t)
	if err := migrate(context.Background(), db, true); err != nil {
		t.Fatal(err)
	}
	return db
}

func TestPostgresWorkspaceLifecycle(t *testing.T) {
	db := testDB(t)
	var recentInquiries, previousInquiries, recentOrders, previousOrders, recentInquiryDays int
	if err := db.QueryRow(`SELECT
	  (SELECT count(*) FROM inquiries WHERE created_at >= now()-interval '30 days'),
	  (SELECT count(*) FROM inquiries WHERE created_at >= now()-interval '60 days' AND created_at < now()-interval '30 days'),
	  (SELECT count(*) FROM orders WHERE created_at >= now()-interval '30 days'),
	  (SELECT count(*) FROM orders WHERE created_at >= now()-interval '60 days' AND created_at < now()-interval '30 days'),
	  (SELECT count(DISTINCT created_at::date) FROM inquiries WHERE created_at >= now()-interval '30 days')`).Scan(&recentInquiries, &previousInquiries, &recentOrders, &previousOrders, &recentInquiryDays); err != nil {
		t.Fatal(err)
	}
	if recentInquiries < 30 || previousInquiries < 15 || recentOrders < 10 || previousOrders < 5 || recentInquiryDays < 15 {
		t.Fatal("insufficient recent activity to populate the dashboard")
	}
	t.Logf("Demo 30-day windows: %d / %d inquiries, %d / %d orders; recent inquiries span %d distinct dates", recentInquiries, previousInquiries, recentOrders, previousOrders, recentInquiryDays)
	// A second launch must preserve every existing record and avoid duplicated fixtures.
	if err := migrate(context.Background(), db, true); err != nil {
		t.Fatal(err)
	}
	h := (&app{db: db, password: "integration-password", secure: true}).routes()
	login := request(h, "POST", "/api/session", map[string]string{"password": "integration-password"}, nil)
	cookies := login.Result().Cookies()
	if login.Code != 200 || len(cookies) != 1 || !cookies[0].HttpOnly || !cookies[0].Secure {
		t.Fatalf("invalid login response: %d %s", login.Code, login.Body.String())
	}
	token := cookies[0]
	call := func(method, path string, body any, want int) map[string]any {
		t.Helper()
		w := request(h, method, path, body, token)
		if w.Code != want {
			t.Fatalf("%s %s: expected %d got %d: %s", method, path, want, w.Code, w.Body.String())
		}
		var result map[string]any
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result
	}
	list := call("GET", "/api/catalog", nil, 200)["products"].([]any)
	if len(list) != 6 {
		t.Fatalf("unexpected catalog size %d", len(list))
	}
	form := map[string]any{"company": "Test Home", "email": "buyer@example.test", "contact": "Buyer", "country": "Canada", "productId": "tote", "quantity": 300, "message": "Please quote"}
	id := call("POST", "/api/inquiries", form, 201)["id"].(string)
	state := call("GET", "/api/workspace", nil, 200)
	latest := state["inquiries"].([]any)[0].(map[string]any)
	if latest["id"] != id || latest["status"] != "new" {
		t.Fatalf("new inquiry missing %v", latest)
	}
	customer := latest["customerId"].(string)
	call("POST", "/api/customers/"+customer+"/notes", map[string]string{"text": "Confirmed dimensions"}, 201)
	form["productId"] = "missing-product"
	call("POST", "/api/inquiries", form, 400)
	quoteForm := map[string]any{"customerId": customer, "inquiryId": id, "productId": "tote", "quantity": 300, "unitPrice": 3.25, "currency": "USD", "terms": "FOB Shanghai"}
	quote := call("POST", "/api/quotes", quoteForm, 201)["id"].(string)
	call("POST", "/api/quotes/"+quote+"/order", map[string]any{}, 400)
	order := call("POST", "/api/quotes/"+quote+"/order", map[string]any{"acceptedBy": "Buyer", "evidence": "Purchase Order 240", "paymentTerms": "30/70", "delivery": "30 days"}, 201)["id"]
	var evidence string
	if err := db.QueryRow("SELECT snapshot->'confirmation'->'attrs'->>'evidence' FROM sales_order_archive WHERE order_id=$1", order).Scan(&evidence); err != nil || evidence != "Purchase Order 240" {
		t.Fatalf("order confirmation not archived: %s %v", evidence, err)
	}
	if repeat := call("POST", "/api/quotes/"+quote+"/order", map[string]any{}, 201)["id"]; repeat != order {
		t.Fatal("repeated conversion duplicated an order")
	}
	ship := call("POST", "/api/shipments", map[string]any{"orderId": order, "carrier": "Test Freight", "trackingNo": "TEST-001", "origin": "Shanghai", "destination": "Vancouver"}, 201)["id"].(string)
	when := time.Now().UTC().Format(time.RFC3339Nano)
	event := map[string]string{"status": "in_transit", "location": "Shanghai", "occurredAt": when}
	eventID := call("POST", "/api/shipments/"+ship+"/events", event, 201)["id"]
	if call("POST", "/api/shipments/"+ship+"/events", event, 201)["id"] != eventID {
		t.Fatal("event replay must preserve ID")
	}
	payment := map[string]any{"orderId": order, "amount": 75.00, "reference": "WIRE-001"}
	paymentID := call("POST", "/api/payments", payment, 201)["id"]
	if call("POST", "/api/payments", payment, 201)["id"] != paymentID {
		t.Fatal("payment replay must preserve ID")
	}
	// Simultaneous writes competing for the same balance may post exactly one payment.
	result := make(chan int, 2)
	for i := 0; i < 2; i++ {
		go func(ref int) {
			w := request(h, "POST", "/api/payments", map[string]any{"orderId": order, "amount": 900, "reference": fmt.Sprintf("WIRE-RACE-%d", ref)}, token)
			result <- w.Code
		}(i)
	}
	statuses := []int{<-result, <-result}
	sort.Ints(statuses)
	if statuses[0] != 201 || statuses[1] != 409 {
		t.Fatalf("competing payment results %v", statuses)
	}
	state = call("GET", "/api/workspace", nil, 200)
	created := state["orders"].([]any)[0].(map[string]any)
	if created["id"] != order || created["status"] != "in_transit" || created["total"] != float64(975) {
		t.Fatalf("unexpected order %v", created)
	}
	latest = state["inquiries"].([]any)[0].(map[string]any)
	if latest["status"] != "converted" {
		t.Fatalf("inquiry status %v", latest["status"])
	}
	product := map[string]any{"sku": "NEW-05", "name": "New test jar", "nameZh": "新储物罐", "category": "Kitchen & Dining", "description": "Updated range", "image": "", "moq": 200, "unit": "piece", "price": 0, "currency": "USD"}
	newProduct := call("POST", "/api/products", product, 201)["id"]
	call("POST", "/api/products", product, 409)
	product["price"] = 12.49
	product["sku"] = "TOTE-RENAMED"
	if edited := call("PUT", "/api/products/tote", product, 200)["id"]; edited != "tote" {
		t.Fatal("product identity changed")
	}
	currentCatalog := call("GET", "/api/catalog", nil, 200)["products"].([]any)
	seenNew, seenUpdate := false, false
	for _, item := range currentCatalog {
		p := item.(map[string]any)
		if p["id"] == newProduct {
			seenNew = p["image"] == "/products/placeholder.svg" && p["price"] == float64(0)
		}
		if p["id"] == "tote" {
			seenUpdate = p["sku"] == "TOTE-RENAMED" && p["price"] == 12.49
		}
	}
	if !seenNew || !seenUpdate {
		t.Fatalf("catalog did not reflect edits: %v", currentCatalog)
	}
	afterEdit := call("GET", "/api/workspace", nil, 200)
	if afterEdit["orders"].([]any)[0].(map[string]any)["total"] != float64(975) || afterEdit["quotes"].([]any)[0].(map[string]any)["unitPrice"] != 3.25 {
		t.Fatal("catalog change affected historical order or quote")
	}
	call("DELETE", "/api/session", nil, 200)
	call("GET", "/api/workspace", nil, 401)
}
