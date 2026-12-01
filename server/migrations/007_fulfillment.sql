CREATE TABLE fulfillment_records (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK(kind IN ('classification','certificate','compliance','schedule','production','inspection','packing','documents','customs','bill','tax','claim')),
  product_id text NOT NULL REFERENCES products,
  order_id text REFERENCES orders,
  customer_id text REFERENCES customers,
  quote_id text REFERENCES quotes,
  shipment_id text REFERENCES shipments,
  related_id text REFERENCES fulfillment_records,
  owner text NOT NULL,
  title text NOT NULL,
  status text NOT NULL,
  due_date date,
  fields jsonb NOT NULL,
  attachments jsonb NOT NULL DEFAULT '[]',
  snapshot jsonb NOT NULL DEFAULT '{}',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fulfillment_order ON fulfillment_records(order_id,kind);
CREATE INDEX fulfillment_product ON fulfillment_records(product_id,kind);
CREATE INDEX fulfillment_shipment ON fulfillment_records(shipment_id,kind);
CREATE TABLE fulfillment_revisions (
  record_id text NOT NULL REFERENCES fulfillment_records,
  version integer NOT NULL,
  record jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(record_id,version)
);
CREATE VIEW fulfillment_view AS SELECT id,kind,product_id AS "productId",order_id AS "orderId",customer_id AS "customerId",
  quote_id AS "quoteId",shipment_id AS "shipmentId",related_id AS "relatedId", owner,title,status,due_date AS "dueDate",
  fields,attachments,snapshot,version,created_at AS "createdAt",updated_at AS "updatedAt" FROM fulfillment_records;

CREATE FUNCTION check_fulfillment_hold() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE buyer text; item text; qid text; oid text;
BEGIN
  IF TG_TABLE_NAME='quotes' THEN
    buyer:=NEW.customer_id; item:=NEW.product_id; qid:=NEW.id;
  ELSE
    oid:=NEW.order_id;
    SELECT customer_id,product_id,quote_id INTO buyer,item,qid FROM orders WHERE id=oid;
  END IF;
  IF EXISTS(SELECT 1 FROM fulfillment_records f WHERE f.kind='compliance' AND f.status='暂缓'
    AND f.customer_id=buyer AND f.product_id=item AND (f.order_id IS NULL OR f.order_id=oid)
    AND (f.quote_id IS NULL OR f.quote_id=qid)) THEN
    RAISE EXCEPTION '合规复核暂缓' USING ERRCODE='P4423';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fulfillment_hold_quote BEFORE INSERT ON quotes FOR EACH ROW EXECUTE FUNCTION check_fulfillment_hold();
CREATE TRIGGER fulfillment_hold_shipment BEFORE INSERT ON shipments FOR EACH ROW EXECUTE FUNCTION check_fulfillment_hold();
CREATE UNIQUE INDEX fulfillment_invoice_number ON fulfillment_records((upper(fields->>'invoice'))) WHERE kind='documents';
