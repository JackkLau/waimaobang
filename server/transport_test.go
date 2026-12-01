package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func transportTestMux(t *testing.T) *http.ServeMux {
	t.Helper()
	db := testDB(t)
	mux := http.NewServeMux()
	registerTransport(mux, &app{db: db, demo: true})
	return mux
}
func tdPost(t *testing.T, mux *http.ServeMux, path string, v any, want int) string {
	t.Helper()
	w := request(mux, "POST", "/api/transport/"+path, v, nil)
	if w.Code != want {
		t.Fatalf("POST %s: %d want %d: %s", path, w.Code, want, w.Body.String())
	}
	var meta struct{ ID string }
	_ = json.Unmarshal(w.Body.Bytes(), &meta)
	return meta.ID
}
func tdRecords(t *testing.T, mux *http.ServeMux, section string) []struct {
	ID, Kind, Status string
	Detail           map[string]any
} {
	t.Helper()
	w := request(mux, "GET", "/api/transport/"+section, nil, nil)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var out struct {
		Records []struct {
			ID, Kind, Status string
			Detail           map[string]any
		}
	}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	return out.Records
}
func TestTransportConsolidationAndEvents(t *testing.T) {
	mux := transportTestMux(t)
	now := time.Now().UTC()
	future := now.Add(24 * time.Hour).Format("2006-01-02")
	rate := tdPost(t, mux, "logistics/rates", map[string]any{"carrier": "QA", "origin": "上海", "destination": "汉堡", "scope": "港到港", "mode": "海运", "cargo": "普货", "unit": "票", "amount": 100, "surcharge": 25, "currency": "USD", "fx": 7, "expires": future, "evidence": "报价QA"}, 201)
	batch := func(ref string, q int) map[string]any {
		return map[string]any{"reference": ref, "carrier": "QA", "origin": "上海", "destination": "汉堡", "expected": future, "rateId": rate, "lines": []tdSplit{{OrderID: "o-12", Quantity: q}, {OrderID: "o-10", Quantity: 2}}}
	}
	tdPost(t, mux, "logistics/batches", batch("BAD", 9000), 409)
	if rows := tdRecords(t, mux, "logistics"); containsTransportKind(rows, "batch") {
		t.Fatal("partially created rows leaked")
	}
	id := tdPost(t, mux, "logistics/batches", batch("MASTER-1", 5), 201)
	cancelId := tdPost(t, mux, "logistics/batches", batch("MASTER-CANCEL", 1), 201)
	tdPost(t, mux, "logistics/batches/"+cancelId+"/cancel", map[string]string{"reason": "买方修改订舱日期"}, 201)
	log := func(kind, title string, d map[string]string) map[string]any {
		return map[string]any{"batchId": id, "kind": kind, "title": title, "owner": "QA", "eventAt": now.Add(time.Second).Format(time.RFC3339Nano), "dueAt": now.Add(time.Hour).Format(time.RFC3339), "detail": d}
	}
	task := tdPost(t, mux, "logistics/logs", log("booking", "截重", map[string]string{"voyage": "QA-V1", "bookingNo": "BK1"}), 201)
	tdPost(t, mux, "logistics/logs/"+task+"/action", map[string]string{"action": "reschedule", "dueAt": now.Add(2 * time.Hour).Format(time.RFC3339), "note": "已告知仓库"}, 201)
	tdPost(t, mux, "logistics/logs/"+task+"/action", map[string]string{"action": "complete", "note": "仓库已确认"}, 201)
	packing := map[string]string{"orderId": "o-12", "box": "BOX-5", "pieces": "5", "gross": "5", "net": "4", "volume": "0.8", "evidence": "交仓凭证"}
	tdPost(t, mux, "logistics/logs", log("packing", "实装", packing), 201)
	tdPost(t, mux, "logistics/logs", log("packing", "重复实装", packing), 409)
	tdPost(t, mux, "logistics/batches/"+id+"/cancel", map[string]string{"reason": "已实装"}, 409)
	milestone := map[string]string{"nature": "actual", "mode": "海运", "location": "汉堡", "source": "货代", "node": "签收", "evidence": "回单", "signer": "收货人"}
	tdPost(t, mux, "logistics/logs", log("milestone", "签收", milestone), 201)
	records := tdRecords(t, mux, "logistics")
	for _, r := range records {
		if r.ID == id && len(r.Detail["lines"].([]any)) != 2 {
			t.Fatal("拼运分配缺失")
		}
		if r.ID == task && (r.Status != "已处理" || len(r.Detail["history"].([]any)) != 2) {
			t.Fatal("截止提醒未闭环")
		}
	}
}
func TestTransportReconciliationAtomicity(t *testing.T) {
	mux := transportTestMux(t)
	due := time.Now().Add(-48 * time.Hour).Format("2006-01-02")
	plan := func(inv string) string {
		return tdPost(t, mux, "finance/plans", map[string]any{"orderId": "o-12", "invoice": inv, "title": "订金", "due": due, "trigger": "合同生效", "owner": "QA", "amount": 100}, 201)
	}
	p1, p2 := plan("INV-QA1"), plan("INV-QA2")
	text := "账户,流水号,付款方,入账日,币种,净额,手续费,状态,凭证\r\nUSD账号,BANK-QA,QA,2026-01-01,USD,150,2,买家水单,客户凭据\r\n"
	if id := tdPost(t, mux, "finance/import", map[string]string{"csv": text}, 201); id != "1/1" {
		t.Fatal(id)
	}
	if id := tdPost(t, mux, "finance/import", map[string]string{"csv": text}, 201); id != "0/1" {
		t.Fatal(id)
	}
	tdPost(t, mux, "finance/import", map[string]string{"csv": strings.ReplaceAll(text, "150", "151")}, 409)
	var bank string
	fees := 0
	for _, r := range tdRecords(t, mux, "finance") {
		if r.Kind == "difference" && r.Detail["category"] == "手续费" {
			fees++
		}
		if r.Kind == "receipt" {
			bank = r.ID
		}
		if r.Kind == "plan" && r.Status != "已逾期" {
			t.Fatal("账龄错误")
		}
	}
	if fees != 1 {
		t.Fatalf("duplicate import created or lost fee tasks: %d", fees)
	}
	allocate := func(plan string, amount int) map[string]any {
		return map[string]any{"receiptId": bank, "planId": plan, "amount": amount, "fx": 1, "reviewer": "QA", "basis": "同币种"}
	}
	tdPost(t, mux, "finance/allocations", allocate(p1, 100), 409)
	tdPost(t, mux, "finance/receipts/"+bank+"/confirm", map[string]string{"evidence": "银行流水原件"}, 201)
	results := make(chan *httptest.ResponseRecorder, 2)
	for _, p := range []string{p1, p2} {
		go func(id string) {
			results <- request(mux, "POST", "/api/transport/finance/allocations", allocate(id, 100), nil)
		}(p)
	}
	a, b := <-results, <-results
	if a.Code == 409 {
		a, b = b, a
	}
	if a.Code != 201 || b.Code != 409 {
		t.Fatalf("concurrent allocation: %d %d %s %s", a.Code, b.Code, a.Body.String(), b.Body.String())
	}
	var full, open string
	for _, r := range tdRecords(t, mux, "finance") {
		if r.Kind == "plan" {
			if r.Status == "已核销" {
				full = r.ID
			} else {
				open = r.ID
			}
		}
	}
	tdPost(t, mux, "finance/allocations", allocate(full, 100), 201)
	tdPost(t, mux, "finance/allocations", allocate(open, 50), 201)
	short := tdPost(t, mux, "finance/differences", map[string]string{"planId": open, "receiptId": bank, "category": "短款", "owner": "QA", "note": "待收余额 50"}, 201)
	tdPost(t, mux, "finance/differences/"+short+"/resolve", map[string]string{"result": "已通知客户"}, 201)
}

