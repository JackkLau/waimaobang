package main

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

func TestTransportFreeTimeCalendars(t *testing.T) {
	db := testDB(t)
	for _, v := range []struct {
		start                   string
		incl                    bool
		days                    int
		calendar, off, on, want string
	}{
		{"2025-02-28", true, 3, "工作日", "{2025-03-03}", "{2025-03-01}", "2025-03-04"},
		{"2025-02-28", false, 2, "工作日", "{2025-03-03}", "{}", "2025-03-05"},
		{"2025-02-28", false, 2, "自然日", "{2025-03-03}", "{}", "2025-03-02"},
		{"2025-02-28", true, 0, "自然日", "{}", "{}", "2025-02-27"},
		{"2025-02-28", false, 0, "工作日", "{}", "{}", "2025-02-28"},
	} {
		var result string
		if e := db.QueryRow("SELECT td_free_deadline($1,$2,$3,$4,$5,$6)::text", v.start, v.incl, v.days, v.calendar, v.off, v.on).Scan(&result); e != nil || result != v.want {
			t.Fatalf("deadline %+v got %s %v", v, result, e)
		}
	}
	for _, r := range []struct {
		role, path string
		write      bool
	}{
		{"sales", "logistics/free-times", false}, {"operations", "logistics/free-times", true}, {"finance", "logistics/free-times/abc/move", false}, {"operations", "finance/free-times/abc/close", false}, {"finance", "finance/free-times/abc/close", true}, {"admin", "finance/free-times/abc/close", true},
	} {
		if permits(r.role, "POST", "/api/transport/"+r.path) != r.write {
			t.Fatalf("invalid permission %+v", r)
		}
	}
}

