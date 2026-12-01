ALTER TABLE customer_notes ADD COLUMN acquisition_channel text;

CREATE OR REPLACE VIEW workspace_customers AS
SELECT c.id, c.company, c.contact, c.email, c.country, c.created_at AS "createdAt",
       COALESCE((
           SELECT json_agg(jsonb_strip_nulls(jsonb_build_object(
               'text', n.text, 'createdAt', n.created_at, 'acquisitionChannel', n.acquisition_channel
           )) ORDER BY n.created_at DESC, n.id)
           FROM customer_notes n WHERE n.customer_id=c.id
       ), '[]'::json) AS notes
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM sales_customer_alias a WHERE a.alias_id=c.id);