func containsTransportKind(rows []struct {
	ID, Kind, Status string
	Detail           map[string]any
}, kind string) bool {
	for _, r := range rows {
		if r.Kind == kind {
			return true
		}
	}
	return false
}

func TestTransportPlanReservesDirectPayments(t *testing.T) {
	db := testDB(t)
	a := &app{db: db, demo: true}
	mux := http.NewServeMux()
	registerTransport(mux, a)
	mux.HandleFunc("POST /api/payments", a.workspaceAuth(a.mutation(a.payment)))
	var planned json.Number
	if err := db.QueryRow("SELECT (total-10)::text FROM orders WHERE id='o-12'").Scan(&planned); err != nil {
		t.Fatal(err)
	}
	plan := tdPost(t, mux, "finance/plans", map[string]any{"orderId": "o-12", "invoice": "RESERVE", "title": "尾款", "amount": planned, "due": "2030-01-01", "trigger": "合同", "owner": "财务"}, 201)
	direct := func(n int, ref string) int {
		return request(mux, "POST", "/api/payments", map[string]any{"orderId": "o-12", "reference": ref, "amount": n}, nil).Code
	}
	if direct(11, "A") != 409 || direct(10, "B") != 201 || direct(10, "B") != 201 || direct(1, "C") != 409 {
		t.Fatal("直接收款未按可用敞口限制，或未保留幂等性")
	}
	rc := tdPost(t, mux, "finance/receipts", map[string]any{"account": "USD", "reference": "reserved-tx", "payer": "QA", "valueDate": "2026-01-01", "currency": "USD", "amount": 1, "fee": 0, "status": "credited", "evidence": "Bank receipt"}, 201)
	tdPost(t, mux, "finance/allocations", map[string]any{"receiptId": rc, "planId": plan, "reviewer": "QA", "amount": 1, "fx": 1}, 201)
	if direct(1, "D") != 409 {
		t.Fatal("已核销款项被再次算入未计划敞口")
	}
}

