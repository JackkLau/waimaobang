package main

import (
	"context"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"errors"
	"io"
	"math"
	"regexp"
	"strconv"
	"strings"
)

var fxDecimal = regexp.MustCompile("^(0|[1-9][0-9]{0,7})([.][0-9]{1,8})?$")

func tdFX(v json.Number) bool {
	return fxDecimal.MatchString(v.String()) && strings.Trim(v.String(), "0.") != ""
}
func tdPositiveInt(v string) (int, bool) {
	n, e := strconv.Atoi(v)
	return n, e == nil && n > 0 && n <= 100000000
}
func tdMeasured(g, n, v string) bool {
	gross, e := strconv.ParseFloat(g, 64)
	net, f := strconv.ParseFloat(n, 64)
	vol, h := strconv.ParseFloat(v, 64)
	return e == nil && f == nil && h == nil && gross >= net && net > 0 && vol > 0 && !math.IsInf(gross+net+vol, 0)
}
func (a *app) tdPlan(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		OrderID, Invoice, Title, Due, Trigger, Owner string
		Amount                                       json.Number
	}
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.OrderID, &v.Invoice, &v.Title, &v.Trigger, &v.Owner) || !tdMoney(v.Amount, false) || !tdDate(v.Due) {
		return "", invalid("请填写应收节点、发票、金额、触发依据、责任人和到期日")
	}
	var id string
	if e := tx.QueryRowContext(ctx, "SELECT id FROM orders WHERE id=$1 FOR UPDATE", v.OrderID).Scan(&id); e != nil {
		return "", e
	}
	var enough bool
	e := tx.QueryRowContext(ctx, `SELECT total-COALESCE((SELECT sum(amount) FROM payments WHERE order_id=o.id),0)
 -COALESCE((SELECT sum(p.amount - COALESCE((SELECT sum(amount) FROM td_allocations WHERE plan_id=p.id),0)) FROM td_plans p WHERE p.order_id=o.id),0)>=$2::numeric FROM orders o WHERE id=$1`, v.OrderID, v.Amount.String()).Scan(&enough)
	if e != nil {
		return "", e
	}
	if !enough {
		return "", conflict("应收节点总额超过订单扣除已收及已有计划后的余额")
	}
	id = newID()
	_, e = tx.ExecContext(ctx, "INSERT INTO td_plans(id,order_id,invoice,title,amount,due,trigger_basis,owner) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", id, v.OrderID, v.Invoice, v.Title, v.Amount.String(), v.Due, v.Trigger, v.Owner)
	return id, e
}
func (a *app) tdPlanAction(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Kind, Note, Due, Reviewer string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdMember(v.Kind, "collection", "extension") || !tdRequired(&v.Note, &v.Reviewer) || (v.Kind == "extension" && !tdDate(v.Due)) {
		return "", invalid("请填写催收记录，或填入批准人及延期日期")
	}
	var due string
	e := tx.QueryRowContext(ctx, "SELECT due::text FROM td_plans WHERE id=$1 FOR UPDATE", id).Scan(&due)
	if e != nil {
		return "", e
	}
	if v.Kind == "extension" {
		if v.Due <= due {
			return "", invalid("延期日期必须晚于原到期日")
		}
		if _, e = tx.ExecContext(ctx, "UPDATE td_plans SET due=$2 WHERE id=$1", id, v.Due); e != nil {
			return "", e
		}
	} else {
		v.Due = ""
	}
	_, e = tx.ExecContext(ctx, "INSERT INTO td_plan_notes(id,plan_id,kind,note,due,reviewer) VALUES($1,$2,$3,$4,NULLIF($5,'')::date,$6)", newID(), id, v.Kind, v.Note, v.Due, v.Reviewer)
	return id, e
}

type tdReceiptInput struct {
	Account, Reference, Payer, ValueDate, Currency, Status, Evidence string
	Amount, Fee                                                      json.Number
}

