CREATE VIEW quote_handover AS
SELECT q.id,
 CASE WHEN v.id IS NULL THEN 'manual' WHEN c.id IS NULL THEN 'pending' ELSE 'accepted' END AS state
 FROM quotes q
 LEFT JOIN LATERAL (SELECT id FROM sales_records WHERE quote_id=q.id AND kind='quoteVersion' ORDER BY updated_at DESC,id DESC LIMIT 1) v ON true
 LEFT JOIN sales_records c ON c.parent_id=v.id AND c.kind='confirmation';
CREATE OR REPLACE VIEW workspace_quotes AS
SELECT q.id,q.customer_id AS "customerId",q.inquiry_id AS "inquiryId",q.product_id AS "productId",q.quantity,q.unit_price AS "unitPrice",q.currency,q.terms,q.status,q.created_at AS "createdAt",h.state AS "confirmationState"
FROM quotes q JOIN quote_handover h ON q.id=h.id;
