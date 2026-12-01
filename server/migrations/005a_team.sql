CREATE TABLE team_members (
  id text PRIMARY KEY, login text NOT NULL UNIQUE, display_name text NOT NULL,
  role text NOT NULL CHECK(role IN ('admin','sales_lead','sales','operations','finance')),
  secret_hash bytea NOT NULL, active boolean NOT NULL DEFAULT true
);
ALTER TABLE sessions ADD COLUMN member_id text REFERENCES team_members(id) ON DELETE CASCADE;
CREATE TABLE customer_owners (
  customer_id text PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  member_id text NOT NULL REFERENCES team_members(id)
);
CREATE TABLE team_audit (
  id bigserial PRIMARY KEY, actor text NOT NULL, method text NOT NULL, path text NOT NULL,
  status integer NOT NULL DEFAULT 0, happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE team_files (
  id text PRIMARY KEY, filename text NOT NULL, mime text NOT NULL, content bytea NOT NULL,
  owner_id text NOT NULL, audience text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE team_articles (
  id text NOT NULL, revision integer NOT NULL CHECK(revision>0), title text NOT NULL, stage text NOT NULL,
  role_name text NOT NULL, market text NOT NULL, sku text NOT NULL, source_url text NOT NULL,
  valid_until date, body text NOT NULL, template text NOT NULL, checklist text NOT NULL,
  status text NOT NULL CHECK(status IN ('draft','published')), editor text NOT NULL, reviewer text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(id,revision)
);
CREATE TABLE team_tasks (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES orders(id), article_id text NOT NULL,
  revision integer NOT NULL, position integer NOT NULL, title text NOT NULL, owner_name text NOT NULL,
  due_date date NOT NULL, done boolean NOT NULL DEFAULT false, UNIQUE(order_id,article_id,revision,position),
  FOREIGN KEY(article_id,revision) REFERENCES team_articles(id,revision)
);
CREATE TABLE team_sources (
  code text PRIMARY KEY, name text NOT NULL, category text NOT NULL, description text NOT NULL,
  access_method text NOT NULL, guidance text NOT NULL, url text NOT NULL, audience text NOT NULL DEFAULT 'team',
  owner_name text NOT NULL DEFAULT '', retain_days integer CHECK(retain_days>=0), review_on date,
  last_note text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now()
);
