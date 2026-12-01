package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"testing"
)

func TestAcquisitionChannelsOwnershipAndRetry(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, demo: true}).routes()
	call := func(cookie *http.Cookie, path string, payload any, status int) map[string]string {
		t.Helper()
		w := request(h, "POST", path, payload, cookie)
		if w.Code != status {
			t.Fatalf("POST %s: got %d, want %d: %s", path, w.Code, status, w.Body.String())
		}
		var out map[string]string
		if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	member := func(login, role string) *http.Cookie {
		t.Helper()
		m := call(nil, "/api/team/member", map[string]string{"action": "create", "login": login, "name": login, "role": role}, 200)
		res := request(h, "POST", "/api/session", map[string]string{"login": login, "password": m["credential"]}, nil)
		if res.Code != 200 {
			t.Fatalf("login: %s", res.Body.String())
		}
		return res.Result().Cookies()[0]
	}
	sales := member("first-seller", "sales")
	other := member("second-seller", "sales")
	finance := member("finance-acq", "finance")
	const path = "/api/sales/acquisition"
	v := map[string]string{"company": "Acquisition Buyer", "email": "Buyer@EXAMPLE.TEST", "contact": "Original Buyer", "country": "Canada",
		"channel": "rfq", "evidence": "Buyer RFQ 70", "basis": "requested quotation", "nextStep": "reply by Friday", "collectedAt": "2026-11-30"}
	call(finance, path, v, 403)
	recordID := call(sales, path, v, 201)["id"]
	if recordID == "" {
		t.Fatal("missing CRM id")
	}
	if got := call(sales, path, v, 201)["id"]; got != recordID {
		t.Fatal("committed retry did not return the original customer")
	}
	v["company"] = "A different company with the same mailbox"
	call(sales, path, v, 409)
	v["company"] = "Acquisition Buyer"
	otherResponse := call(other, path, v, 409)
	if strings.Contains(otherResponse["error"], recordID) || strings.Contains(otherResponse["error"], v["contact"]) {
		t.Fatal("out-of-scope conflict exposed the customer")
	}

	var company, source, preference string
	var contacts, notes, owners int
	if err := db.QueryRow(`SELECT c.company,(SELECT count(*) FROM sales_records WHERE kind='contact' AND customer_id=c.id),
	 (SELECT count(*) FROM customer_notes WHERE customer_id=c.id),(SELECT count(*) FROM customer_owners WHERE customer_id=c.id),
	 r.attrs->>'source',COALESCE(r.attrs->>'channel','') FROM customers c JOIN sales_records r ON r.customer_id=c.id AND r.kind='contact' WHERE c.id=$1`, recordID).
		Scan(&company, &contacts, &notes, &owners, &source, &preference); err != nil || company != v["company"] || contacts != 1 || notes != 1 || owners != 1 || source != "平台采购需求 · Buyer RFQ 70" || preference != "" {
		t.Fatalf("new profile or provenance: %v %s %d %d %d %s %s", err, company, contacts, notes, owners, source, preference)
	}
	v["existingCustomerId"] = recordID
	v["channel"] = "referral"
	v["evidence"] = "Customer introduction thread"
	v["company"] = "Incorrect overwrite"
	manualText := "获客渠道：老客户转介绍\n来源凭据：Customer introduction thread\n采集日期：2026-11-30\n联系依据：requested quotation\n下一步：reply by Friday"
	call(sales, "/api/customers/"+recordID+"/notes", map[string]string{"text": manualText}, 201)
	var formal int
	if err := db.QueryRow(`SELECT count(*) FROM workspace_customers c,json_array_elements(c.notes) n WHERE c.id=$1 AND n->>'acquisitionChannel'='referral'`, recordID).Scan(&formal); err != nil || formal != 0 {
		t.Fatal("ordinary note acquired channel attribution", formal, err)
	}
	call(other, path, v, 403)
	for i := 0; i < 2; i++ {
		call(sales, path, v, 201)
	}
	if err := db.QueryRow(`SELECT company,(SELECT count(*) FROM customer_notes WHERE customer_id=c.id),
	    (SELECT count(*) FROM sales_records WHERE kind='contact' AND customer_id=c.id)
	    FROM customers c WHERE id=$1`, recordID).Scan(&company, &notes, &contacts); err != nil || company != "Acquisition Buyer" || notes != 3 || contacts != 1 {
		t.Fatalf("existing CRM changed or duplicated: %v %s %d %d", err, company, notes, contacts)
	}
	var plain int
	if err := db.QueryRow(`SELECT count(*) FILTER (WHERE n->>'acquisitionChannel'='referral'), count(*) FILTER (WHERE NOT(n::jsonb ? 'acquisitionChannel'))
		  FROM workspace_customers c,json_array_elements(c.notes) n WHERE c.id=$1 AND n->>'text'=$2`, recordID, manualText).Scan(&formal, &plain); err != nil || formal != 1 || plain != 1 {
		t.Fatal("structured referral vs identical ordinary note", formal, plain, err)
	}
	delete(v, "existingCustomerId")
	v["company"] = "Acquisition Buyer"
	v["channel"] = "fair"
	v["evidence"] = "Manual only"
	ordinary := "获客渠道：展会洽谈\n来源凭据：Manual only\n采集日期：2026-11-30\n联系依据：requested quotation\n下一步：reply by Friday"
	call(sales, "/api/customers/"+recordID+"/notes", map[string]string{"text": ordinary}, 201)
	call(sales, path, v, 409)
	call(sales, "/api/sales/records", map[string]any{"kind": "contact", "customerId": recordID, "attrs": map[string]string{"name": "Second buyer", "email": "second@example.test", "source": "meeting"}}, 201)
	delete(v, "existingCustomerId")
	v["email"] = "SECOND@example.test"
	call(sales, path, v, 409)
	if _, err := db.Exec(`UPDATE sales_records SET attrs=attrs||'{"refusedAt":"2026-11-30"}'::jsonb WHERE kind='contact' AND customer_id=$1 AND attrs->>'email'='buyer@example.test'`, recordID); err != nil {
		t.Fatal(err)
	}
	v["email"] = "Buyer@EXAMPLE.test"
	if result := call(sales, path, v, 409); !strings.Contains(result["error"], "拒联") {
		t.Fatal("suppressed email was not blocked")
	}
	v["existingCustomerId"] = recordID
	call(sales, path, v, 409)
	v["channel"] = "not-a-channel"
	call(sales, path, v, 400)
	delete(v, "existingCustomerId")
	v["channel"] = "fair"
	v["email"] = "fair-buyer@example.test"
	var wg sync.WaitGroup
	ids := make(chan string, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r := request(h, "POST", path, v, sales)
			var body struct{ ID string }
			if r.Code != 201 || json.Unmarshal(r.Body.Bytes(), &body) != nil {
				t.Errorf("concurrent retry: %d %s", r.Code, r.Body.String())
				return
			}
			ids <- body.ID
		}()
	}
	wg.Wait()
	close(ids)
	first := ""
	for id := range ids {
		if id == "" || first != "" && first != id {
			t.Fatal("concurrent retry returned a different CRM id")
		}
		first = id
	}
	var count, noteCount int
	if err := db.QueryRow(`SELECT count(*),count(n.id) FROM customers c LEFT JOIN customer_notes n ON n.customer_id=c.id WHERE c.email='fair-buyer@example.test'`).Scan(&count, &noteCount); err != nil || count != 1 || noteCount != 1 {
		t.Fatalf("concurrent duplication %v %d %d", err, count, noteCount)
	}
}
