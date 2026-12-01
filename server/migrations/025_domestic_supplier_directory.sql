CREATE TABLE domestic_suppliers (
    id text PRIMARY KEY,
    region text NOT NULL,
    locality text NOT NULL,
    kind text NOT NULL CHECK (kind IN ('企业', '市场平台')),
    name text NOT NULL,
    products text NOT NULL,
    contact_url text NOT NULL CHECK (contact_url LIKE 'https://%'),
    source_url text NOT NULL CHECK (source_url LIKE 'https://%'),
    checked_on date NOT NULL,
    inquiry_note text NOT NULL,
    UNIQUE (region, name)
);
