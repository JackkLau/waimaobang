CREATE VIEW catalog_products AS
SELECT id, sku, name, name_zh AS "nameZh", category, description, image, moq, unit, price, currency FROM products;
CREATE VIEW workspace_customers AS
SELECT c.id, c.company, c.contact, c.email, c.country, c.created_at AS "createdAt",
  COALESCE((SELECT json_agg(json_build_object('text',n.text,'createdAt',n.created_at) ORDER BY n.created_at DESC, n.id)
            FROM customer_notes n WHERE n.customer_id=c.id), '[]'::json) AS notes
FROM customers c;
CREATE VIEW workspace_inquiries AS
SELECT id, customer_id AS "customerId", product_id AS "productId", quantity, message, status, created_at AS "createdAt" FROM inquiries;
CREATE VIEW workspace_quotes AS
SELECT id, customer_id AS "customerId", inquiry_id AS "inquiryId", product_id AS "productId", quantity, unit_price AS "unitPrice", currency, terms, status, created_at AS "createdAt" FROM quotes;
CREATE VIEW workspace_orders AS
SELECT id, code, customer_id AS "customerId", quote_id AS "quoteId", product_id AS "productId", quantity, total, currency, status, created_at AS "createdAt" FROM orders;
CREATE VIEW workspace_shipments AS
SELECT s.id, s.order_id AS "orderId", s.tracking_no AS "trackingNo", s.carrier, s.origin, s.destination, s.status, s.created_at AS "createdAt",
  COALESCE((SELECT json_agg(json_build_object('status',e.status,'location',e.location,'occurredAt',e.occurred_at) ORDER BY e.occurred_at DESC, e.created_at DESC, e.id)
            FROM shipment_events e WHERE e.shipment_id=s.id), '[]'::json) AS events
FROM shipments s;
CREATE VIEW workspace_payments AS
SELECT id, order_id AS "orderId", amount, currency, reference, created_at AS "createdAt" FROM payments;
CREATE VIEW workspace_activities AS
SELECT id, kind, title, detail, created_at AS "createdAt" FROM activities;
