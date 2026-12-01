ALTER TABLE td_allocations DROP CONSTRAINT td_allocations_receipt_id_plan_id_key;
ALTER TABLE td_allocations ADD COLUMN request_key text;
UPDATE td_allocations SET request_key='legacy:'||plan_id;
ALTER TABLE td_allocations ALTER COLUMN request_key SET NOT NULL;
ALTER TABLE td_allocations ADD UNIQUE(receipt_id, request_key);
CREATE TABLE td_contract_plans (
  id text PRIMARY KEY, order_id text NOT NULL UNIQUE REFERENCES orders, configuration jsonb NOT NULL,
  order_total numeric(24,2) NOT NULL, paid_at_creation numeric(24,2) NOT NULL, terms text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE td_plans ADD COLUMN contract_id text REFERENCES td_contract_plans;
