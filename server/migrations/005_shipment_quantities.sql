ALTER TABLE shipments ADD COLUMN quantity integer;
ALTER TABLE shipments ADD COLUMN quantity_estimated boolean NOT NULL DEFAULT false;

-- Earlier shipments have no unit counts. Mark inferred values explicitly and give
-- the first shipments the remainder when the ordered units do not divide evenly.
WITH ranked AS (
  SELECT s.id, o.quantity AS ordered,
    count(*) OVER (PARTITION BY s.order_id) AS batches,
    row_number() OVER (PARTITION BY s.order_id ORDER BY s.created_at, s.id) AS position
  FROM shipments s JOIN orders o ON o.id=s.order_id
)
UPDATE shipments s SET quantity=greatest(1,
  ranked.ordered/ranked.batches + CASE WHEN ranked.position<=ranked.ordered%ranked.batches THEN 1 ELSE 0 END
), quantity_estimated=true FROM ranked WHERE ranked.id=s.id;

ALTER TABLE shipments ALTER COLUMN quantity SET NOT NULL;
ALTER TABLE shipments ADD CONSTRAINT shipment_quantity_positive CHECK(quantity>0);
CREATE INDEX shipments_order ON shipments(order_id);

CREATE OR REPLACE VIEW workspace_shipments AS
SELECT s.id, s.order_id AS "orderId", s.tracking_no AS "trackingNo", s.carrier, s.origin, s.destination, s.status, s.created_at AS "createdAt",
  COALESCE((SELECT json_agg(json_build_object('status',e.status,'location',e.location,'occurredAt',e.occurred_at) ORDER BY e.occurred_at DESC, e.created_at DESC, e.id)
            FROM shipment_events e WHERE e.shipment_id=s.id), '[]'::json) AS events,
  s.quantity, s.quantity_estimated AS "quantityEstimated"
FROM shipments s;

CREATE FUNCTION refresh_order_shipping_status(target text) RETURNS void LANGUAGE sql AS $$
  UPDATE orders o SET status=(
    SELECT CASE WHEN sum(s.quantity)=o.quantity AND bool_and(s.status='delivered') THEN 'delivered'
      WHEN bool_or(s.status<>'booked') THEN 'in_transit' ELSE 'confirmed' END
    FROM shipments s WHERE s.order_id=o.id
  ) WHERE o.id=target;
$$;
SELECT refresh_order_shipping_status(legacy.order_id) FROM (SELECT DISTINCT order_id FROM shipments) legacy;
