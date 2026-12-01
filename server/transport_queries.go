package main

const freeTimeRecords = `
 SELECT f.id,'freeTime',f.container_no||' · '||f.leg||' '||f.category,f.batch||' · '||f.provider||' · '||g.summary,f.state,f.created_at,
 jsonb_build_object('batch',f.batch,'leg',f.leg,'box',f.container_no,'feeCategory',f.category,'provider',f.provider,'owner',f.owner,'zone',f.zone,'anchor',f.anchor,'start_day',f.start_day,
 'free_days',f.free_days,'free_calendar',f.free_calendar,'start_rule',CASE WHEN f.start_included THEN '含起算日' ELSE '次日起算' END,
 'last_free',f.last_free,'override_reason',f.override_reason,'charge_calendar',f.charge_calendar,'end_rule',CASE WHEN f.end_included THEN '含结束日' ELSE '不含结束日' END,
 'holidays',array_to_string(f.holidays,', '),'extra_days',array_to_string(f.extra_days,', '),
 'stop_event',CASE WHEN f.leg='起运港' THEN CASE WHEN f.category='场外用箱' THEN '重箱进港' ELSE '装船' END WHEN f.category IN ('场内用箱','码头堆存') THEN '提重箱' ELSE '还空箱' END,
 'picked_up',to_char(f.picked_up AT TIME ZONE f.zone,'YYYY-MM-DD HH24:MI')||' '||f.zone,'returned',to_char(f.returned AT TIME ZONE f.zone,'YYYY-MM-DD HH24:MI')||' '||f.zone,
 'loaded',to_char(f.loaded AT TIME ZONE f.zone,'YYYY-MM-DD HH24:MI')||' '||f.zone,'load_evidence',f.load_evidence,'pickup_evidence',f.pickup_evidence,'return_evidence',f.return_evidence,'basis',f.basis,'terms_evidence',f.terms_evidence,
 'tariff',(SELECT string_agg('第 '||r.from_day||' 天起 '||r.rate||' '||f.currency||' / 箱 / 日','，' ORDER BY r.from_day) FROM td_free_rates r WHERE r.policy_id=f.id),
 'currency',f.currency,'charge_days',f.charge_days,'estimated',f.estimated,'actual_charge',f.actual,'variance',f.variance,'bill',f.bill,'variance_note',f.variance_note,
 'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('last_free',x.last_free,'reason',x.reason,'evidence',x.evidence,'at',x.created_at) ORDER BY x.created_at),'[]') FROM td_free_extensions x WHERE x.policy_id=f.id))
 FROM td_free_time_state f
 JOIN LATERAL (SELECT string_agg(o.code||' · '||c.company,', ' ORDER BY o.code) AS summary FROM td_batch_orders bo JOIN orders o ON o.id=bo.order_id JOIN customers c ON c.id=o.customer_id WHERE bo.batch_id=f.batch_id) g ON true`

const transportList = `
WITH grouped AS (
 SELECT l.batch_id,string_agg(o.code||' · '||c.company||' · '||l.quantity||' '||p.unit,', ' ORDER BY o.code) AS summary,
            jsonb_agg(jsonb_build_object('orderId',o.id,'order',o.code,'customer',c.company,'product',p.name_zh,'quantity',l.quantity,'shipmentId',l.shipment_id) ORDER BY o.code) AS lines
 FROM td_batch_orders l JOIN orders o ON o.id=l.order_id JOIN customers c ON c.id=o.customer_id JOIN products p ON p.id=o.product_id GROUP BY l.batch_id
), records AS (
 SELECT id,'rate'::text AS kind,carrier||' · '||origin||' → '||destination AS title,scope||' · '||mode||' · '||cargo||' · '||unit AS summary,
 CASE WHEN expires<CURRENT_DATE THEN '已过期' ELSE '有效' END AS status,created_at AS created,
 to_jsonb(r) || jsonb_build_object('totalCny',round((amount+surcharge)*fx,2)) AS detail FROM td_rates r
 UNION ALL
 SELECT b.id,'batch',b.reference,g.summary,CASE WHEN b.cancelled THEN '已取消' ELSE '已建批次' END,b.created_at,
 to_jsonb(b)||jsonb_build_object('lines',g.lines) FROM td_batches b JOIN grouped g ON g.batch_id=b.id
 UNION ALL
 SELECT s.id,'legacyShipment',s.tracking_no,o.code||' · '||c.company,CASE s.status WHEN 'delivered' THEN '已签收' WHEN 'booked' THEN '已订舱' WHEN 'exception' THEN '运输异常' ELSE '运输中' END,s.created_at,
 jsonb_build_object('carrier',s.carrier,'origin',s.origin,'destination',s.destination,'quantity',s.quantity,'order',o.code,'customer',c.company,'product',p.name_zh,'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('location',e.location,'at',e.occurred_at,'node',e.status) ORDER BY e.occurred_at),'[]') FROM shipment_events e WHERE e.shipment_id=s.id))
 FROM shipments s JOIN orders o ON o.id=s.order_id JOIN customers c ON c.id=o.customer_id JOIN products p ON p.id=o.product_id WHERE NOT EXISTS(SELECT 1 FROM td_batch_orders bo WHERE bo.shipment_id=s.id)
 UNION ALL
 SELECT l.id,l.kind,l.title,b.reference||' · '||g.summary,
 CASE WHEN b.cancelled THEN '批次已取消' WHEN l.done THEN '已处理' WHEN l.due_at<now() THEN '已逾期' WHEN l.due_at<=now()+interval '48 hours' THEN '即将到期' WHEN l.due_at IS NOT NULL THEN '待跟进' ELSE '已登记' END,l.created_at,
 l.detail||jsonb_build_object('batch',b.reference,'owner',l.owner,'eventAt',l.event_at,'dueAt',l.due_at,'result',l.result,'history',
 (SELECT coalesce(jsonb_agg(jsonb_build_object('action',act.action,'note',act.note,'at',act.created_at,'due',act.due_at) ORDER BY act.created_at),'[]') FROM td_log_actions act WHERE act.log_id=l.id))
 FROM td_logs l JOIN td_batches b ON b.id=l.batch_id JOIN grouped g ON g.batch_id=b.id
 UNION ALL ` + freeTimeRecords + `
)
SELECT coalesce(jsonb_agg(to_jsonb(records) ORDER BY created DESC,id),'[]') FROM records`

