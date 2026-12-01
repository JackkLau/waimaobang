package main

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestSalesContactChannelsAndRecipients(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, demo: true}).routes()
	call := func(method, path string, payload any, status int) string {
		t.Helper()
		r := request(h, method, path, payload, nil)
		if r.Code != status {
			t.Fatalf("%s %s expected %d, got %d: %s", method, path, status, r.Code, r.Body.String())
		}
		var result struct{ ID string }
		if err := json.Unmarshal(r.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result.ID
	}
	customer := func(email string) string {
		t.Helper()
		return call("POST", "/api/customers", customerFields{"Channels QA", "Old buyer", email, "Canada"}, 201)
	}
	c, other := customer("primary@channels.test"), customer("other@channels.test")
	contact := func(customerID string, fields map[string]string) salesRecord {
		a := map[string]string{"name": "Buyer", "source": "Trade show"}
		for k, v := range fields {
			a[k] = v
		}
		return salesRecord{Kind: "contact", CustomerID: customerID, Attrs: a}
	}
	save := func(r salesRecord, status int) string {
		t.Helper()
		return call("POST", "/api/sales/records", r, status)
	}
	save(contact(c, nil), 400)
	save(contact(c, map[string]string{"phone": "+1 555 100", "email": "broken email"}), 400)
	for _, link := range []string{"http://linkedin.com/in/test", "https://linkedin.com.evil.test/in/test", "https://www.linkedin.com@evil.test/in/test", "https://linkedin.com/", "https://linkedin.com/redir/redirect?url=https://evil.test"} {
		save(contact(c, map[string]string{"linkedin": link}), 400)
	}
	phoneID := save(contact(c, map[string]string{"email": "", "phone": "+1 555 100", "refusedAt": "2026-11-20"}), 201)
	save(contact(c, map[string]string{"whatsapp": "+1 555 101"}), 201)
	save(contact(other, map[string]string{"wechat": "buyer-desk"}), 201)
	save(contact(c, map[string]string{"linkedin": "https://uk.linkedin.com/company/ordinary-products/"}), 201)
	secondary := contact(other, map[string]string{"email": "secondary@crm.test"})
	save(secondary, 201)
	call("POST", "/api/sales/import", map[string]any{"rows": []importLead{
		{Company: "Potential", Contact: "Buyer", Email: "fresh@crm.test", Country: "UK", Source: "Show"},
		{Company: "Wrong new company", Contact: "Buyer", Email: "SECONDARY@crm.test", Country: "UK", Source: "Show"},
	}}, 409)
	var imported int
	if e := db.QueryRow("SELECT count(*) FROM customers WHERE email='fresh@crm.test'").Scan(&imported); e != nil || imported != 0 {
		t.Fatal("partial CSV import", imported, e)
	}
	primary := contact(c, map[string]string{"name": "New buyer", "email": "NEW@CHANNELS.TEST", "primaryEmail": "PRIMARY@CHANNELS.TEST", "phone": "+1 555 99"})
	primaryID := save(primary, 201)
	save(primary, 409)
	checkProfile := func(name, email string) {
		t.Helper()
		var gotName, gotEmail string
		if e := db.QueryRow("SELECT contact,email FROM customers WHERE id=$1", c).Scan(&gotName, &gotEmail); e != nil || gotName != name || gotEmail != email {
			t.Fatalf("profile=%q/%q err=%v", gotName, gotEmail, e)
		}
	}
	checkProfile("New buyer", "new@channels.test")
	var marker bool
	if e := db.QueryRow("SELECT attrs ? 'primaryEmail' FROM sales_records WHERE id=$1", primaryID).Scan(&marker); e != nil || marker {
		t.Fatal(marker, e)
	}
	delete(primary.Attrs, "primaryEmail")
	primary.Revision = 1
	delete(primary.Attrs, "email")
	call("PUT", "/api/sales/records/"+primaryID, primary, 400)
	primary.Attrs["email"] = "other@channels.test"
	call("PUT", "/api/sales/records/"+primaryID, primary, 409)
	checkProfile("New buyer", "new@channels.test")
	primary.Attrs["email"] = "final@channels.test"
	primary.Attrs["name"] = "Buyer at new desk"
	call("PUT", "/api/sales/records/"+primaryID, primary, 200)
	checkProfile("Buyer at new desk", "final@channels.test")
	call("PUT", "/api/sales/records/"+primaryID, primary, 409)
	save(contact(c, map[string]string{"name": "Duplicate", "email": "FINAL@CHANNELS.TEST"}), 409)
	checkProfile("Buyer at new desk", "final@channels.test")

	o := salesRecord{Kind: "outreach", CustomerID: c, Attrs: map[string]string{"email": "final@channels.test", "channel": "Email", "basis": "Buyer inquiry", "sentAt": "2026-11-25", "message": "Requested quotation"}}
	save(o, 201) // Legacy clients omit all new metadata.
	o.Attrs["subject"] = "Requested quotation"
	o.Attrs["templateId"] = "followup-v1"
	o.Attrs["templateLanguage"] = "de"
	save(o, 400)
	o.Attrs["templateLanguage"] = "en"
	o.Attrs["contactId"] = phoneID
	save(o, 409)
	o.Attrs["contactId"] = primaryID
	o.CustomerID = other
	save(o, 400)
	o.CustomerID = c
	o.Attrs["email"] = "unrelated@channels.test"
	save(o, 400)
	o.Attrs["email"] = "FINAL@CHANNELS.TEST"
	outID := save(o, 201)
	var language, subject, contactID string
	if e := db.QueryRow("SELECT attrs->>'templateLanguage',attrs->>'subject',attrs->>'contactId' FROM sales_records WHERE id=$1", outID).Scan(&language, &subject, &contactID); e != nil || language != "en" || subject != o.Attrs["subject"] || contactID != primaryID {
		t.Fatal(language, subject, contactID, e)
	}
	duplicate := contact(other, map[string]string{"name": "Buyer at other account", "email": "final@channels.test", "refusedAt": "2026-11-28"})
	save(duplicate, 201)
	save(o, 409)
	delete(o.Attrs, "contactId")
	save(o, 409)

	export := request(h, "GET", "/api/exports/contacts", nil, nil)
	if export.Code != 200 {
		t.Fatal(export.Code, export.Body.String())
	}
	rows, e := csv.NewReader(strings.NewReader(strings.TrimPrefix(export.Body.String(), "\ufeff"))).ReadAll()
	if e != nil {
		t.Fatal(e)
	}
	var primaryRows, phoneRows int
	for _, line := range rows[1:] {
		if line[1] == "Buyer at new desk" {
			primaryRows++
			if line[2] != "final@channels.test" || line[5] != "2026-11-28" || line[6] != "'"+primary.Attrs["phone"] {
				t.Fatal(line)
			}
		}
		if line[6] == "'+1 555 100" && line[2] == "" {
			phoneRows++
		}
	}
	if primaryRows != 1 || phoneRows != 1 {
		t.Fatalf("duplicate primary %d or missing channel %d", primaryRows, phoneRows)
	}
}

