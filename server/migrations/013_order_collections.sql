CREATE OR REPLACE VIEW workspace_orders AS
SELECT o.id,o.code,o.customer_id AS "customerId",o.quote_id AS "quoteId",o.product_id AS "productId",o.quantity,o.total,o.currency,o.status,o.created_at AS "createdAt",
 COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id=o.id),0) AS "paidTotal"
FROM orders o;