func insertTDReceipt(ctx context.Context, tx *sql.Tx, v tdReceiptInput) (string, bool, error) {
	if !tdRequired(&v.Account, &v.Reference, &v.Payer) || !tdDate(v.ValueDate) || !currencyPattern.MatchString(v.Currency) || !tdMember(v.Status, "advice", "credited", "refund") || !tdMoney(v.Amount, false) || !tdMoney(v.Fee, true) || !clean(&v.Evidence, 2500, false) {
		return "", false, invalid("流水须包含收款账户、流水号、付款方、入账日、币种、净额、手续费与入账状态")
	}
	if v.Evidence == "" {
		return "", false, invalid("请填写银行回单、客户水单或对账单来源")
	}
	id := newID()
	e := tx.QueryRowContext(ctx, "INSERT INTO td_receipts(id,account,reference,payer,value_date,amount,currency,fee,status,evidence) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(account,reference) DO NOTHING RETURNING id", id, v.Account, v.Reference, v.Payer, v.ValueDate, v.Amount.String(), v.Currency, v.Fee.String(), v.Status, v.Evidence).Scan(&id)
	if e == nil {
		// Keep fees and refunds visible until finance records the outcome, including after full allocation.
		if positiveMoney(v.Fee) {
			if _, e = tx.ExecContext(ctx, "INSERT INTO td_differences(id,receipt_id,category,owner,note) VALUES($1,$2,'手续费','财务待认领',$3)", newID(), id, "核对 "+v.Currency+" "+v.Fee.String()+" 手续费及银行凭证"); e != nil {
				return "", false, e
			}
		}
		if v.Status == "refund" {
			if _, e = tx.ExecContext(ctx, "INSERT INTO td_differences(id,receipt_id,category,owner,note) VALUES($1,$2,'退款','财务待认领',$3)", newID(), id, "核对退款 "+v.Reference+" 对应的发票和付款凭证"); e != nil {
				return "", false, e
			}
		}
		return id, false, nil
	}
	if !errors.Is(e, sql.ErrNoRows) {
		return "", false, e
	}
	var same bool
	e = tx.QueryRowContext(ctx, "SELECT id,payer=$3 AND value_date=$4 AND amount=$5 AND currency=$6 AND fee=$7 AND (status=$8 OR (status='credited' AND $8='advice' AND confirmed_evidence<>'')) AND evidence=$9 FROM td_receipts WHERE account=$1 AND reference=$2", v.Account, v.Reference, v.Payer, v.ValueDate, v.Amount.String(), v.Currency, v.Fee.String(), v.Status, v.Evidence).Scan(&id, &same)
	if e != nil {
		return "", false, e
	}
	if !same {
		return "", false, conflict("同一账户及流水号已存在，字段不同，请核对原流水")
	}
	return id, true, nil
}
func (a *app) tdReceipt(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdReceiptInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	id, _, e := insertTDReceipt(ctx, tx, v)
	return id, e
}

var tdCSVHeader = []string{"账户", "流水号", "付款方", "入账日", "币种", "净额", "手续费", "状态", "凭证"}