func TestTransportFreeTimeLedger(t *testing.T) {
	db := testDB(t)
	mux := http.NewServeMux()
	registerTransport(mux, &app{db: db, demo: true})
	now := time.Now().UTC()
	batch := tdPost(t, mux, "logistics/batches", map[string]any{"reference": "FREE-QA", "carrier": "QA", "origin": "上海", "destination": "洛杉矶", "expected": now.Format("2006-01-02"), "lines": []tdSplit{{OrderID: "o-12", Quantity: 1}}}, 201)
	makeRule := func(kind string) map[string]any {
		v := map[string]any{"batchId": batch, "box": " csxu1234567 ", "category": kind, "provider": " QA ", "owner": "Amy", "zone": "America/Los_Angeles", "anchor": "卸船", "anchorDate": "2025-02-26", "freeDays": 2, "startRule": "含起算日", "endRule": "含结束日", "freeCalendar": "自然日", "chargeCalendar": "自然日", "currency": "USD", "tariff": "1=10, 3=15", "basis": "每箱每日含税价", "evidence": "contract"}
		if kind == "场外用箱" {
			v["anchor"] = "提箱"
			delete(v, "anchorDate")
		}
		return v
	}
	check := func(id, kind, state string, fields map[string]any) {
		t.Helper()
		for _, r := range tdRecords(t, mux, kind) {
			if r.ID == id {
				if r.Status != state {
					t.Fatalf("status %s want %s", r.Status, state)
				}
				for k, want := range fields {
					if fmt.Sprint(r.Detail[k]) != fmt.Sprint(want) {
						t.Fatalf("%s got %v want %v", k, r.Detail[k], want)
					}
				}
				return
			}
		}
		t.Fatalf("record %s missing", id)
	}
	det := tdPost(t, mux, "logistics/free-times", makeRule("场外用箱"), 201)
	storage := tdPost(t, mux, "logistics/free-times", makeRule("码头堆存"), 201)
	tdPost(t, mux, "logistics/free-times", makeRule("场外用箱"), 409)
	tdPost(t, mux, "logistics/free-times", makeRule("合并用箱"), 409)
	v := makeRule("场内用箱")
	v["zone"] = "wrong/unknown"
	tdPost(t, mux, "logistics/free-times", v, 400)
	v = makeRule("场内用箱")
	v["currency"] = "JPY"
	v["tariff"] = "1=1.01"
	tdPost(t, mux, "logistics/free-times", v, 400)
	tdPost(t, mux, "logistics/batches/"+batch+"/cancel", map[string]string{"reason": "仓库改期"}, 409)
	check(det, "logistics", "待提箱起算", map[string]any{"estimated": nil})
	check(storage, "logistics", "已逾期", map[string]any{"last_free": "2025-02-27"})
	move := func(id, kind, when, proof string, code int) {
		t.Helper()
		tdPost(t, mux, "logistics/free-times/"+id+"/move", map[string]string{"movement": kind, "eventAt": when, "evidence": proof}, code)
	}
	close := func(id string, amt int, currency, reason string, code int) {
		t.Helper()
		tdPost(t, mux, "finance/free-times/"+id+"/close", map[string]any{"actual": amt, "currency": currency, "bill": "INV-BOX", "varianceNote": reason}, code)
	}
	move(storage, "还箱", "2025-03-02T04:00:00Z", "EIR2", 400)
	close(storage, 20, "USD", "", 409)
	move(det, "提箱", "2025-03-02T04:00:00Z", "EIR1", 201) // March 1 in Los Angeles
	move(storage, "提箱", "2025-03-02T04:00:00Z", "EIR1", 201)
	move(storage, "提箱", "2025-03-02T05:00:00Z", "conflict", 409)
	check(storage, "finance", "待核账", map[string]any{"charge_days": 2, "estimated": 20})
	check(det, "logistics", "已逾期", map[string]any{"start_day": "2025-03-01", "last_free": "2025-03-02"})
	move(storage, "还箱", "2025-03-01T02:00:00Z", "EIR2", 400)
	move(storage, "还箱", "2025-03-07T04:00:00Z", "EIR2", 201)
	check(det, "logistics", "待核账", map[string]any{"charge_days": 4, "estimated": 50})
	adjust := func(id, day string, code int) {
		tdPost(t, mux, "logistics/free-times/"+id+"/deadline", map[string]string{"deadline": day, "reason": "船司书面补一天", "evidence": "amend-1"}, code)
	}
	adjust(det, "2025-03-03", 201)
	adjust(det, "2025-03-03", 201)
	var changes int
	if e := db.QueryRow("SELECT count(*) FROM td_free_extensions WHERE policy_id=$1", det).Scan(&changes); e != nil || changes != 1 {
		t.Fatal(changes, e)
	}
	check(det, "finance", "待核账", map[string]any{"charge_days": 3, "estimated": 35})
	close(det, 39, "EUR", "汇率", 400)
	close(det, 39, "USD", "", 400)
	close(det, 39, "USD", "共享账单分摊", 201)
	close(det, 39, "USD", "共享账单分摊", 201)
	close(det, 40, "USD", "改额", 409)
	check(det, "finance", "已结案", map[string]any{"variance": 4, "actual_charge": 39})
	adjust(det, "2025-03-05", 409)
	close(storage, 20, "USD", "", 201)
	export := makeRule("码头堆存")
	export["leg"] = "起运港"
	export["anchor"] = "重箱进港"
	delete(export, "anchorDate")
	export["endRule"] = "不含结束日"
	port := tdPost(t, mux, "logistics/free-times", export, 201)
	check(port, "logistics", "待进港起算", map[string]any{"estimated": nil})
	adjust(port, "2025-03-10", 400)
	move(port, "装船", "2025-03-10T17:00:00Z", "on-board", 400)
	move(port, "提箱", "2025-03-01T17:00:00Z", "empty EIR", 201)
	move(port, "还箱", "2025-03-03T17:00:00Z", "gate-in full", 201)
	check(port, "logistics", "已逾期", map[string]any{"start_day": "2025-03-03", "last_free": "2025-03-04"})
	move(port, "装船", "2025-03-08T17:00:00Z", "on-board", 201)
	check(port, "finance", "待核账", map[string]any{"charge_days": 3, "estimated": 35, "stop_event": "装船"})
	adjust(port, "2025-03-01", 400)
	close(port, 35, "USD", "", 201)
	check(storage, "finance", "已结案", map[string]any{"charge_days": 2, "estimated": 20})

	v = makeRule("码头堆存")
	v["box"] = "NEW101"
	v["anchorDate"] = now.Format("2006-01-02")
	due := tdPost(t, mux, "logistics/free-times", v, 201)
	check(due, "logistics", "即将到期", nil)
	// Simultaneous creates for the same physical item can produce just one liable fee.
	zero := makeRule("码头堆存")
	zero["box"] = "ZERO182"
	zero["freeDays"] = 365
	url := "/api/transport/logistics/free-times"
	res := make(chan int, 2)
	for i := 0; i < 2; i++ {
		go func() { res <- request(mux, "POST", url, zero, nil).Code }()
	}
	first, second := <-res, <-res
	if first+second != 610 || first == second {
		t.Fatalf("concurrent container dedup returned %d/%d", first, second)
	}
	var zeroID string
	if e := db.QueryRow("SELECT id FROM td_free_time_state WHERE container_no='ZERO182'").Scan(&zeroID); e != nil {
		t.Fatal(e)
	}
	move(zeroID, "提箱", "2025-03-01T17:00:00Z", "zero EIR", 201)
	check(zeroID, "finance", "待核账", map[string]any{"charge_days": 0, "estimated": 0})
	close(zeroID, 0, "USD", "", 201)
	check(zeroID, "finance", "已结案", map[string]any{"variance": 0, "actual_charge": 0})

}
