package main

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/lib/pq"
)

func (a *app) searchLinked(w http.ResponseWriter, r *http.Request) {
	term := strings.TrimSpace(r.URL.Query().Get("q"))
	if term == "" || len([]rune(term)) > 160 {
		writeJSON(w, 200, []any{})
		return
	}
	p := principalFor(r.Context())
	scope := r.URL.Query().Get("scope")
	if scope != "" && scope != "articles" && scope != "records" {
		respondError(w, 400, "检索范围无效")
		return
	}
	const query = `WITH allowed AS (SELECT c.id,c.company FROM customers c WHERE $2<>'sales' OR EXISTS(SELECT FROM customer_owners ow WHERE ow.customer_id=c.id AND ow.member_id=$3)), records AS (
 SELECT 'contracts' AS page,c.id,c.code AS title,a.company||' · '||c.buyer_reference AS detail FROM trade_contracts c JOIN allowed a ON a.id=c.customer_id
 UNION ALL SELECT 'transport',l.id,l.title,concat_ws(' · ',b.reference,l.detail->>'box',l.detail->>'seal',l.detail->>'master',l.detail->>'house',l.detail->>'tracking',l.detail->>'carton') FROM td_logs l JOIN td_batches b ON b.id=l.batch_id WHERE $2 IN ('admin','operations')
 UNION ALL SELECT 'transport',b.id,b.reference,b.carrier||' · '||b.origin||' → '||b.destination FROM td_batches b WHERE $2 IN ('admin','operations')
 UNION ALL SELECT CASE WHEN $2='finance' THEN 'finance' ELSE 'transport' END,p.id,c.container_no||' · '||c.leg||' '||p.category,concat_ws(' · ',b.reference,p.provider,p.owner) FROM td_free_times p JOIN td_containers c ON c.id=p.container_id JOIN td_batches b ON b.id=c.batch_id WHERE $2 IN ('admin','operations','finance')
 UNION ALL SELECT 'fulfillment',r.id,r.title,concat_ws(' · ',r.fields->>'number',r.fields->>'seal',r.fields->>'cartonNos',r.fields->>'batch') FROM fulfillment_records r WHERE r.kind IN ('bill','packing') AND $2 IN ('admin','operations')
 ), latest_articles AS (
 SELECT DISTINCT ON (a.id) a.* FROM team_articles a
 WHERE $4 <> 'records' AND (a.status='published' OR $2 IN ('admin','sales_lead'))
 ORDER BY a.id, a.revision DESC
 ), found AS (
 SELECT r.*, '' AS keywords, NULL::text AS supplier_id FROM records r WHERE $4 <> 'articles'
 UNION ALL SELECT 'library',a.id,a.title,concat_ws(' · ',a.stage,a.role_name,CASE WHEN a.status='draft' THEN '草稿' END),
 concat_ws(' ',a.market,a.sku,a.body,a.template,a.checklist),NULL FROM latest_articles a
 UNION ALL SELECT 'library',s.id,s.name,concat_ws(' · ',s.region,s.locality,s.primary_category,s.kind,s.products),concat_ws(' ','国内供应商 采购名录',s.contact_method),s.id
 FROM domestic_suppliers s WHERE $4 <> 'articles'
 )
 SELECT coalesce(json_agg(json_strip_nulls(row_to_json(v))),'[]') FROM (
 SELECT page,id,title,detail,supplier_id AS "supplierId" FROM found
 WHERE NOT EXISTS(SELECT FROM unnest($5::text[]) word WHERE strpos(lower(concat_ws(' ',id,title,detail,keywords)),lower(word))=0)
 ORDER BY CASE WHEN lower(id)=lower($1) OR lower(title)=lower($1) THEN 0
 WHEN strpos(lower(title),lower($1))>0 THEN 1 WHEN strpos(lower(detail),lower($1))>0 THEN 2 ELSE 3 END,title,id LIMIT 20) v`
	var raw json.RawMessage
	err := a.db.QueryRowContext(r.Context(), query, term, p.Role, p.ID, scope, pq.Array(strings.Fields(term))).Scan(&raw)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, raw)
}