func (a *app) tdImport(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct{ CSV string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	r := csv.NewReader(strings.NewReader(strings.TrimPrefix(v.CSV, "\uFEFF")))
	hdr, e := r.Read()
	if e != nil || strings.Join(hdr, "|") != strings.Join(tdCSVHeader, "|") {
		return "", invalid("CSV 表头应为：" + strings.Join(tdCSVHeader, ","))
	}
	count, added := 0, 0
	for {
		row, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return "", invalid("CSV 数据列数或引号无效")
		}
		count++
		if count > 300 {
			return "", invalid("每份对账单最多导入 300 条")
		}
		status := map[string]string{"已到账": "credited", "买家水单": "advice", "退款": "refund"}[row[7]]
		if status == "" {
			status = row[7]
		}
		_, duplicate, err := insertTDReceipt(ctx, tx, tdReceiptInput{Account: row[0], Reference: row[1], Payer: row[2], ValueDate: row[3], Currency: row[4], Amount: json.Number(row[5]), Fee: json.Number(row[6]), Status: status, Evidence: row[8]})
		if err != nil {
			return "", err
		}
		if !duplicate {
			added++
		}
	}
	if count == 0 {
		return "", invalid("CSV 没有流水数据")
	}
	return strconv.Itoa(added) + "/" + strconv.Itoa(count), nil
}
func (a *app) tdConfirm(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Evidence string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.Evidence) {
		return "", invalid("请上传银行凭证或填写对账单编号")
	}
	result, e := tx.ExecContext(ctx, "UPDATE td_receipts SET status='credited', confirmed_evidence=$2 WHERE id=$1 AND status='advice'", id, v.Evidence)
	if e != nil {
		return "", e
	}
	n, _ := result.RowsAffected()
	if n != 1 {
		return "", conflict("仅买家水单可确认到账")
	}
	return id, nil
}
func (a *app) tdAllocation(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		ReceiptID, PlanID, Reviewer, Basis, RequestID string
		Amount, Fx                                    json.Number
	}
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.ReceiptID, &v.PlanID, &v.Reviewer) || !tdMoney(v.Amount, false) || !tdFX(v.Fx) || !clean(&v.Basis, 1200, false) {
		return "", invalid("请核对流水、应收计划、原币金额、折算汇率与复核人")
	}
	var rc, pc, status, ord string
	e := tx.QueryRowContext(ctx, "SELECT currency,status FROM td_receipts WHERE id=$1 FOR UPDATE", v.ReceiptID).Scan(&rc, &status)
	if e != nil {
		return "", e
	}
	if status != "credited" {
		return "", conflict("只有经确认的实际入账可核销")
	}
	e = tx.QueryRowContext(ctx, "SELECT o.currency,o.id FROM td_plans p JOIN orders o ON o.id=p.order_id WHERE p.id=$1 FOR UPDATE OF p,o", v.PlanID).Scan(&pc, &ord)
	if e != nil {
		return "", e
	}
	var sameRate bool
	if e = tx.QueryRowContext(ctx, "SELECT $1::numeric=1", v.Fx.String()).Scan(&sameRate); e != nil {
		return "", e
	}
	if (rc == pc && !sameRate) || (rc != pc && v.Basis == "") {
		return "", invalid("同币种汇率必须为 1，跨币种请填写折算依据")
	}
	var id string
	var same bool
	if !clean(&v.RequestID, 120, false) {
		return "", invalid("核销请求号过长")
	}
	key := "legacy:" + v.PlanID
	if v.RequestID != "" {
		key = "ui:" + v.RequestID
	}
	e = tx.QueryRowContext(ctx, "SELECT id,plan_id=$3 AND source_amount=$4 AND fx=$5 AND basis=$6 AND reviewer=$7 FROM td_allocations WHERE receipt_id=$1 AND request_key=$2", v.ReceiptID, key, v.PlanID, v.Amount.String(), v.Fx.String(), v.Basis, v.Reviewer).Scan(&id, &same)
	if e == nil {
		if same {
			return id, nil
		}
		return "", conflict("同一核销请求号对应了不同的分配，请核对流水")
	}
	if e != sql.ErrNoRows {
		return "", e
	}
	var allowed bool
	var target string
	e = tx.QueryRowContext(ctx, `SELECT round($3::numeric*$4::numeric,2)::text,
 (r.amount-coalesce((SELECT sum(source_amount) FROM td_allocations WHERE receipt_id=r.id),0)>=$3::numeric AND p.amount-coalesce((SELECT sum(amount) FROM td_allocations WHERE plan_id=p.id),0)>=round($3::numeric*$4::numeric,2))
 FROM td_receipts r,td_plans p WHERE r.id=$1 AND p.id=$2`, v.ReceiptID, v.PlanID, v.Amount.String(), v.Fx.String()).Scan(&target, &allowed)
	if e != nil {
		return "", e
	}
	if !allowed || !positiveMoney(json.Number(target)) {
		return "", conflict("分配金额超过流水或应收计划余额，或折算后不足最小货币单位")
	}
	id = newID()
	payload, _ := json.Marshal(map[string]any{"orderId": ord, "amount": json.Number(target), "reference": "核销-" + id})
	payment, e := a.recordOrderPayment(ctx, tx, payload, true)
	if e != nil {
		return "", e
	}
	_, e = tx.ExecContext(ctx, "INSERT INTO td_allocations(id,receipt_id,plan_id,payment_id,source_amount,amount,fx,reviewer,basis,request_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", id, v.ReceiptID, v.PlanID, payment, v.Amount.String(), target, v.Fx.String(), v.Reviewer, v.Basis, key)
	return id, e
}
func (a *app) tdDifference(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct{ ReceiptID, PlanID, Category, Note, Owner string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if v.ReceiptID == "" && v.PlanID == "" || !tdMember(v.Category, "手续费", "短款", "退款", "未认款", "其他") || !tdRequired(&v.Note, &v.Owner) {
		return "", invalid("请选择关联应收或流水，并记录差额原因及负责人")
	}
	id := newID()
	_, e := tx.ExecContext(ctx, "INSERT INTO td_differences(id,receipt_id,plan_id,category,owner,note) VALUES($1,NULLIF($2,''),NULLIF($3,''),$4,$5,$6)", id, v.ReceiptID, v.PlanID, v.Category, v.Owner, v.Note)
	return id, e
}
func (a *app) tdResolve(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Result string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.Result) {
		return "", invalid("请填写差额处理结果")
	}
	result, e := tx.ExecContext(ctx, "UPDATE td_differences SET result=$2 WHERE id=$1 AND result=''", id, v.Result)
	if e != nil {
		return "", e
	}
	n, _ := result.RowsAffected()
	if n != 1 {
		return "", conflict("差额已处理或不存在")
	}
	return id, nil
}
