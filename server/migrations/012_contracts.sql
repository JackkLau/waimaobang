CREATE SEQUENCE contract_codes;
CREATE TABLE trade_contracts (
 id text PRIMARY KEY, code text NOT NULL UNIQUE, customer_id text NOT NULL REFERENCES customers,
 currency text NOT NULL, fingerprint text NOT NULL UNIQUE, buyer_reference text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE trade_contract_lines (
 contract_id text NOT NULL REFERENCES trade_contracts, position integer NOT NULL CHECK(position>0),
 order_id text NOT NULL UNIQUE REFERENCES orders, quote_id text NOT NULL UNIQUE REFERENCES quotes,
 product_id text NOT NULL REFERENCES products, evidence jsonb NOT NULL,
 PRIMARY KEY(contract_id,position), UNIQUE(contract_id,product_id)
);
CREATE TABLE contract_batches (
 id text PRIMARY KEY, contract_id text NOT NULL REFERENCES trade_contracts, reference text NOT NULL,
 invoice text NOT NULL, invoice_date date NOT NULL, seller text NOT NULL, buyer text NOT NULL,
 consignee text NOT NULL, carrier text NOT NULL, origin text NOT NULL, destination text NOT NULL, fingerprint text NOT NULL UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(contract_id,reference), UNIQUE(invoice)
);
CREATE TABLE contract_batch_lines (
 batch_id text NOT NULL REFERENCES contract_batches, packing_id text NOT NULL UNIQUE REFERENCES fulfillment_records,
 order_id text NOT NULL REFERENCES orders, sku text NOT NULL, name text NOT NULL, unit text NOT NULL,
 quantity integer NOT NULL CHECK(quantity>0), unit_price numeric(24,2) NOT NULL, amount numeric(24,2) NOT NULL,
 packing jsonb NOT NULL, packing_version integer NOT NULL, PRIMARY KEY(batch_id,packing_id)
);
CREATE VIEW trade_contract_lines_view AS SELECT l.contract_id AS "contractId",l.position,l.order_id AS "orderId",
 l.quote_id AS "quoteId",l.product_id AS "productId",l.evidence,l.evidence#>>'{product,sku}' AS sku,
 l.evidence#>>'{product,name_zh}' AS name,o.code,o.quantity,o.total,o.currency,o.status,
 COALESCE((SELECT sum(s.quantity) FROM shipments s WHERE s.order_id=o.id),0) AS shipped,
 COALESCE((SELECT sum(s.quantity) FROM shipments s WHERE s.order_id=o.id AND s.status='delivered'),0) AS delivered,
 COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.order_id=o.id),0) AS paid,
 COALESCE((SELECT json_agg(json_build_object('batch',r.fields->>'batch','quantity',(r.fields->>'quantity')::int,'dueDate',r.due_date,'status',r.status) ORDER BY r.due_date)
 FROM fulfillment_records r WHERE r.kind='schedule' AND r.order_id=o.id AND r.status<>'已取消'),'[]') AS plans
 FROM trade_contract_lines l JOIN orders o ON o.id=l.order_id;
CREATE VIEW trade_contracts_view AS SELECT c.id,c.code,c.customer_id AS "customerId",c.currency,c.buyer_reference AS "buyerReference",
 c.created_at AS "createdAt",COALESCE((SELECT sum(o.total) FROM trade_contract_lines l JOIN orders o ON o.id=l.order_id WHERE l.contract_id=c.id),0) AS total,
 (SELECT json_agg(row_to_json(v) ORDER BY v.position) FROM trade_contract_lines_view v WHERE v."contractId"=c.id) AS lines FROM trade_contracts c;

CREATE FUNCTION contract_scoped_document(x jsonb, member_role text) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE WHEN member_role IN ('admin','sales_lead') THEN x ELSE jsonb_set(x,'{lines}',(
   SELECT jsonb_agg(jsonb_set(line,'{evidence}',jsonb_strip_nulls(jsonb_build_object(
     'origin',line#>'{evidence,origin}','verified',coalesce((line#>'{evidence,confirmation}')<>'null'::jsonb,false),
     'recordedAt',line#>'{evidence,confirmation,recordedAt}'))) ORDER BY ord)
   FROM jsonb_array_elements(x->'lines') WITH ORDINALITY parts(line,ord))) END;
$$;
CREATE VIEW packing_consignee AS SELECT f.id, NULLIF(trim(f.fields->>'consignee'),'') AS declared, bill.party AS bill_party,
 COALESCE(NULLIF(trim(f.fields->>'consignee'),''),bill.party,'') AS consignee
 FROM fulfillment_records f LEFT JOIN LATERAL (
   SELECT NULLIF(trim(b.fields->>'consignee'),'') AS party FROM fulfillment_records b
   WHERE b.kind='bill' AND b.shipment_id=f.shipment_id AND b.order_id=f.order_id
   ORDER BY b.updated_at DESC,b.id LIMIT 1) bill ON true WHERE f.kind='packing';
