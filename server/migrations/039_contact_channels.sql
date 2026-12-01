DROP INDEX sales_contact_email;
CREATE UNIQUE INDEX sales_contact_email ON sales_records(customer_id, lower(attrs->>'email'))
    WHERE kind='contact' AND COALESCE(attrs->>'email','')<>'';
