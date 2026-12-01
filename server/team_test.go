package main

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
)

func TestTeamOwnershipLibraryAndAudit(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, password: "primary-test-secret"}).routes()
	login := func(user, key string) *http.Cookie {
		t.Helper()
		r := request(h, "POST", "/api/session", map[string]string{"login": user, "password": key}, nil)
		if r.Code != 200 {
			t.Fatalf("login %s %d %s", user, r.Code, r.Body.String())
		}
		return r.Result().Cookies()[0]
	}
	admin := login("admin", "primary-test-secret")
	call := func(cookie *http.Cookie, method, path string, payload any, status int) map[string]any {
		t.Helper()
		r := request(h, method, path, payload, cookie)
		if r.Code != status {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, r.Code, status, r.Body.String())
		}
		var v map[string]any
		if err := json.Unmarshal(r.Body.Bytes(), &v); err != nil {
			t.Fatal(err)
		}
		return v
	}
	export := request(h, "GET", "/api/exports/contacts", nil, admin)
	if export.Code != 200 || !bytes.Contains(export.Body.Bytes(), []byte("Company")) || export.Header().Get("Content-Disposition") == "" {
		t.Fatal("admin contact export failed")
	}
	member := call(admin, "POST", "/api/team/member", map[string]string{"action": "create", "login": "amy", "name": "Amy", "role": "sales"}, 200)
	amy := login("amy", member["credential"].(string))
	all := call(admin, "GET", "/api/workspace", nil, 200)
	orders := all["orders"].([]any)
	order := orders[0].(map[string]any)
	cid := order["customerId"].(string)
	c := call(amy, "GET", "/api/workspace", nil, 200)
	if len(c["customers"].([]any)) != 0 {
		t.Fatal("unassigned customers leaked")
	}
	call(amy, "POST", "/api/customers/"+cid+"/notes", map[string]string{"text": "test"}, 403)
	call(admin, "POST", "/api/team/assign", map[string]any{"customerId": cid, "memberId": member["id"]}, 201)
	c = call(amy, "GET", "/api/workspace", nil, 200)
	if len(c["customers"].([]any)) != 1 || len(c["payments"].([]any)) > 0 || len(c["activities"].([]any)) > 0 {
		t.Fatal("incorrect customer or financial scope")
	}
	call(amy, "POST", "/api/customers/"+cid+"/notes", map[string]string{"text": "buyer approved carton size"}, 201)
	call(amy, "GET", "/api/exports/contacts", nil, 403)
	call(amy, "GET", "/api/exports/costs", nil, 403)
	call(amy, "GET", "/api/team", nil, 403)
	call(amy, "GET", "/api/transport/finance", nil, 403)
	lib := call(amy, "GET", "/api/library", nil, 200)
	initialArticleCount := len(lib["articles"].([]any))
	if len(lib["sources"].([]any)) != 35 || initialArticleCount < 11 {
		t.Fatal("missing planning sources or stages")
	}
	art := map[string]any{"title": "Verify cartons", "stage": "packing", "role": "sales", "market": "CA", "sku": "bag", "body": "Check carton weight", "template": "Cartons / 箱数", "checklist": "Check dimensions\nVerify gross weight"}
	art["sourceCheckedOn"] = "2026-02-30"
	call(admin, "POST", "/api/library/article", art, 400)
	art["sourceCheckedOn"] = "2026-02-28"
	saved := call(admin, "POST", "/api/library/article", art, 201)
	aid := saved["id"].(string)
	favoriteURL := "/api/library/favorites/" + aid
	favorite := map[string]bool{"favorite": true}
	call(amy, "PUT", favoriteURL, favorite, 404)
	call(admin, "PUT", favoriteURL, favorite, 200)
	call(admin, "PUT", favoriteURL, favorite, 200)
	checkFav := func(cookie *http.Cookie, want bool) {
		t.Helper()
		items := call(cookie, "GET", "/api/library", nil, 200)["favorites"].([]any)
		if want && (len(items) != 1 || items[0] != aid) || !want && len(items) != 0 {
			t.Fatalf("unexpected favorites %v (want article %t)", items, want)
		}
	}
	checkFav(amy, false)
	checkFav(admin, true)
	searchArticles := func(cookie *http.Cookie, query string, want int) {
		t.Helper()
		// Scope the terms to this article so new guides sharing packing vocabulary can coexist.
		w := request(h, "GET", "/api/search?scope=articles&q="+url.QueryEscape(aid+" "+query), nil, cookie)
		var results []struct{ Page, ID string }
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &results) != nil || len(results) != want {
			t.Fatalf("search %s returned %d %s", query, w.Code, w.Body.String())
		}
		for _, x := range results {
			if x.Page != "library" || x.ID != aid {
				t.Fatalf("unexpected search hit %+v", x)
			}
		}
	}
	searchArticles(amy, "Verify cartons", 0)
	searchArticles(admin, "dimensions gross", 1)
	lib = call(amy, "GET", "/api/library", nil, 200)
	if len(lib["articles"].([]any)) != initialArticleCount {
		t.Fatal("unpublished article leaked")
	}
	call(amy, "POST", "/api/library/publish", map[string]any{"id": aid, "revision": 1}, 403)
	call(admin, "POST", "/api/library/publish", map[string]any{"id": aid, "revision": 1}, 201)
	art["id"] = aid
	art["revision"] = 1
	art["body"] = "PrivateRevisionKeyword"
	call(admin, "POST", "/api/library/article", art, 201)
	call(admin, "POST", "/api/library/article", art, 409)
	searchArticles(amy, "PrivateRevisionKeyword", 0)
	searchArticles(admin, "PrivateRevisionKeyword", 1)
	searchArticles(amy, "Check carton weight", 1)
	call(amy, "PUT", favoriteURL, map[string]any{}, 400)
	call(amy, "PUT", favoriteURL, favorite, 200)
	call(admin, "PUT", favoriteURL, map[string]bool{"favorite": false}, 200)
	checkFav(admin, false)
	checkFav(amy, true)
	tasks := map[string]any{"id": aid, "revision": 1, "orderId": order["id"], "owner": "Amy", "due": "2020-01-01"}
	call(amy, "POST", "/api/library/checklist", tasks, 201)
	call(amy, "POST", "/api/library/checklist", tasks, 201)
	lib = call(amy, "GET", "/api/library", nil, 200)
	if len(lib["tasks"].([]any)) != 2 || len(lib["articles"].([]any)) != initialArticleCount+1 {
		t.Fatal("retried checklist duplicated or draft replaced published version")
	}
	task := lib["tasks"].([]any)[0].(map[string]any)
	call(amy, "POST", "/api/library/task", map[string]any{"id": task["id"], "done": true}, 201)
	remaining := lib["tasks"].([]any)[1].(map[string]any)
	checkTaskReminders := func(cookie *http.Cookie, wantID any) {
		t.Helper()
		reminders := request(h, "GET", "/api/attention", nil, cookie)
		var rows []struct{ Page, ID, Kind string }
		if reminders.Code != 200 || json.Unmarshal(reminders.Body.Bytes(), &rows) != nil {
			t.Fatalf("reminders %d %s", reminders.Code, reminders.Body.String())
		}
		var seen any
		for _, row := range rows {
			if row.Kind == "逾期任务" {
				if row.Page != "library" || seen != nil || row.ID != wantID {
					t.Fatalf("unexpected task link: %+v (want %v)", row, wantID)
				}
				seen = row.ID
			}
		}
		if seen != wantID {
			t.Fatalf("task link %v, want %v", seen, wantID)
		}
	}
	checkTaskReminders(amy, remaining["id"])
	var buf bytes.Buffer
	mp := multipart.NewWriter(&buf)
	f, _ := mp.CreateFormFile("file", "proof.txt")
	f.Write([]byte("approved"))
	mp.Close()
	r := httptest.NewRequest("POST", "http://localhost/api/files", &buf)
	r.Header.Set("Content-Type", mp.FormDataContentType())
	r.AddCookie(amy)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 201 {
		t.Fatalf("upload %d %s", w.Code, w.Body.String())
	}
	var uploaded struct{ URL string }
	json.Unmarshal(w.Body.Bytes(), &uploaded)
	proof := request(h, "GET", uploaded.URL, nil, amy)
	if proof.Code != 200 || proof.Body.String() != "approved" || proof.Header().Get("Content-Disposition") == "" {
		t.Fatal("file access or content incorrect")
	}
	second := call(admin, "POST", "/api/team/member", map[string]string{"action": "create", "login": "other", "name": "Other", "role": "sales"}, 200)
	other := login("other", second["credential"].(string))
	call(other, "GET", uploaded.URL, nil, 404)
	checkTaskReminders(other, nil)
	call(amy, "POST", "/api/library/task", map[string]any{"id": remaining["id"], "done": true}, 201)
	checkTaskReminders(amy, nil)
	call(admin, "POST", "/api/team/member", map[string]any{"action": "disable", "id": member["id"]}, 200)
	call(amy, "GET", "/api/workspace", nil, 401)
	audit := call(admin, "GET", "/api/team", nil, 200)["audits"].([]any)
	if len(audit) < 10 {
		t.Fatal("missing audit entries")
	}
	db2 := testDB(t)
	otherTenant := (&app{db: db2, password: "secondary-test-secret"}).routes()
	if request(otherTenant, "GET", "/api/workspace", nil, admin).Code != 401 {
		t.Fatal("session accepted by another enterprise deployment")
	}
}