func TestContractScheduleRoundingIdempotencyAndTopUp(t *testing.T) {
	db := testDB(t)
	a := &app{db: db, demo: true}
	mux := http.NewServeMux()
	registerTransport(mux, a)
	if _, e := db.Exec("UPDATE orders SET total=100.05 WHERE id='o-12'"); e != nil {
		t.Fatal(e)
	}
	if _, e := db.Exec("INSERT INTO payments(id,order_id,amount,currency,reference) VALUES('prepaid','o-12',10,'USD','prior')"); e != nil {
		t.Fatal(e)
	}
	body := map[string]any{"orderId": "o-12", "invoice": "CONTRACT-1", "ratio": 30, "firstTitle": "订金", "firstDue": "2026-12-01", "firstTrigger": "签订合同", "finalDue": "2027-01-20", "finalTrigger": "提单签发", "owner": "财务"}
	first := tdPost(t, mux, "finance/schedule", body, 201)
	if repeated := tdPost(t, mux, "finance/schedule", body, 201); first != repeated {
		t.Fatal("计划重试不幂等")
	}
	body["ratio"] = 40
	tdPost(t, mux, "finance/schedule", body, 409)
	var plan, head, tail string
	var count int
	if e := db.QueryRow("SELECT min(id) FILTER(WHERE title='订金'),sum(amount) FILTER(WHERE title='订金')::text,sum(amount) FILTER(WHERE title='尾款')::text,count(*) FROM td_plans WHERE contract_id=$1", first).Scan(&plan, &head, &tail, &count); e != nil || head != "20.02" || tail != "70.03" || count != 2 {
		t.Fatalf("首尾款分摊错误 %s %s %d %v", head, tail, count, e)
	}
	rc := tdPost(t, mux, "finance/receipts", map[string]any{"account": "bank", "reference": "schedule", "payer": "QA", "valueDate": "2026-01-01", "currency": "USD", "amount": 20.02, "fee": 0, "status": "credited", "evidence": "凭证"}, 201)
	alloc := map[string]any{"requestId": "op1", "receiptId": rc, "planId": plan, "reviewer": "财务", "amount": 10, "fx": 1}
	id := tdPost(t, mux, "finance/allocations", alloc, 201)
	if tdPost(t, mux, "finance/allocations", alloc, 201) != id {
		t.Fatal("核销重试不幂等")
	}
	alloc["amount"] = 10.02
	tdPost(t, mux, "finance/allocations", alloc, 409)
	alloc["requestId"] = "op2"
	tdPost(t, mux, "finance/allocations", alloc, 201)
	if _, e := db.Exec("UPDATE orders SET currency='JPY',total=101 WHERE id='o-25'"); e != nil {
		t.Fatal(e)
	}
	body["orderId"] = "o-25"
	body["ratio"] = 30
	id = tdPost(t, mux, "finance/schedule", body, 201)
	if e := db.QueryRow("SELECT sum(amount) FILTER(WHERE title='订金')::text,sum(amount) FILTER(WHERE title='尾款')::text FROM td_plans WHERE contract_id=$1", id).Scan(&head, &tail); e != nil || head != "30.00" || tail != "71.00" {
		t.Fatalf("日元最小单位错误 %s %s %v", head, tail, e)
	}
	body["orderId"] = "o-26"
	body["ratio"] = 100
	body["firstTitle"] = "账期应收"
	delete(body, "finalDue")
	delete(body, "finalTrigger")
	id = tdPost(t, mux, "finance/schedule", body, 201)
	if e := db.QueryRow("SELECT count(*) FROM td_plans WHERE contract_id=$1", id).Scan(&count); e != nil || count != 1 {
		t.Fatalf("100%%账期计划不正确 %d %v", count, e)
	}
}
