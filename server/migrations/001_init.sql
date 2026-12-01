CREATE TABLE products (
  id text PRIMARY KEY,
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  name_zh text NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  image text NOT NULL,
  moq integer NOT NULL CHECK (moq > 0),
  unit text NOT NULL,
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  currency text NOT NULL,
  display_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE customers (
  id text PRIMARY KEY,
  company text NOT NULL,
  contact text NOT NULL,
  email text NOT NULL,
  country text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customers_email ON customers (lower(email));
CREATE TABLE customer_notes (
  id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_notes_customer ON customer_notes (customer_id, created_at);
CREATE TABLE inquiries (
  id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers,
  product_id text NOT NULL REFERENCES products,
  quantity integer NOT NULL CHECK (quantity > 0),
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE quotes (
  id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES customers,
  inquiry_id text REFERENCES inquiries,
  product_id text NOT NULL REFERENCES products,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price > 0),
  currency text NOT NULL,
  terms text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE order_code_seq START 1001;
CREATE TABLE orders (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  customer_id text NOT NULL REFERENCES customers,
  quote_id text NOT NULL UNIQUE REFERENCES quotes,
  product_id text NOT NULL REFERENCES products,
  quantity integer NOT NULL CHECK (quantity > 0),
  total numeric(24,2) NOT NULL CHECK (total > 0),
  currency text NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE shipments (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders,
  tracking_no text NOT NULL,
  carrier text NOT NULL,
  origin text NOT NULL,
  destination text NOT NULL,
  status text NOT NULL DEFAULT 'booked',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(carrier, tracking_no)
);
CREATE TABLE shipment_events (
  id text PRIMARY KEY,
  shipment_id text NOT NULL REFERENCES shipments,
  status text NOT NULL,
  location text NOT NULL,
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shipment_id,status,location,occurred_at)
);
CREATE INDEX shipment_events_shipment ON shipment_events (shipment_id, occurred_at);
CREATE TABLE payments (
  id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders,
  amount numeric(20,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL,
  reference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(order_id, reference)
);
CREATE TABLE activities (
  id text PRIMARY KEY,
  kind text NOT NULL,
  title text NOT NULL,
  detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
