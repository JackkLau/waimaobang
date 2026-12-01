package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

func registerTransport(mux *http.ServeMux, a *app) {
	for section, query := range map[string]string{"logistics": transportList, "finance": financeList} {
		mux.HandleFunc("GET /api/transport/"+section, a.workspaceAuth(func(w http.ResponseWriter, r *http.Request) {
			var records json.RawMessage
			if err := a.db.QueryRowContext(r.Context(), query).Scan(&records); err != nil {
				fail(w, err)
				return
			}
			writeJSON(w, 200, map[string]json.RawMessage{"records": records})
		}))
	}
	for path, op := range map[string]operation{
		"logistics/legacy/{id}/adopt": a.tdAdopt, "logistics/rates": a.tdRate, "logistics/batches": a.tdBatch, "logistics/batches/{id}/cancel": a.tdCancel,
		"logistics/free-times": a.tdFreeCreate, "logistics/free-times/{id}/move": a.tdFreeMove, "logistics/free-times/{id}/deadline": a.tdFreeExtend, "finance/free-times/{id}/close": a.tdFreeClose,
		"logistics/logs": a.tdLog, "logistics/logs/{id}/action": a.tdLogAction,
		"finance/schedule": a.tdSchedule, "finance/plans": a.tdPlan, "finance/plans/{id}/action": a.tdPlanAction,
		"finance/receipts": a.tdReceipt, "finance/import": a.tdImport, "finance/receipts/{id}/confirm": a.tdConfirm,
		"finance/allocations": a.tdAllocation, "finance/differences": a.tdDifference, "finance/differences/{id}/resolve": a.tdResolve,
	} {
		mux.HandleFunc("POST /api/transport/"+path, a.workspaceAuth(a.mutation(op)))
	}
}

func tdDate(s string) bool    { _, e := time.Parse("2006-01-02", s); return e == nil }
func tdInstant(s string) bool { _, e := time.Parse(time.RFC3339, s); return e == nil }
func tdRequired(fields ...*string) bool {
	for _, f := range fields {
		if !clean(f, 2000, true) {
			return false
		}
	}
	return true
}
func tdMoney(n json.Number, allowZero bool) bool {
	return moneyPattern.MatchString(n.String()) && (allowZero || positiveMoney(n))
}
func tdMember(v string, options ...string) bool {
	for _, s := range options {
		if v == s {
			return true
		}
	}
	return false
}

type tdRateInput struct {
	Carrier, Origin, Destination, Scope, Mode, Cargo, Unit, Currency, Expires, Evidence string
	Amount, Surcharge, Fx                                                               json.Number
}

func (a *app) tdRate(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdRateInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.Carrier, &v.Origin, &v.Destination, &v.Scope, &v.Mode, &v.Cargo, &v.Unit, &v.Evidence) || !tdDate(v.Expires) || !currencyPattern.MatchString(v.Currency) || !tdMoney(v.Amount, true) || !tdMoney(v.Surcharge, true) || !tdFX(v.Fx) {
		return "", invalid("请核对运价、汇率、有效期及报价凭证")
	}
	id := newID()
	_, e := tx.ExecContext(ctx, "INSERT INTO td_rates(id,carrier,origin,destination,scope,mode,cargo,unit,amount,surcharge,currency,fx,expires,evidence) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)", id, v.Carrier, v.Origin, v.Destination, v.Scope, v.Mode, v.Cargo, v.Unit, v.Amount.String(), v.Surcharge.String(), v.Currency, v.Fx.String(), v.Expires, v.Evidence)
	return id, e
}

type tdSplit struct {
	OrderID  string
	Quantity int
}
type tdBatchInput struct {
	Reference, Carrier, Origin, Destination, Expected, RateID string
	Lines                                                     []tdSplit
}

