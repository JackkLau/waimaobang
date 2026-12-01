CREATE TABLE td_rates (
  id text PRIMARY KEY, carrier text NOT NULL, origin text NOT NULL, destination text NOT NULL,
  scope text NOT NULL, mode text NOT NULL, cargo text NOT NULL, unit text NOT NULL,
  amount numeric(18,2) NOT NULL CHECK(amount>=0), surcharge numeric(18,2) NOT NULL CHECK(surcharge>=0),
  currency text NOT NULL, fx numeric(20,8) NOT NULL CHECK(fx>0), expires date NOT NULL, evidence text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE td_batches (
  id text PRIMARY KEY, reference text NOT NULL, carrier text NOT NULL, origin text NOT NULL, destination text NOT NULL,
  expected date NOT NULL, rate_id text REFERENCES td_rates, rate_snapshot jsonb, cancelled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(carrier,reference)
);
CREATE TABLE td_batch_orders (
  batch_id text REFERENCES td_batches, order_id text REFERENCES orders, shipment_id text REFERENCES shipments ON DELETE SET NULL,
  quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(batch_id,order_id), UNIQUE(shipment_id)
);
CREATE TABLE td_logs (
  id text PRIMARY KEY, batch_id text REFERENCES td_batches, kind text NOT NULL, title text NOT NULL,
  owner text NOT NULL DEFAULT '', event_at timestamptz NOT NULL, due_at timestamptz, done boolean NOT NULL DEFAULT false,
  detail jsonb NOT NULL, result text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX td_logs_batch ON td_logs(batch_id,kind);
CREATE TABLE td_log_actions (
  id text PRIMARY KEY, log_id text NOT NULL REFERENCES td_logs, action text NOT NULL, note text NOT NULL, due_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE td_plans (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES orders, invoice text NOT NULL, title text NOT NULL,
  amount numeric(20,2) NOT NULL CHECK(amount>0), due date NOT NULL, trigger_basis text NOT NULL,
  owner text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id,invoice,title)
);
CREATE TABLE td_plan_notes (
  id text PRIMARY KEY, plan_id text NOT NULL REFERENCES td_plans, kind text NOT NULL, note text NOT NULL,
  due date, reviewer text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE td_receipts (
  id text PRIMARY KEY, account text NOT NULL, reference text NOT NULL, payer text NOT NULL,
  value_date date NOT NULL, amount numeric(20,2) NOT NULL CHECK(amount>0), currency text NOT NULL,
  fee numeric(18,2) NOT NULL CHECK(fee>=0), status text NOT NULL CHECK(status IN('advice','credited','refund')),
  evidence text NOT NULL, confirmed_evidence text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(account,reference)
);
CREATE TABLE td_allocations (
  id text PRIMARY KEY, receipt_id text NOT NULL REFERENCES td_receipts, plan_id text NOT NULL REFERENCES td_plans,
  payment_id text NOT NULL UNIQUE REFERENCES payments, source_amount numeric(20,2) NOT NULL CHECK(source_amount>0),
  amount numeric(20,2) NOT NULL CHECK(amount>0), fx numeric(20,8) NOT NULL CHECK(fx>0),
  reviewer text NOT NULL, basis text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(receipt_id,plan_id)
);
CREATE TABLE td_differences (
  id text PRIMARY KEY, receipt_id text REFERENCES td_receipts, plan_id text REFERENCES td_plans, category text NOT NULL,
  owner text NOT NULL, note text NOT NULL, result text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(receipt_id IS NOT NULL OR plan_id IS NOT NULL)
);