func TestSalesMergeWithChannelOnlyContacts(t *testing.T) {
	db := testDB(t)
	ctx := context.WithValue(context.Background(), actorKey{}, manager)
	a := &app{db: db}
	tx, e := db.BeginTx(ctx, nil)
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	create := func(op operation, data any) string {
		t.Helper()
		raw, _ := json.Marshal(data)
		id, e := op(ctx, tx, "", raw)
		if e != nil {
			t.Fatal(e)
		}
		return id
	}
	keep := create(a.customer, customerFields{"Kept", "Buyer", "keep@merge.test", "UK"})
	alias := create(a.customer, customerFields{"Alias", "Buyer", "alias@merge.test", "UK"})
	contact := func(c string, attrs map[string]string) string {
		t.Helper()
		attrs["name"] = "Buyer"
		attrs["source"] = "Inquiry"
		return create(a.salesSave, salesRecord{Kind: "contact", CustomerID: c, Attrs: attrs})
	}
	phone := contact(alias, map[string]string{"phone": "Desk extension 88"})
	contact(keep, map[string]string{"wechat": "another-account"})
	keptID := contact(keep, map[string]string{"email": "same@merge.test", "phone": "Desk 1"})
	archivedID := contact(alias, map[string]string{"email": "same@merge.test", "phone": "Desk 2", "wechat": "regional-account"})
	outID := create(a.salesSave, salesRecord{Kind: "outreach", CustomerID: alias, Attrs: map[string]string{"contactId": archivedID, "email": "same@merge.test", "channel": "Email", "sentAt": "2026-11-25", "basis": "Buyer inquiry", "message": "quote"}})
	create(a.salesMerge, map[string]string{"canonicalId": keep, "aliasId": alias, "reason": "Matched registration"})
	var phoneRows int
	if e = tx.QueryRow(`SELECT count(*) FROM sales_record_list WHERE "customerId"=$1 AND kind='contact' AND COALESCE(attrs->>'email','')=''`, keep).Scan(&phoneRows); e != nil || phoneRows != 2 {
		t.Fatal(phoneRows, e)
	}
	var movedID, owner, phoneText, wechat string
	if e = tx.QueryRow(`SELECT "customerId",attrs->>'phone' FROM sales_record_list WHERE id=$1`, phone).Scan(&owner, &phoneText); e != nil || owner != keep || phoneText != "Desk extension 88" {
		t.Fatal(owner, phoneText, e)
	}
	if e = tx.QueryRow(`SELECT attrs->>'contactId',"customerId" FROM sales_record_list WHERE id=$1`, outID).Scan(&movedID, &owner); e != nil || movedID != keptID || owner != keep {
		t.Fatal(movedID, owner, e)
	}
	if e = tx.QueryRow(`SELECT attrs->>'phone',attrs->>'wechat' FROM sales_records WHERE id=$1`, keptID).Scan(&phoneText, &wechat); e != nil || phoneText != "Desk 1" || wechat != "regional-account" {
		t.Fatal(phoneText, wechat, e)
	}
}

