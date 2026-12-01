package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"strings"
)

// ISO 4217 minor units: SIX maintenance agency List One, 2026-09-17.
// https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml
func currencyDigits(code string) (int, bool) {
	if strings.Contains(" BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF ", " "+code+" ") {
		return 0, true
	}
	if strings.Contains(" AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BMD BND BOB BOV BRL BSD BTN BWP BYN BZD CAD CDF CHE CHF CHW CNY COP COU CRC CUP CVE CZK DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GTQ GYD HKD HNL HTG HUF IDR ILS INR IRR JMD KES KGS KHR KPW KYD KZT LAK LBP LKR LRD LSL MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MXV MYR MZN NAD NGN NIO NOK NPR NZD PAB PEN PGK PHP PKR PLN QAR RON RSD RUB SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TOP TRY TTD TWD TZS UAH USD USN UYU UZS VED VES WST XAD XCD XCG YER ZAR ZMW ZWG ", " "+code+" ") {
		return 2, true
	}
	if strings.Contains(" BHD IQD JOD KWD LYD OMR TND ", " "+code+" ") {
		return 3, true
	}
	if strings.Contains(" CLF UYW ", " "+code+" ") {
		return 4, true
	}
	return 0, false
}

type tdScheduleInput struct {
	OrderID      string      `json:"orderId"`
	Invoice      string      `json:"invoice"`
	Ratio        json.Number `json:"ratio"`
	FirstTitle   string      `json:"firstTitle"`
	FirstDue     string      `json:"firstDue"`
	FinalDue     string      `json:"finalDue"`
	FirstTrigger string      `json:"firstTrigger"`
	FinalTrigger string      `json:"finalTrigger"`
	Owner        string      `json:"owner"`
}

func (a *app) tdSchedule(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdScheduleInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.OrderID, &v.Invoice, &v.FirstTrigger, &v.Owner) || !tdDate(v.FirstDue) || !tdMoney(v.Ratio, false) || !tdMember(v.FirstTitle, "订金", "全款", "账期应收") {
		return "", invalid("请填写订单合同、首期比例、触发条款、到期日与负责人")
	}
	ratio, e := v.Ratio.Float64()
	if e != nil || ratio <= 0 || ratio > 100 {
		return "", invalid("首期比例须大于 0 且不超过 100%")
	}
	if ratio < 100 {
		if !tdDate(v.FinalDue) || !tdRequired(&v.FinalTrigger) || v.FinalDue < v.FirstDue {
			return "", invalid("请填写尾款触发条件及不早于首期的到期日")
		}
	} else {
		v.FinalDue = ""
		v.FinalTrigger = ""
	}
	var total, terms, currency string
	if e = tx.QueryRowContext(ctx, "SELECT o.total::text,q.terms,o.currency FROM orders o JOIN quotes q ON q.id=o.quote_id WHERE o.id=$1 FOR UPDATE OF o", v.OrderID).Scan(&total, &terms, &currency); e != nil {
		return "", e
	}
	config, _ := json.Marshal(v)
	var schedule string
	var same bool
	e = tx.QueryRowContext(ctx, "SELECT id,configuration=$2::jsonb FROM td_contract_plans WHERE order_id=$1", v.OrderID, string(config)).Scan(&schedule, &same)
	if e == nil {
		if same {
			return schedule, nil
		}
		return "", conflict("该订单已生成合同计划，请检查现有节点与原始条件")
	}
	if e != sql.ErrNoRows {
		return "", e
	}
	var manual bool
	if e = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT FROM td_plans WHERE order_id=$1)", v.OrderID).Scan(&manual); e != nil {
		return "", e
	}
	if manual {
		return "", conflict("订单已有应收节点，可逐笔补足剩余额度")
	}
	precision, ok := currencyDigits(currency)
	if !ok {
		return "", invalid("此币种没有可核实的最小货币单位，请使用逐笔计划")
	}
	var paid, first, final string
	var precise bool
	e = tx.QueryRowContext(ctx, `WITH amounts AS (SELECT $1::numeric AS total,round($1::numeric*$2::numeric/100,$3::integer) AS deposit,
 (SELECT coalesce(sum(amount),0) FROM payments WHERE order_id=$4) AS paid),
 parts AS (SELECT *,greatest(deposit-paid,0) AS first, greatest(total-greatest(deposit,paid),0) AS final FROM amounts)
 SELECT paid::text,first::text,final::text,total=round(total,$3::integer) AND paid=round(paid,$3::integer) AND first=round(first,2) AND final=round(final,2) FROM parts`, total, v.Ratio.String(), precision, v.OrderID).Scan(&paid, &first, &final, &precise)
	if e != nil {
		return "", e
	}
	if !precise {
		return "", invalid("订单或拆分金额不符合币种最小单位及账簿两位小数精度，请调整金额或百分比")
	}
	positive := func(s string) bool { return strings.Trim(s, "0.") != "" }
	if !positive(first) && !positive(final) {
		return "", conflict("订单已足额收款")
	}
	schedule = newID()
	if _, e = tx.ExecContext(ctx, "INSERT INTO td_contract_plans(id,order_id,configuration,order_total,paid_at_creation,terms) VALUES($1,$2,$3,$4,$5,$6)", schedule, v.OrderID, string(config), total, paid, terms); e != nil {
		return "", e
	}
	lines := []struct{ title, amount, due, trigger string }{{v.FirstTitle, first, v.FirstDue, v.FirstTrigger}, {"尾款", final, v.FinalDue, v.FinalTrigger}}
	for _, line := range lines {
		if !positive(line.amount) {
			continue
		}
		if _, e = tx.ExecContext(ctx, "INSERT INTO td_plans(id,order_id,invoice,title,amount,due,trigger_basis,owner,contract_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", newID(), v.OrderID, v.Invoice, line.title, line.amount, line.due, line.trigger, v.Owner, schedule); e != nil {
			return "", e
		}
	}
	return schedule, logActivity(ctx, tx, "payment", "已按合同生成应收计划", v.Invoice)
}
