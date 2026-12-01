package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/lib/pq"
)

var tdContainerPattern = regexp.MustCompile("^[A-Z0-9][A-Z0-9-]{2,29}$")
var tdRatePattern = regexp.MustCompile("^(0|[1-9][0-9]{0,11})(\\.[0-9]{1,4})?$")

type tdFreeInput struct {
	BatchID, Box, Leg, Category, Provider, Owner, Zone, Anchor, AnchorDate string
	FreeDays                                                               *int
	StartRule, EndRule, FreeCalendar, ChargeCalendar                       string
	Holidays, ExtraDays, Currency, Tariff, Basis, Evidence                 string
}
type tdTier struct {
	From int
	Rate string
}

func tdDates(s string) ([]string, error) {
	out := []string{}
	for _, v := range strings.FieldsFunc(s, func(r rune) bool { return strings.ContainsRune(",，;； \t\n", r) }) {
		if !tdDate(v) || len(out) >= 100 {
			return nil, invalid("日历例外请填写至多 100 个有效日期")
		}
		out = append(out, v)
	}
	sort.Strings(out)
	for i := 1; i < len(out); i++ {
		if out[i] == out[i-1] {
			return nil, invalid("日历例外日期重复")
		}
	}
	return out, nil
}
func tdCurrencyAmount(s string, digits int) bool {
	_, frac, _ := strings.Cut(s, ".")
	return tdRatePattern.MatchString(s) && len(strings.TrimRight(frac, "0")) <= digits
}
func tdParseTariff(s string, digits int) ([]tdTier, error) {
	rows := strings.FieldsFunc(s, func(r rune) bool { return strings.ContainsRune(",，;；\n", r) })
	result := []tdTier{}
	for _, row := range rows {
		from, price, ok := strings.Cut(strings.TrimSpace(row), "=")
		n, e := strconv.Atoi(strings.TrimSpace(from))
		price = strings.TrimSpace(price)
		if !ok || e != nil || n < 1 || n > 10000 || !tdCurrencyAmount(price, digits) || len(result) >= 30 ||
			(len(result) == 0 && n != 1) || (len(result) > 0 && n <= result[len(result)-1].From) {
			return nil, invalid("费率应从第 1 个收费日开始，按起始天数递增，如 1=40, 6=65；金额精度须符合币种")
		}
		result = append(result, tdTier{n, price})
	}
	if len(result) == 0 {
		return nil, invalid("请填写每箱每天的合同费率")
	}
	return result, nil
}
func (a *app) tdFreeCreate(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdFreeInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	v.Box = strings.ToUpper(strings.TrimSpace(v.Box))
	v.Currency = strings.ToUpper(strings.TrimSpace(v.Currency))
	digits, valid := currencyDigits(v.Currency)
	if v.Leg == "" {
		v.Leg = "目的港"
	}
	dynamic := tdMember(v.Anchor, "提箱", "重箱进港")
	eligibleAnchor := v.Anchor == "约定事件" || (v.Leg == "目的港" && (tdMember(v.Anchor, "卸船", "可提货") || (v.Anchor == "提箱" && tdMember(v.Category, "场外用箱", "合并用箱")))) ||
		(v.Leg == "起运港" && (v.Anchor == "提箱" && tdMember(v.Category, "场外用箱", "合并用箱") || v.Anchor == "重箱进港" && tdMember(v.Category, "场内用箱", "码头堆存")))
	if !tdRequired(&v.BatchID, &v.Provider, &v.Owner, &v.Basis, &v.Evidence) || !tdContainerPattern.MatchString(v.Box) || !valid ||
		!tdMember(v.Category, "场内用箱", "场外用箱", "合并用箱", "码头堆存") || !tdMember(v.Leg, "起运港", "目的港") || !eligibleAnchor ||
		!tdMember(v.StartRule, "含起算日", "次日起算") || !tdMember(v.EndRule, "含结束日", "不含结束日") ||
		!tdMember(v.FreeCalendar, "自然日", "工作日") || !tdMember(v.ChargeCalendar, "自然日", "工作日") ||
		v.FreeDays == nil || *v.FreeDays < 0 || *v.FreeDays > 365 || (!dynamic && !tdDate(v.AnchorDate)) {
		return "", invalid("请核对箱号、费用种类、计时起点、免费天数、币种与合同凭证")
	}
	if dynamic {
		v.AnchorDate = ""
	}
	var known bool
	if e := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT FROM pg_timezone_names WHERE name=$1)", v.Zone).Scan(&known); e != nil {
		return "", e
	}
	if !known {
		return "", invalid("请填写有效港口时区，如 Asia/Shanghai")
	}
	tiers, e := tdParseTariff(v.Tariff, digits)
	if e != nil {
		return "", e
	}
	off, e := tdDates(v.Holidays)
	if e != nil {
		return "", e
	}
	on, e := tdDates(v.ExtraDays)
	if e != nil {
		return "", e
	}
	for _, day := range off {
		i := sort.SearchStrings(on, day)
		if i < len(on) && on[i] == day {
			return "", invalid("同一天不能同时停工和补班")
		}
	}
	var cancelled bool
	if e = tx.QueryRowContext(ctx, "SELECT cancelled FROM td_batches WHERE id=$1 FOR UPDATE", v.BatchID).Scan(&cancelled); e != nil {
		return "", e
	}
	if cancelled {
		return "", conflict("批次已取消")
	}
	var container string
	if e = tx.QueryRowContext(ctx, `INSERT INTO td_containers(id,batch_id,container_no,leg) VALUES($1,$2,$3,$4) ON CONFLICT(batch_id,container_no,leg) DO UPDATE SET container_no=EXCLUDED.container_no RETURNING id`, newID(), v.BatchID, v.Box, v.Leg).Scan(&container); e != nil {
		return "", e
	}
	var overlap bool
	if e = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT FROM td_free_times WHERE container_id=$1 AND lower(provider)=lower($2) AND (category=$3 OR ($3='合并用箱' AND category IN ('场内用箱','场外用箱')) OR (category='合并用箱' AND $3 IN ('场内用箱','场外用箱'))))`, container, v.Provider, v.Category).Scan(&overlap); e != nil {
		return "", e
	}
	if overlap {
		return "", conflict("本批次该箱已有同一收费方的相同或重叠用箱规则")
	}
	var inconsistent bool
	if e = tx.QueryRowContext(ctx, "SELECT coalesce($2::date>(CASE WHEN leg='起运港' THEN CASE WHEN $4='场外用箱' THEN returned ELSE loaded END WHEN $4 IN ('场内用箱','码头堆存') THEN picked_up ELSE returned END AT TIME ZONE $3)::date,false) FROM td_containers WHERE id=$1", container, tdOptionalDate(v.AnchorDate), v.Zone, v.Category).Scan(&inconsistent); e != nil {
		return "", e
	}
	if inconsistent {
		return "", invalid("计时起点晚于该项费用结束节点")
	}
	id := newID()
	_, e = tx.ExecContext(ctx, `INSERT INTO td_free_times(id,container_id,category,provider,owner,zone,anchor,anchor_date,free_days,start_included,end_included,free_calendar,charge_calendar,holidays,extra_days,currency,basis,terms_evidence) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`, id, container, v.Category, v.Provider, v.Owner, v.Zone, v.Anchor, tdOptionalDate(v.AnchorDate), *v.FreeDays, v.StartRule == "含起算日", v.EndRule == "含结束日", v.FreeCalendar, v.ChargeCalendar, pq.Array(off), pq.Array(on), v.Currency, v.Basis, v.Evidence)
	if e != nil {
		return "", e
	}
	for _, r := range tiers {
		if _, e = tx.ExecContext(ctx, "INSERT INTO td_free_rates(policy_id,from_day,rate) VALUES($1,$2,$3)", id, r.From, r.Rate); e != nil {
			return "", e
		}
	}
	return id, nil
}
func tdOptionalDate(s string) any {
	if s == "" {
		return nil
	}
	return s
}

func tdFreeLock(ctx context.Context, tx *sql.Tx, id string) (string, error) {
	var container string
	e := tx.QueryRowContext(ctx, "SELECT c.id FROM td_containers c JOIN td_free_times f ON f.container_id=c.id WHERE f.id=$1 FOR UPDATE OF c", id).Scan(&container)
	return container, e
}
func (a *app) tdFreeMove(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Movement, EventAt, Evidence string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	when, e := time.Parse(time.RFC3339, v.EventAt)
	if e != nil || when.After(time.Now().Add(time.Minute)) || !tdMember(v.Movement, "提箱", "还箱", "装船") || !tdRequired(&v.Evidence) {
		return "", invalid("请填写已发生的提还箱时间与交接凭证")
	}
	container, e := tdFreeLock(ctx, tx, id)
	if e != nil {
		return "", e
	}
	var pick, ret, load sql.NullTime
	var pe, re, le, leg string
	if e = tx.QueryRowContext(ctx, "SELECT picked_up,returned,loaded,pickup_evidence,return_evidence,load_evidence,leg FROM td_containers WHERE id=$1", container).Scan(&pick, &ret, &load, &pe, &re, &le, &leg); e != nil {
		return "", e
	}
	prev, proof := pick, pe
	if v.Movement == "还箱" {
		prev, proof = ret, re
	} else if v.Movement == "装船" {
		if leg != "起运港" {
			return "", invalid("装船只适用于起运港费用")
		}
		prev, proof = load, le
	}
	if prev.Valid {
		if prev.Time.Equal(when) && proof == v.Evidence {
			return id, nil
		}
		return "", conflict("该节点已有不同的时间或凭证，请核对原始交接记录")
	}
	// A manually agreed start date may precede or follow pickup, but cannot follow the charge's actual stop.
	var inconsistent bool
	if e = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT FROM td_free_times WHERE container_id=$1 AND anchor_date>($2::timestamptz AT TIME ZONE zone)::date AND
	 CASE WHEN $3='起运港' THEN CASE WHEN category='场外用箱' THEN '还箱' ELSE '装船' END
	 WHEN category IN ('场内用箱','码头堆存') THEN '提箱' ELSE '还箱' END=$4)`, container, when, leg, v.Movement).Scan(&inconsistent); e != nil {
		return "", e
	}
	if inconsistent {
		return "", invalid("结束节点早于该费项的起算事件")
	}
	switch v.Movement {
	case "提箱":
		_, e = tx.ExecContext(ctx, "UPDATE td_containers SET picked_up=$2,pickup_evidence=$3 WHERE id=$1", container, when, v.Evidence)
	case "还箱":
		if !pick.Valid || when.Before(pick.Time) {
			return "", invalid("请先登记提箱，且进港或还箱时间不能早于提箱时间")
		}
		_, e = tx.ExecContext(ctx, "UPDATE td_containers SET returned=$2,return_evidence=$3 WHERE id=$1", container, when, v.Evidence)
	case "装船":
		if !ret.Valid || when.Before(ret.Time) {
			return "", invalid("请先登记重箱进港，且装船时间不能早于进港时间")
		}
		_, e = tx.ExecContext(ctx, "UPDATE td_containers SET loaded=$2,load_evidence=$3 WHERE id=$1", container, when, v.Evidence)
	}
	return id, e
}
func (a *app) tdFreeExtend(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Deadline, Reason, Evidence string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdDate(v.Deadline) || !tdRequired(&v.Reason, &v.Evidence) {
		return "", invalid("请填写约定的末个免费日、改期原因和书面凭证")
	}
	if _, e := tdFreeLock(ctx, tx, id); e != nil {
		return "", e
	}
	var open, valid bool
	if e := tx.QueryRowContext(ctx, "SELECT closed_at IS NULL,coalesce($2::date>=start_day-1,false) FROM td_free_time_state WHERE id=$1", id, v.Deadline).Scan(&open, &valid); e != nil {
		return "", e
	}
	if !open {
		return "", conflict("已结案的费用无法调整免费期")
	}
	if !valid {
		return "", invalid("请先登记起算节点；末个免费日最早为起算前一天")
	}
	var previousDate, previousReason, previousProof string
	e := tx.QueryRowContext(ctx, "SELECT last_free::text,reason,evidence FROM td_free_extensions WHERE policy_id=$1 ORDER BY created_at DESC,id LIMIT 1", id).Scan(&previousDate, &previousReason, &previousProof)
	if e != nil && e != sql.ErrNoRows {
		return "", e
	}
	if previousDate == v.Deadline && previousReason == v.Reason && previousProof == v.Evidence {
		return id, nil
	}
	if _, e = tx.ExecContext(ctx, "UPDATE td_free_times SET override_date=$2,override_reason=$3 WHERE id=$1", id, v.Deadline, v.Reason); e != nil {
		return "", e
	}
	_, e = tx.ExecContext(ctx, "INSERT INTO td_free_extensions(id,policy_id,last_free,reason,evidence) VALUES($1,$2,$3,$4,$5)", newID(), id, v.Deadline, v.Reason, v.Evidence)
	return id, e
}
func (a *app) tdFreeClose(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct {
		Actual                       json.Number
		Currency, Bill, VarianceNote string
	}
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	digits, valid := currencyDigits(v.Currency)
	if !valid || !tdCurrencyAmount(v.Actual.String(), digits) || !tdRequired(&v.Bill) || !clean(&v.VarianceNote, 2000, false) {
		return "", invalid("请核对账单币种、金额精度和结算凭证")
	}
	if _, e := tdFreeLock(ctx, tx, id); e != nil {
		return "", e
	}
	var currency string
	var closed, ended, match, repeat bool
	if e := tx.QueryRowContext(ctx, `SELECT currency,closed_at IS NOT NULL,end_at IS NOT NULL,
	coalesce(estimated=$2,false),coalesce(actual=$2 AND bill=$3 AND variance_note=$4,false) FROM td_free_time_state WHERE id=$1`, id, v.Actual.String(), v.Bill, v.VarianceNote).Scan(&currency, &closed, &ended, &match, &repeat); e != nil {
		return "", e
	}
	if currency != v.Currency {
		return "", invalid("实际账单须使用合同费率币种")
	}
	if closed {
		if repeat {
			return id, nil
		}
		return "", conflict("该项箱费已结案")
	}
	if !ended {
		return "", conflict("请先登记该费项的实际结束节点")
	}
	if !match && v.VarianceNote == "" {
		return "", invalid("实际金额与预计费用有差额，请说明原因")
	}
	_, e := tx.ExecContext(ctx, "UPDATE td_free_times SET actual=$2,bill=$3,variance_note=$4,closed_at=now() WHERE id=$1", id, v.Actual.String(), v.Bill, v.VarianceNote)
	return id, e
}
