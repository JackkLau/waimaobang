CREATE SEQUENCE product_display_order_seq OWNED BY products.display_order;
SELECT setval('product_display_order_seq',COALESCE(max(display_order),0)+1,false) FROM products;
ALTER TABLE products ALTER COLUMN display_order SET DEFAULT nextval('product_display_order_seq');