func TestOutreachWaitsForContactUpdate(t *testing.T) {
	db := testDB(t)
	a := &app{db: db}
	ctx := context.WithValue(context.Background(), actorKey{}, manager)
	h := (&app{db: db, demo: true}).routes()
	add := func(path string, data any) string {
		t.Helper()
		r := request(h, "POST", path, data, nil)
		if r.Code != 201 {
			t.Fatal(r.Code, r.Body.String())
		}
		var id struct{ ID string }
		if e := json.Unmarshal(r.Body.Bytes(), &id); e != nil {
			t.Fatal(e)
		}
		return id.ID
	}
	c := add("/api/customers", customerFields{"Race", "Buyer", "company@race.test", "UK"})
	contact := salesRecord{Kind: "contact", CustomerID: c, Attrs: map[string]string{"name": "Separate buyer", "email": "buyer@race.test", "source": "Trade show"}}
	id := add("/api/sales/records", contact)
	tx, e := db.BeginTx(ctx, nil)
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	contact.Revision = 1
	contact.Attrs["refusedAt"] = "2026-11-27"
	raw, _ := json.Marshal(contact)
	if _, e = a.salesSave(ctx, tx, id, raw); e != nil {
		t.Fatal(e)
	}
	result := make(chan int, 1)
	go func() {
		r := request(h, "POST", "/api/sales/records", salesRecord{Kind: "outreach", CustomerID: c, Attrs: map[string]string{"contactId": id, "email": "buyer@race.test", "channel": "Email", "sentAt": "2026-11-27", "basis": "Previous buyer", "message": "quote"}}, nil)
		result <- r.Code
	}()
	select {
	case status := <-result:
		t.Fatalf("outreach raced uncommitted contact: %d", status)
	case <-time.After(40 * time.Millisecond):
	}
	if e = tx.Commit(); e != nil {
		t.Fatal(e)
	}
	select {
	case status := <-result:
		if status != 409 {
			t.Fatalf("outreach accepted a concurrent refusal: %d", status)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("outreach blocked")
	}
}

func TestHistoricalOutreachFollowupAndCorrections(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, demo: true}).routes()
	call := func(method, path string, data any, status int) string {
		t.Helper()
		res := request(h, method, path, data, nil)
		if res.Code != status {
			t.Fatalf("%s %s: want %d, got %d: %s", method, path, status, res.Code, res.Body.String())
		}
		var payload struct{ ID string }
		if err := json.Unmarshal(res.Body.Bytes(), &payload); err != nil {
			t.Fatal(err)
		}
		return payload.ID
	}
	makeCustomer := func(email string) string {
		t.Helper()
		return call("POST", "/api/customers", customerFields{"Historical follow-up", "Buyer", email, "UK"}, 201)
	}
	customer, other := makeCustomer("company@history.test"), makeCustomer("another@history.test")
	const initial = "customer@history.test"
	contact := salesRecord{Kind: "contact", CustomerID: customer, Attrs: map[string]string{"name": "Buyer", "source": "Inquiry", "email": initial}}
	contactID := call("POST", "/api/sales/records", contact, 201)
	another := salesRecord{Kind: "contact", CustomerID: customer, Attrs: map[string]string{"name": "Other buyer", "source": "Inquiry", "email": "purchasing@history.test"}}
	otherID := call("POST", "/api/sales/records", another, 201)
	record := salesRecord{Kind: "outreach", CustomerID: customer, Attrs: map[string]string{"contactId": contactID, "email": initial, "channel": "Email", "basis": "Purchasing request", "sentAt": "2026-11-25", "message": "Requested quotation"}}
	id := call("POST", "/api/sales/records", record, 201)
	path := "/api/sales/records/" + id
	record.Revision = 1
	record.Attrs["message"] = "Corrected quotation transcription"
	call("PUT", path, record, 200) // Active recipients retain the ordinary correction workflow.
	record.Revision = 2
	contact.Revision = 1
	contact.Attrs["refusedAt"] = "2026-11-28"
	call("PUT", "/api/sales/records/"+contactID, contact, 200)
	record.Attrs["reply"] = "Please stop sending these messages"
	record.Attrs["nextDate"] = "2026-12-03"
	record.Attrs["owner"] = "Account owner"
	record.Attrs["subject"] = "" // Old records may omit currently empty optional fields.
	call("PUT", path, record, 200)
	call("PUT", path, record, 409) // The saved revision still participates in optimistic concurrency.
	record.Revision = 3
	call("POST", "/api/sales/records", record, 409)
	record.Attrs["message"] = "Altered after refusal"
	call("PUT", path, record, 409)
	record.Attrs["message"] = "Corrected quotation transcription"
	record.Attrs["templateLanguage"] = "en"
	call("PUT", path, record, 409)
	delete(record.Attrs, "templateLanguage")
	record.Attrs["contactId"] = otherID
	record.Attrs["email"] = another.Attrs["email"]
	call("PUT", path, record, 409) // The new recipient is contactable, the original recipient declined.
	record.Attrs["contactId"] = contactID
	record.Attrs["email"] = initial
	record.CustomerID = other
	call("PUT", path, record, 409)
	record.CustomerID = customer
	contact.Revision = 2
	delete(contact.Attrs, "refusedAt")
	contact.Attrs["email"] = "updated@history.test"
	call("PUT", "/api/sales/records/"+contactID, contact, 200)
	record.Attrs["owner"] = "New owner"
	call("PUT", path, record, 200)
	record.Revision = 4
	record.Attrs["sentAt"] = "2026-11-26"
	call("PUT", path, record, 400) // Original contact no longer owns the historical address.
	record.Attrs["sentAt"] = "2026-11-25"
	record.Attrs["email"] = contact.Attrs["email"]
	call("PUT", path, record, 400)
	record.Attrs["email"] = initial
	delete(record.Attrs, "contactId")
	call("PUT", path, record, 400)
	var owner, reply, email, date, message string
	if err := db.QueryRow(`SELECT attrs->>'owner',attrs->>'reply',attrs->>'email',attrs->>'sentAt',attrs->>'message' FROM sales_records WHERE id=$1`, id).Scan(&owner, &reply, &email, &date, &message); err != nil || owner != "New owner" || reply != "Please stop sending these messages" || email != initial || date != "2026-11-25" || message != "Corrected quotation transcription" {
		t.Fatalf("history changed: %q %q %q %q %q; %v", owner, reply, email, date, message, err)
	}
}
