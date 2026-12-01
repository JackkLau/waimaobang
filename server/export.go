package main

import (
	"encoding/csv"
	"mime"
	"net/http"
	"strings"
)

type exportSpec struct {
	label   string
	columns []string
	query   string
}

var teamExports = map[string]exportSpec{
	"contacts": {"客户联系人", []string{"公司 / Company", "联系人 / Contact", "邮箱 / Email", "国家 / Market", "登记来源 / Source", "拒联日 / Opt-out", "电话 / Phone", "WhatsApp", "微信 / WeChat", "LinkedIn"}, `WITH contacts AS (
	 SELECT "customerId" AS customer_id,attrs FROM sales_record_list WHERE kind='contact'
	), recipients AS (
	 SELECT c.company,c.contact AS name,c.email,c.country,'客户档案' AS source,'' AS refused,'' AS phone,'' AS whatsapp,'' AS wechat,'' AS linkedin
	 FROM workspace_customers c WHERE NOT EXISTS(SELECT 1 FROM contacts r WHERE r.customer_id=c.id AND lower(r.attrs->>'email')=lower(c.email))
	 UNION ALL SELECT c.company,r.attrs->>'name',COALESCE(r.attrs->>'email',''),c.country,COALESCE(r.attrs->>'source',''),COALESCE(r.attrs->>'refusedAt',''),
	 COALESCE(r.attrs->>'phone',''),COALESCE(r.attrs->>'whatsapp',''),COALESCE(r.attrs->>'wechat',''),COALESCE(r.attrs->>'linkedin','')
	 FROM contacts r JOIN workspace_customers c ON c.id=r.customer_id
	), objections AS (SELECT lower(attrs->>'email') AS email,max(attrs->>'refusedAt') AS refused FROM contacts
	 WHERE COALESCE(attrs->>'email','')<>'' AND COALESCE(attrs->>'refusedAt','')<>'' GROUP BY lower(attrs->>'email'))
	 SELECT r.company,r.name,r.email,r.country,r.source,COALESCE(o.refused,r.refused),r.phone,r.whatsapp,r.wechat,r.linkedin
	 FROM recipients r LEFT JOIN objections o ON o.email=lower(r.email) ORDER BY r.company,r.name,r.email`},
	"costs":    {"供应成本版本", []string{"SKU", "供应商 / Supplier", "版本 / Version", "起订量 / MOQ", "单价 / Cost", "币种 / Currency", "生效日 / From", "失效日 / Until"}, `SELECT p.sku,r.attrs->>'supplier',r.attrs->>'version',r.attrs->>'minQty',r.attrs->>'unitCost',r.attrs->>'currency',r.attrs->>'validFrom',r.attrs->>'validUntil' FROM sales_records r JOIN products p ON p.id=r.product_id WHERE kind='supply' ORDER BY p.sku,r.updated_at DESC`},
	"payments": {"订单收款流水", []string{"订单 / Order", "客户 / Customer", "币种 / Currency", "金额 / Amount", "交易参考 / Reference", "登记日 / Posted"}, `SELECT o.code,c.company,p.currency,p.amount::text,p.reference,p.created_at::date::text FROM payments p JOIN orders o ON o.id=p.order_id JOIN customers c ON c.id=o.customer_id ORDER BY p.created_at DESC`},
}

func (a *app) exportCSV(w http.ResponseWriter, r *http.Request) {
	spec, ok := teamExports[r.PathValue("kind")]
	if !ok {
		respondError(w, 404, "导出类型不存在")
		return
	}
	rows, err := a.db.QueryContext(r.Context(), spec.query)
	if err != nil {
		fail(w, err)
		return
	}
	defer rows.Close()
	var out strings.Builder
	out.WriteRune('\ufeff')
	writer := csv.NewWriter(&out)
	writer.UseCRLF = true
	writer.Write(spec.columns)
	for rows.Next() {
		cells := make([]string, len(spec.columns))
		dest := make([]any, len(cells))
		for i := range cells {
			dest[i] = &cells[i]
		}
		if err := rows.Scan(dest...); err != nil {
			fail(w, err)
			return
		}
		for i, v := range cells {
			v = strings.TrimSpace(v)
			if len(v) > 0 && strings.ContainsAny(v[:1], "=+-@") {
				cells[i] = "'" + cells[i]
			}
		}
		if err := writer.Write(cells); err != nil {
			fail(w, err)
			return
		}
	}
	if err := rows.Err(); err != nil {
		fail(w, err)
		return
	}
	writer.Flush()
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": spec.label + ".csv"}))
	w.Write([]byte(out.String()))
}