const financeList = `
WITH plans AS (
 SELECT p.*,o.code AS order_code,c.company,o.currency,p.amount-coalesce((SELECT sum(a.amount) FROM td_allocations a WHERE a.plan_id=p.id),0) AS balance
 FROM td_plans p JOIN orders o ON o.id=p.order_id JOIN customers c ON c.id=o.customer_id
), receipts AS (
 SELECT r.*,r.amount-coalesce((SELECT sum(a.source_amount) FROM td_allocations a WHERE a.receipt_id=r.id),0) AS balance FROM td_receipts r
), records AS (
 SELECT p.id,'plan'::text AS kind,p.invoice||' · '||p.title AS title,p.order_code||' · '||p.company AS summary,
 CASE WHEN p.balance=0 THEN '已核销' WHEN p.due<CURRENT_DATE THEN '已逾期' WHEN p.balance<p.amount THEN '部分核销' ELSE '待收款' END AS status,p.created_at AS created,
 to_jsonb(p)||jsonb_build_object('contract', (SELECT jsonb_build_object('orderTotal',cc.order_total,'paidAtCreation',cc.paid_at_creation,'terms',cc.terms,'ratio',cc.configuration->'ratio') FROM td_contract_plans cc WHERE cc.id=p.contract_id),'overdueDays',CASE WHEN p.balance>0 THEN greatest(CURRENT_DATE-p.due,0) ELSE 0 END,
 'history',(SELECT coalesce(jsonb_agg(jsonb_build_object('kind',n.kind,'note',n.note,'reviewer',n.reviewer,'due',n.due,'at',n.created_at) ORDER BY n.created_at),'[]') FROM td_plan_notes n WHERE n.plan_id=p.id)) AS detail FROM plans p
 UNION ALL SELECT r.id,'receipt',r.reference,r.account||' · '||r.payer,
 CASE WHEN r.status='refund' THEN '退款待核对' WHEN r.status='advice' THEN '待确认到账' WHEN r.balance=0 THEN '已核销' WHEN r.balance<r.amount THEN '部分核销' ELSE '未认款' END,r.created_at,to_jsonb(r) FROM receipts r
 UNION ALL SELECT pay.id,'legacyPayment',pay.reference,o.code||' · '||c.company,'订单已收',pay.created_at,jsonb_build_object('amount',pay.amount,'currency',pay.currency,'order',o.code,'customer',c.company,'reference',pay.reference)
 FROM payments pay JOIN orders o ON o.id=pay.order_id JOIN customers c ON c.id=o.customer_id WHERE NOT EXISTS(SELECT 1 FROM td_allocations a WHERE a.payment_id=pay.id)
 UNION ALL SELECT a.id,'allocation',r.reference||' → '||p.invoice,p.order_code||' · '||p.company,'已核销',a.created_at,
 to_jsonb(a)||jsonb_build_object('currency',p.currency,'sourceCurrency',r.currency,'order',p.order_code,'invoice',p.invoice,'reference',r.reference)
 FROM td_allocations a JOIN receipts r ON a.receipt_id=r.id JOIN plans p ON a.plan_id=p.id
 UNION ALL SELECT d.id,'difference',d.category||' · '||d.owner,concat_ws(' · ',r.reference,p.invoice),
 CASE WHEN d.result='' THEN '待处理' ELSE '已处理' END,d.created_at,to_jsonb(d) FROM td_differences d LEFT JOIN receipts r ON r.id=d.receipt_id LEFT JOIN plans p ON p.id=d.plan_id
 UNION ALL ` + freeTimeRecords + `
)
SELECT coalesce(jsonb_agg(to_jsonb(records) ORDER BY created DESC,id),'[]') FROM records`
