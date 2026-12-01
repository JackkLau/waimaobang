CREATE TABLE sales_records (
  id text PRIMARY KEY,
  kind text NOT NULL,
  customer_id text REFERENCES customers,
  product_id text REFERENCES products,
  inquiry_id text REFERENCES inquiries,
  quote_id text REFERENCES quotes,
  parent_id text REFERENCES sales_records,
  attrs jsonb NOT NULL DEFAULT '{}',
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sales_records_related ON sales_records(kind,customer_id,product_id);
CREATE INDEX sales_records_quotes ON sales_records(quote_id,kind);
CREATE TABLE sales_history (
  id bigserial PRIMARY KEY, record_id text NOT NULL REFERENCES sales_records,
  revision integer NOT NULL, snapshot jsonb NOT NULL, saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(record_id,revision)
);
CREATE TABLE sales_customer_alias (
  alias_id text PRIMARY KEY REFERENCES customers, canonical_id text NOT NULL REFERENCES customers,
  reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK(alias_id<>canonical_id)
);
CREATE TABLE sales_inquiry_details (
  inquiry_id text PRIMARY KEY REFERENCES inquiries, destination text NOT NULL, language text NOT NULL,
  source_page text NOT NULL, filename text NOT NULL DEFAULT '', file_id text NOT NULL DEFAULT ''
);
CREATE TABLE sales_order_archive(order_id text PRIMARY KEY REFERENCES orders, snapshot jsonb NOT NULL);
CREATE FUNCTION sales_order_freeze() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE accepted jsonb; chosen jsonb;
BEGIN
  SELECT to_jsonb(s) INTO chosen FROM sales_records s WHERE quote_id=NEW.quote_id AND kind='quoteVersion' ORDER BY updated_at DESC,id DESC LIMIT 1;
  IF chosen IS NOT NULL THEN
    SELECT to_jsonb(s) INTO accepted FROM sales_records s WHERE kind='confirmation' AND parent_id=chosen->>'id';
    IF accepted IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514', MESSAGE='当前报价版本尚未收到客户确认'; END IF;
  END IF;
  INSERT INTO sales_order_archive(order_id,snapshot)
    SELECT NEW.id, jsonb_build_object('order',to_jsonb(NEW),'product',to_jsonb(p),'quote',to_jsonb(q),
      'origin','成交时冻结','version',chosen,'confirmation',accepted,
      'specifications',COALESCE((SELECT jsonb_agg(s.attrs ORDER BY s.updated_at DESC) FROM sales_records s WHERE s.kind='spec' AND s.product_id=NEW.product_id),'[]'::jsonb))
    FROM products p, quotes q WHERE p.id=NEW.product_id AND q.id=NEW.quote_id;
  RETURN NEW;
END $$;
CREATE TRIGGER sales_order_archive_created AFTER INSERT ON orders FOR EACH ROW EXECUTE FUNCTION sales_order_freeze();
CREATE TABLE sales_contact_merges(archived_id text PRIMARY KEY REFERENCES sales_records, keeper_id text NOT NULL REFERENCES sales_records, merged_at timestamptz NOT NULL DEFAULT now());
CREATE VIEW sales_record_list AS SELECT id,kind,customer_id AS "customerId",product_id AS "productId",
 inquiry_id AS "inquiryId",quote_id AS "quoteId",parent_id AS "parentId",attrs,revision,updated_at AS "updatedAt" FROM sales_records r WHERE NOT EXISTS(SELECT 1 FROM sales_contact_merges m WHERE m.archived_id=r.id);
CREATE UNIQUE INDEX sales_confirm_version ON sales_records(parent_id) WHERE kind='confirmation';
CREATE UNIQUE INDEX sales_contact_email ON sales_records(customer_id,lower(attrs->>'email')) WHERE kind='contact';
CREATE UNIQUE INDEX sales_quote_version ON sales_records(quote_id,(attrs->>'version')) WHERE kind='quoteVersion';
CREATE OR REPLACE VIEW workspace_customers AS
SELECT c.id, c.company, c.contact, c.email, c.country, c.created_at AS "createdAt",
 COALESCE((SELECT json_agg(json_build_object('text',n.text,'createdAt',n.created_at) ORDER BY n.created_at DESC,n.id) FROM customer_notes n WHERE n.customer_id=c.id),'[]'::json) AS notes
 FROM customers c WHERE NOT EXISTS (SELECT 1 FROM sales_customer_alias a WHERE a.alias_id=c.id);
CREATE FUNCTION sales_resolve_customer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.customer_id=COALESCE((SELECT canonical_id FROM sales_customer_alias WHERE alias_id=NEW.customer_id),NEW.customer_id);
 RETURN NEW;
END $$;
CREATE TRIGGER sales_follow_canonical BEFORE INSERT ON inquiries FOR EACH ROW EXECUTE FUNCTION sales_resolve_customer();
CREATE TRIGGER sales_notes_canonical BEFORE INSERT ON customer_notes FOR EACH ROW EXECUTE FUNCTION sales_resolve_customer();
CREATE TRIGGER sales_quotes_canonical BEFORE INSERT ON quotes FOR EACH ROW EXECUTE FUNCTION sales_resolve_customer();

INSERT INTO sales_order_archive(order_id,snapshot)
 SELECT o.id,jsonb_build_object('origin','历史订单迁移','note','订单数量、金额及关联报价来自原订单；商品名称和规格取迁移时资料，原始确认凭证未补录。',
   'order',to_jsonb(o),'quote',to_jsonb(q),'product',to_jsonb(p),'version',NULL,'confirmation',NULL)
 FROM orders o JOIN quotes q ON q.id=o.quote_id JOIN products p ON p.id=o.product_id
 ON CONFLICT(order_id) DO NOTHING;
CREATE TABLE sales_outreach_inquiries(
  outreach_id text PRIMARY KEY REFERENCES sales_records, inquiry_id text NOT NULL UNIQUE REFERENCES inquiries
);
CREATE UNIQUE INDEX sales_assignment_per_inquiry ON sales_records(inquiry_id) WHERE kind='assignment';
CREATE FUNCTION sales_auto_assign() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE country_name text;category_name text; rule jsonb; member text; assignee text; routed_id text;
BEGIN
 SELECT c.country,p.category INTO country_name,category_name FROM customers c,products p WHERE c.id=NEW.customer_id AND p.id=NEW.product_id;
 SELECT sr.attrs INTO rule FROM sales_records sr JOIN team_members u ON u.id=sr.attrs->>'ownerId' AND u.active AND u.role='sales'
 WHERE kind='routing' AND attrs->>'enabled'='启用'
 AND (COALESCE(attrs->>'market','')='' OR lower(attrs->>'market')=lower(country_name))
 AND (COALESCE(attrs->>'category','')='' OR lower(attrs->>'category')=lower(category_name))
 ORDER BY ((COALESCE(attrs->>'category','')<>'')::int+(COALESCE(attrs->>'market','')<>'')::int) DESC,sr.updated_at DESC,sr.id DESC LIMIT 1;
 IF rule IS NULL THEN RETURN NEW; END IF;
 INSERT INTO customer_owners(customer_id,member_id) VALUES(NEW.customer_id,rule->>'ownerId') ON CONFLICT(customer_id) DO NOTHING;
 SELECT u.id,u.display_name INTO member,assignee FROM customer_owners o JOIN team_members u ON u.id=o.member_id WHERE o.customer_id=NEW.customer_id;
 routed_id='route-'||NEW.id;
 INSERT INTO sales_records(id,kind,customer_id,product_id,inquiry_id,attrs) VALUES(routed_id,'assignment',NEW.customer_id,NEW.product_id,NEW.id,
 jsonb_build_object('owner',assignee,'ownerId',member,'state','待领取','deadline',to_char((NEW.created_at+make_interval(hours=>(rule->>'hours')::integer)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'source','询盘路由','market',country_name,'category',category_name,'assignedBy','系统派单','intent','','respondedAt','','reason','按规则匹配；有归属的客户沿用原业务员'));
 INSERT INTO sales_history(record_id,revision,snapshot) SELECT id,revision,to_jsonb(r) FROM sales_record_list r WHERE r.id=routed_id;
 RETURN NEW;
END $$;
CREATE TRIGGER sales_route_inquiry AFTER INSERT ON inquiries FOR EACH ROW EXECUTE FUNCTION sales_auto_assign();
