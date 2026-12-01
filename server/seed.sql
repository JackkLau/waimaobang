INSERT INTO customers(id,company,contact,email,country,created_at) VALUES
('c-01','Northline Supply Co.','Avery Brooks','avery@northline.example','United States',now()-interval '155 days'),
('c-02','Fjord & Form','Ingrid Dahl','ingrid@fjordform.example','Norway',now()-interval '141 days'),
('c-03','Oakwell Trading','Oliver Reed','oliver@oakwell.example','United Kingdom',now()-interval '126 days'),
('c-04','Maison Aronde','Camille Laurent','camille@aronde.example','France',now()-interval '103 days'),
('c-05','Harbour Lane Goods','Mia Chen','mia@harbourlane.example','Australia',now()-interval '88 days'),
('c-06','Kita Living','Yui Sato','yui@kitaliving.example','Japan',now()-interval '73 days'),
('c-07','Linden Hauswaren','Jonas Weber','jonas@linden.example','Germany',now()-interval '63 days'),
('c-08','Maple Row Imports','Evan Martin','evan@maplerow.example','Canada',now()-interval '41 days'),
('c-09','Orla Casa','Ana Costa','ana@orlacasa.example','Brazil',now()-interval '23 days'),
('c-10','Sundry House','Chloe Tan','chloe@sundryhouse.example','Singapore',now()-interval '16 days'),
('c-11','Westkade Home','Noor Bakker','noor@westkade.example','Netherlands',now()-interval '92 days');

WITH sample(n,c,p,qty,days,blurb) AS (VALUES
  (1,'c-01','tumbler',2600,142,'Please quote our seasonal drinkware program.'),
  (2,'c-02','towels',1800,118,'Please confirm private-label packaging options.'),
  (3,'c-03','mug',3600,98,'We are restocking the stoneware collection.'),
  (4,'c-04','tote',3000,84,'Please quote two printed colorways for our stores.'),
  (5,'c-05','board',2400,71,'Can you engrave the reverse of each board?'),
  (6,'c-06','jar',4200,59,'Please confirm carton quantities for our warehouse.'),
  (7,'c-07','tumbler',3200,46,'We would like to repeat our brushed steel assortment.'),
  (8,'c-08','tote',4600,38,'Please share specifications and bulk pricing.'),
  (9,'c-01','mug',5200,31,'The next retail drop needs individual cartons.'),
  (10,'c-09','board',1800,21,'Please quote our first showroom shipment.'),
  (11,'c-11','jar',3200,17,'We are preparing a spring pantry range.'),
  (12,'c-10','towels',2600,14,'Please advise the lead time for a woven label.'),
  (13,'c-03','tote',2600,9,'Please send a quotation with our logo.'),
  (14,'c-04','jar',4200,7,'Could you offer samples of the pantry jar?'),
  (15,'c-06','board',1200,6,'Our buyer needs dimensions and pricing.'),
  (16,'c-07','mug',2400,4,'Please send a quotation for mixed colors.'),
  (17,'c-08','towels',1600,3,'Are gift boxes available on this order?'),
  (18,'c-09','tumbler',1600,2,'Could you quote satin colors for our launch?'),
  (19,'c-10','jar',3600,1,'We are interested in an initial pallet order.'),
  (20,'c-05','tote',2400,0,'Please share the latest available canvas weights.')
)
INSERT INTO inquiries(id,customer_id,product_id,quantity,message,status,created_at)
SELECT 'i-'||n,c,p,qty,blurb,CASE WHEN n<=12 THEN 'converted' WHEN n<=16 THEN 'quoted' ELSE 'new' END,
  now()-make_interval(days=>days)-interval '4 hours' FROM sample;

-- Offset from today so the demonstration remains useful after a fresh install.
WITH extra AS (
  SELECT n,
    (ARRAY['c-01','c-02','c-03','c-04','c-05','c-06','c-07','c-11'])[1+n%8] AS customer,
    (ARRAY['tumbler','tote','mug','board','towels','jar'])[1+(n*5)%6] AS product,
    CASE WHEN n%5<2 THEN 'converted' WHEN n%5=2 THEN 'quoted' ELSE 'new' END AS stage,
    CASE WHEN n>=65 THEN 30+(n*11+n/5)%29
      WHEN n%5<2 THEN 5+(n*11+n/4)%23
      WHEN n%5=2 THEN 2+(n*11+n/3)%27
      ELSE (n*13+n/4)%30 END AS age
  FROM generate_series(21,88) AS seq(n)
)
INSERT INTO inquiries(id,customer_id,product_id,quantity,message,status,created_at)
SELECT 'i-'||n,customer,product,800+(n*173)%2800,
  (ARRAY['Please confirm your best price and packing details.','Our buyer would like to review available colors.','Can you confirm available capacity for our next retail launch?','Please quote private-label packaging for this assortment.'])[1+n%4],
  stage,now()-make_interval(days=>age,hours=>n%15) FROM extra;