func (a *app) tdBatch(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdBatchInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.Reference, &v.Carrier, &v.Origin, &v.Destination) || len(v.Reference) > 60 || !tdDate(v.Expected) || len(v.Lines) < 1 || len(v.Lines) > 100 {
		return "", invalid("请填写总运单号、承运人、航线、交期及订单分配数量")
	}
	sort.Slice(v.Lines, func(i, j int) bool { return v.Lines[i].OrderID < v.Lines[j].OrderID })
	id := newID()
	if v.RateID != "" {
		var ok bool
		if e := tx.QueryRowContext(ctx, "SELECT lower(origin)=lower($2) AND lower(destination)=lower($3) AND lower(carrier)=lower($4) AND expires>=CURRENT_DATE FROM td_rates WHERE id=$1", v.RateID, v.Origin, v.Destination, v.Carrier).Scan(&ok); e != nil {
			return "", e
		}
		if !ok {
			return "", conflict("报价已失效，或货代、航线与本批次不匹配")
		}
	}
	_, e := tx.ExecContext(ctx, "INSERT INTO td_batches(id,reference,carrier,origin,destination,expected,rate_id,rate_snapshot) SELECT $1,$2,$3,$4,$5,$6,NULLIF($7,''),(SELECT to_jsonb(r) FROM td_rates r WHERE r.id=$7)", id, v.Reference, v.Carrier, v.Origin, v.Destination, v.Expected, v.RateID)
	if e != nil {
		return "", e
	}
	for i, line := range v.Lines {
		if line.Quantity < 1 || line.OrderID == "" || (i > 0 && v.Lines[i-1].OrderID == line.OrderID) {
			return "", invalid("订单不可重复，分配数量须为正整数")
		}
		ref := v.Reference
		if len(v.Lines) > 1 {
			ref += "/" + strconv.Itoa(i+1)
		}
		body, _ := json.Marshal(map[string]any{"orderId": line.OrderID, "trackingNo": ref, "carrier": v.Carrier, "origin": v.Origin, "destination": v.Destination, "quantity": line.Quantity})
		ship, e := a.shipment(ctx, tx, "", body)
		if e != nil {
			return "", e
		}
		if _, e = tx.ExecContext(ctx, "INSERT INTO td_batch_orders(batch_id,order_id,shipment_id,quantity) VALUES($1,$2,$3,$4)", id, line.OrderID, ship, line.Quantity); e != nil {
			return "", e
		}
	}
	return id, nil
}
func (a *app) tdCancel(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Reason string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdRequired(&v.Reason) {
		return "", invalid("请填写取消原因")
	}
	var cancelled bool
	if e := tx.QueryRowContext(ctx, "SELECT cancelled FROM td_batches WHERE id=$1 FOR UPDATE", id).Scan(&cancelled); e != nil {
		return "", e
	}
	if cancelled {
		return id, nil
	}
	rows, e := tx.QueryContext(ctx, "SELECT o.id,s.id FROM td_batch_orders l JOIN orders o ON o.id=l.order_id JOIN shipments s ON s.id=l.shipment_id WHERE l.batch_id=$1 ORDER BY o.id FOR UPDATE OF o,s", id)
	if e != nil {
		return "", e
	}
	var ships []string
	for rows.Next() {
		var o, s string
		if e = rows.Scan(&o, &s); e != nil {
			rows.Close()
			return "", e
		}
		ships = append(ships, s)
	}
	e = rows.Err()
	rows.Close()
	if e != nil {
		return "", e
	}
	var underway bool
	if e = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM td_batch_orders l JOIN shipment_events se ON se.shipment_id=l.shipment_id WHERE l.batch_id=$1 AND se.status<>'booked') OR EXISTS(SELECT FROM td_containers WHERE batch_id=$1) OR EXISTS(SELECT 1 FROM td_logs WHERE batch_id=$1 AND kind IN ('packing','milestone') AND (kind='packing' OR detail->>'nature'='actual'))", id).Scan(&underway); e != nil {
		return "", e
	}
	if underway {
		return "", conflict("已有实装、箱务规则或实际运输节点的批次无法取消")
	}
	for _, s := range ships {
		if _, e = tx.ExecContext(ctx, "DELETE FROM shipment_events WHERE shipment_id=$1", s); e != nil {
			return "", e
		}
		if _, e = tx.ExecContext(ctx, "DELETE FROM shipments WHERE id=$1", s); e != nil {
			return "", e
		}
	}
	if _, e = tx.ExecContext(ctx, "UPDATE td_batches SET cancelled=true WHERE id=$1", id); e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "INSERT INTO td_logs(id,batch_id,kind,title,event_at,detail,done,result) VALUES($1,$2,'cancellation','已取消批次',now(),'{}',true,$3)", newID(), id, v.Reason); e != nil {
		return "", e
	}
	return id, logActivity(ctx, tx, "shipment", "已取消运输批次", v.Reason)
}

