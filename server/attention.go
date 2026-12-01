package main

import (
	"encoding/json"
	"net/http"
)

func (a *app) attention(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	const q = `WITH allowed AS (SELECT c.id,c.company FROM customers c WHERE $1<>'sales' OR EXISTS (SELECT 1 FROM customer_owners ow WHERE c.id=ow.customer_id AND ow.member_id=$2)),
 records AS (
 SELECT 'inquiries' AS page,i.id,'待回询盘' AS kind,c.company AS title,i.created_at AS moment FROM inquiries i JOIN allowed c ON c.id=i.customer_id WHERE i.status='new' AND $1 IN ('admin','sales','sales_lead') AND NOT EXISTS(SELECT FROM sales_records sr WHERE sr.inquiry_id=i.id AND sr.kind='assignment' AND sr.attrs->>'state'='已首响')
 UNION ALL SELECT 'orders',o.id,'待发货',o.code||' · '||c.company,o.created_at FROM orders o JOIN allowed c ON c.id=o.customer_id WHERE $1<>'finance' AND o.quantity>(SELECT COALESCE(sum(s.quantity),0) FROM shipments s WHERE s.order_id=o.id)
 UNION ALL SELECT 'shipments',s.id,'异常货件',s.tracking_no||' · '||c.company,s.created_at FROM shipments s JOIN orders o ON s.order_id=o.id JOIN allowed c ON c.id=o.customer_id WHERE s.status='exception' AND $1<>'finance'
 UNION ALL SELECT 'fulfillment',f.id,CASE WHEN f.kind='certificate' THEN '证书到期复核' ELSE '履约到期待办' END,f.title||' · '||f.owner,f.due_date::timestamptz
 FROM fulfillment_records f WHERE ($1 IN ('admin','operations') OR ($1='finance' AND f.kind='tax')) AND f.status NOT IN ('已完成','已处理','已取消','已失效','已放行','已放单','已结案') AND f.due_date<=CURRENT_DATE+CASE WHEN f.kind='certificate' THEN 30 ELSE 0 END
 UNION ALL SELECT 'transport',l.id,'运输截点或异常待办',l.title||' · '||l.owner,l.due_at FROM td_logs l JOIN td_batches b ON b.id=l.batch_id WHERE $1 IN ('admin','operations') AND NOT b.cancelled AND NOT l.done AND l.kind IN ('booking','exception') AND l.due_at<=now()+interval '48 hours'
 UNION ALL SELECT 'finance',p.id,'逾期应收',p.invoice||' · '||o.code,p.due::timestamptz FROM td_plans p JOIN orders o ON o.id=p.order_id WHERE $1 IN ('admin','finance') AND p.due<CURRENT_DATE AND p.amount>(SELECT coalesce(sum(a.amount),0) FROM td_allocations a WHERE a.plan_id=p.id)
 UNION ALL SELECT 'library',t.id,'逾期任务',t.title||' · '||t.owner_name,t.due_date::timestamptz FROM team_tasks t JOIN orders o ON t.order_id=o.id JOIN allowed c ON o.customer_id=c.id WHERE NOT t.done AND t.due_date<CURRENT_DATE
 UNION ALL SELECT 'transport',f.id,CASE f.state WHEN '已逾期' THEN '免费期已逾期' ELSE '免费期即将到期' END,concat_ws(' · ',f.container_no,f.leg||' '||f.category,f.last_free::text,f.owner),f.last_free::timestamp AT TIME ZONE f.zone FROM td_free_time_state f WHERE $1 IN ('admin','operations') AND f.state IN ('即将到期','已逾期')
 ) SELECT COALESCE(json_agg(row_to_json(v) ORDER BY kind,moment),'[]') FROM records v`
	var rows json.RawMessage
	if err := a.db.QueryRowContext(r.Context(), q, p.Role, p.ID).Scan(&rows); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, rows)
}