INSERT INTO quotes(id,customer_id,inquiry_id,product_id,quantity,unit_price,currency,terms,status,created_at)
SELECT 'q-'||split_part(i.id,'-',2),i.customer_id,i.id,i.product_id,i.quantity,p.price,p.currency,
  CASE WHEN i.id IN ('i-3','i-8','i-13') THEN 'CIF destination port · 30% deposit, 70% before shipment'
       ELSE 'FOB Shanghai · 30% deposit, 70% before shipment' END,
  CASE WHEN i.status='converted' THEN 'converted' ELSE 'draft' END,i.created_at+interval '1 day'
FROM inquiries i JOIN products p ON p.id=i.product_id WHERE i.status<>'new';

INSERT INTO orders(id,code,customer_id,quote_id,product_id,quantity,total,currency,status,created_at)
SELECT 'o-'||split_part(q.id,'-',2),'WMB-'||to_char(q.created_at,'YYMM')||'-'||lpad(split_part(q.id,'-',2),4,'0'),
  q.customer_id,q.id,q.product_id,q.quantity,q.quantity*q.unit_price,q.currency,
  CASE WHEN split_part(q.id,'-',2)::int<=6 THEN 'delivered' WHEN split_part(q.id,'-',2)::int<=9 THEN 'in_transit' ELSE 'confirmed' END,
  q.created_at+interval '2 days' FROM quotes q WHERE q.status='converted';

WITH routes(n,carrier,destination) AS (VALUES
  (1,'Maersk','Los Angeles'),(2,'Hapag-Lloyd','Oslo'),(3,'COSCO','Felixstowe'),
  (4,'CMA CGM','Le Havre'),(5,'ANL','Melbourne'),(6,'ONE','Yokohama'),
  (7,'Hapag-Lloyd','Hamburg'),(8,'Maersk','Vancouver'),(9,'COSCO','Los Angeles'),(10,'CMA CGM','Santos'),
  (11,'Maersk','Rotterdam'))
INSERT INTO shipments(id,order_id,tracking_no,carrier,origin,destination,status,created_at,quantity)
SELECT 's-'||r.n,o.id,'DEMO-'||lpad(r.n::text,7,'0'),r.carrier,
  CASE WHEN r.n=7 THEN 'Shenzhen' WHEN r.n=9 THEN 'Ningbo' ELSE 'Shanghai' END,r.destination,
  CASE WHEN r.n<=6 THEN 'delivered' WHEN r.n<=9 THEN 'in_transit' ELSE 'booked' END,
  CASE r.n WHEN 7 THEN now()-interval '8 days' WHEN 9 THEN now()-interval '7 days'
    WHEN 11 THEN now()-interval '2 days' ELSE o.created_at+interval '5 days' END,
  CASE WHEN r.n=10 THEN o.quantity/2 ELSE o.quantity END
FROM routes r JOIN orders o ON o.id='o-'||r.n;
INSERT INTO shipment_events(id,shipment_id,status,location,occurred_at)
SELECT id||'-1',id,'booked',origin,created_at FROM shipments
UNION ALL SELECT id||'-2',id,'in_transit',origin,created_at+interval '4 days' FROM shipments WHERE status<>'booked'
UNION ALL SELECT id||'-3',id,'delivered',destination,created_at+interval '24 days' FROM shipments WHERE status='delivered';
INSERT INTO payments(id,order_id,amount,currency,reference,created_at)
SELECT 'dep-'||o.id,o.id,round(o.total*0.30,2),o.currency,'DEP-'||o.code,o.created_at+interval '2 days' FROM orders o WHERE split_part(o.id,'-',2)::int<=11 OR (split_part(o.id,'-',2)::int>20 AND split_part(o.id,'-',2)::int%3=0)
UNION ALL SELECT 'bal-'||o.id,o.id,o.total-round(o.total*0.30,2),o.currency,'BAL-'||o.code,o.created_at+interval '24 days' FROM orders o WHERE split_part(o.id,'-',2)::int<=6;
INSERT INTO customer_notes(id,customer_id,text,created_at) VALUES
('note-1','c-02','Prefers natural colors and plastic-free packaging.',now()-interval '4 days'),
('note-2','c-07','Send revised samples ahead of the next buying meeting.',now()-interval '2 days'),
('note-3','c-10','Requested carton dimensions for last-mile delivery.',now()-interval '1 day');
INSERT INTO activities(id,kind,title,detail,created_at)
SELECT 'act-'||i.id,'inquiry','收到新询盘',c.company||' · '||p.name_zh,i.created_at FROM inquiries i JOIN customers c ON c.id=i.customer_id JOIN products p ON p.id=i.product_id
UNION ALL SELECT 'act-'||q.id,'quote','已创建报价',c.company||' · '||q.currency||' '||(q.quantity*q.unit_price),q.created_at FROM quotes q JOIN customers c ON c.id=q.customer_id
UNION ALL SELECT 'act-'||o.id,'order','订单已确认',c.company||' · '||o.code,o.created_at FROM orders o JOIN customers c ON c.id=o.customer_id
UNION ALL SELECT 'act-'||pay.id,'payment','已登记收款',o.code||' · '||pay.currency||' '||pay.amount,pay.created_at FROM payments pay JOIN orders o ON o.id=pay.order_id
UNION ALL SELECT 'act-'||e.id,'shipment','物流节点已更新',s.carrier||' · '||e.location,e.occurred_at FROM shipment_events e JOIN shipments s ON s.id=e.shipment_id;