type tdLogInput struct {
	BatchID, Kind, Title, Owner, EventAt, DueAt string
	Detail                                      map[string]string
}

func (a *app) tdLog(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v tdLogInput
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdMember(v.Kind, "booking", "packing", "milestone", "exception") || !tdRequired(&v.BatchID, &v.Title) || !tdInstant(v.EventAt) || (v.DueAt != "" && !tdInstant(v.DueAt)) {
		return "", invalid("请填写有效的批次、事项和含时区的时间")
	}
	var cancelled bool
	if e := tx.QueryRowContext(ctx, "SELECT cancelled FROM td_batches WHERE id=$1 FOR UPDATE", v.BatchID).Scan(&cancelled); e != nil {
		return "", e
	}
	if cancelled {
		return "", conflict("该批次已取消")
	}
	if len(v.Detail) > 25 {
		return "", invalid("事项字段过多")
	}
	for k, x := range v.Detail {
		if len(k) > 60 || !clean(&x, 2500, false) {
			return "", invalid("事项明细过长")
		}
		v.Detail[k] = x
	}
	if v.Kind == "booking" || v.Kind == "exception" {
		if !tdRequired(&v.Owner) || v.DueAt == "" {
			return "", invalid("待办需要责任人和截止时间")
		}
	}
	if v.Kind == "packing" {
		d := v.Detail
		if d["orderId"] == "" || d["box"] == "" || d["evidence"] == "" {
			return "", invalid("请选择装箱订单并填写箱号及交接凭证")
		}
		quantities, ok := tdPositiveInt(d["pieces"])
		if !ok {
			return "", invalid("实装单位数须为正整数")
		}
		if !tdMeasured(d["gross"], d["net"], d["volume"]) {
			return "", invalid("净重、毛重与体积必须为有效数值，毛重须达到净重")
		}
		var remaining int
		e := tx.QueryRowContext(ctx, "SELECT l.quantity-COALESCE((SELECT SUM((detail->>'pieces')::integer) FROM td_logs WHERE batch_id=$1 AND kind='packing' AND detail->>'orderId'=$2),0) FROM td_batch_orders l WHERE l.batch_id=$1 AND l.order_id=$2", v.BatchID, d["orderId"]).Scan(&remaining)
		if e != nil {
			return "", e
		}
		if quantities > remaining {
			return "", conflict("实装数量超过此订单分配到批次的数量")
		}
	}
	if v.Kind == "milestone" {
		d := v.Detail
		if !tdMember(d["nature"], "planned", "estimated", "actual") || d["mode"] == "" || d["location"] == "" || d["source"] == "" {
			return "", invalid("节点须填写时间性质、运输段、地点与来源")
		}
		if d["node"] == "签收" && (d["signer"] == "" || d["evidence"] == "") && d["nature"] == "actual" {
			return "", invalid("实际签收须填写签收方及签收凭证")
		}
		if d["nature"] == "actual" {
			stamp, _ := time.Parse(time.RFC3339, v.EventAt)
			if stamp.After(time.Now().Add(5 * time.Minute)) {
				return "", invalid("实际发生时间不可晚于当前时间")
			}
		}
	}
	id := newID()
	detail, _ := json.Marshal(v.Detail)
	_, e := tx.ExecContext(ctx, "INSERT INTO td_logs(id,batch_id,kind,title,owner,event_at,due_at,detail) VALUES($1,$2,$3,$4,$5,$6,NULLIF($7,'')::timestamptz,$8)", id, v.BatchID, v.Kind, v.Title, v.Owner, v.EventAt, v.DueAt, string(detail))
	if e != nil {
		return "", e
	}
	if v.Kind == "milestone" && v.Detail["nature"] == "actual" {
		node := map[string]string{"提货": "picked_up", "离港": "in_transit", "到港": "in_transit", "放行": "customs", "签收": "delivered", "运输异常": "exception"}[v.Detail["node"]]
		if node != "" {
			rows, e := tx.QueryContext(ctx, "SELECT shipment_id FROM td_batch_orders WHERE batch_id=$1 ORDER BY order_id", v.BatchID)
			if e != nil {
				return "", e
			}
			var ids []string
			for rows.Next() {
				var s string
				if e = rows.Scan(&s); e != nil {
					rows.Close()
					return "", e
				}
				ids = append(ids, s)
			}
			e = rows.Err()
			rows.Close()
			if e != nil {
				return "", e
			}
			event, _ := json.Marshal(map[string]string{"status": node, "location": v.Detail["location"], "occurredAt": v.EventAt})
			for _, sid := range ids {
				if _, e = a.event(ctx, tx, sid, event); e != nil {
					return "", e
				}
			}
		}
	}
	return id, logActivity(ctx, tx, "shipment", v.Title, strings.TrimSpace(v.Owner+" "+v.BatchID))
}
func (a *app) tdLogAction(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var v struct{ Action, Note, DueAt string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdMember(v.Action, "complete", "reschedule") || !tdRequired(&v.Note) || (v.Action == "reschedule" && !tdInstant(v.DueAt)) {
		return "", invalid("请输入处理结果或新的截止时间")
	}
	var closed, cancelled bool
	var kind string
	e := tx.QueryRowContext(ctx, "SELECT l.done,b.cancelled,l.kind FROM td_logs l JOIN td_batches b ON b.id=l.batch_id WHERE l.id=$1 FOR UPDATE OF b,l", id).Scan(&closed, &cancelled, &kind)
	if e != nil {
		return "", e
	}
	if closed || cancelled || !tdMember(kind, "booking", "exception") {
		return "", conflict("此事项无法继续处理")
	}
	if _, e = tx.ExecContext(ctx, "UPDATE td_logs SET done=$2,result=$3,due_at=COALESCE(NULLIF($4,'')::timestamptz,due_at) WHERE id=$1", id, v.Action == "complete", v.Note, v.DueAt); e != nil {
		return "", e
	}
	if _, e = tx.ExecContext(ctx, "INSERT INTO td_log_actions(id,log_id,action,note,due_at) VALUES($1,$2,$3,$4,NULLIF($5,'')::timestamptz)", newID(), id, v.Action, v.Note, v.DueAt); e != nil {
		return "", e
	}
	return id, logActivity(ctx, tx, "shipment", "运输事项已更新", v.Note)
}

func (a *app) tdAdopt(ctx context.Context, tx *sql.Tx, shipment string, b json.RawMessage) (string, error) {
	var v struct{ Expected string }
	if e := unpack(b, &v); e != nil {
		return "", e
	}
	if !tdDate(v.Expected) {
		return "", invalid("请填写运输批次预计交付日期")
	}
	var order, ref, carrier, origin, destination string
	var quantity int
	e := tx.QueryRowContext(ctx, "SELECT order_id,tracking_no,carrier,origin,destination,quantity FROM shipments WHERE id=$1 FOR UPDATE", shipment).Scan(&order, &ref, &carrier, &origin, &destination, &quantity)
	if e != nil {
		return "", e
	}
	var id string
	e = tx.QueryRowContext(ctx, "SELECT batch_id FROM td_batch_orders WHERE shipment_id=$1", shipment).Scan(&id)
	if e == nil {
		return id, nil
	}
	if e != sql.ErrNoRows {
		return "", e
	}
	id = newID()
	_, e = tx.ExecContext(ctx, "INSERT INTO td_batches(id,reference,carrier,origin,destination,expected) VALUES($1,$2,$3,$4,$5,$6)", id, ref, carrier, origin, destination, v.Expected)
	if e != nil {
		return "", e
	}
	_, e = tx.ExecContext(ctx, "INSERT INTO td_batch_orders(batch_id,order_id,shipment_id,quantity) VALUES($1,$2,$3,$4)", id, order, shipment, quantity)
	return id, e
}
