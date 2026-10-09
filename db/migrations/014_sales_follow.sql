-- Qualified sales are independent public/private source assertions, never item prices.
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_sales_worker') THEN
 CREATE ROLE basket_sales_worker NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
 END IF; END $$;
ALTER TABLE basket_v1.retailer_offer ADD COLUMN verified boolean NOT NULL DEFAULT false;
ALTER TABLE basket_v1.retailer_offer ADD COLUMN major boolean NOT NULL DEFAULT false;
ALTER TABLE basket_v1.retailer_offer ADD COLUMN applicability text NOT NULL DEFAULT 'unknown' CHECK(applicability IN ('unknown','qualified','not_applicable'));
ALTER TABLE basket_v1.retailer_offer ADD COLUMN audience text NOT NULL DEFAULT 'public' CHECK(audience IN ('public','private'));
ALTER TABLE basket_v1.retailer_offer ADD COLUMN owner_id uuid REFERENCES basket_v1.account;
ALTER TABLE basket_v1.retailer_offer ADD COLUMN region text NOT NULL DEFAULT 'unknown';
ALTER TABLE basket_v1.retailer_offer ADD COLUMN context_fingerprint text NOT NULL DEFAULT 'unknown';
ALTER TABLE basket_v1.retailer_offer ADD COLUMN version bigint NOT NULL DEFAULT 1;
-- Null legacy provenance remains unqualified; only current receipt hash can qualify current terms.
ALTER TABLE basket_v1.retailer_offer ADD COLUMN current_assertion_fingerprint text;
ALTER TABLE basket_v1.retailer_offer ADD CONSTRAINT private_sale_owner CHECK((audience='private' AND owner_id IS NOT NULL) OR (audience='public' AND owner_id IS NULL));
ALTER TABLE basket_v1.retailer_offer DROP CONSTRAINT retailer_offer_retailer_id_logical_event_key_key;
CREATE UNIQUE INDEX sale_context_identity ON basket_v1.retailer_offer(retailer_id,logical_event_key,context_fingerprint,audience,owner_id) NULLS NOT DISTINCT;
ALTER TABLE basket_v1.offer_source_assertion ADD COLUMN request_fingerprint text;
ALTER TABLE basket_v1.retailer_offer ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.retailer_offer FORCE ROW LEVEL SECURITY;
CREATE POLICY sales_visible ON basket_v1.retailer_offer TO basket_api,basket_sales_worker
 USING(audience='public' OR owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(audience='public' OR owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
GRANT USAGE ON SCHEMA basket_v1 TO basket_sales_worker;
GRANT SELECT ON basket_v1.retailer,basket_v1.source_policy,basket_v1.source_control,basket_v1.account,basket_v1.retailer_follow TO basket_sales_worker;
GRANT SELECT,INSERT,UPDATE ON basket_v1.retailer_offer TO basket_sales_worker;
GRANT SELECT,INSERT ON basket_v1.offer_source_assertion TO basket_sales_worker;
GRANT SELECT ON basket_v1.retailer_offer TO basket_api;
GRANT SELECT,INSERT,UPDATE ON basket_v1.retailer_follow TO basket_api;
CREATE POLICY sales_owner_follow ON basket_v1.retailer_follow TO basket_sales_worker
 USING(owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_worker') THEN
 GRANT basket_sales_worker TO basket_worker; END IF; END $$;
ALTER TABLE basket_v1.offer_source_assertion ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.offer_source_assertion FORCE ROW LEVEL SECURITY;
CREATE POLICY sales_assertion_scope ON basket_v1.offer_source_assertion TO basket_sales_worker
 USING(EXISTS(SELECT 1 FROM basket_v1.retailer_offer o WHERE o.id=retailer_offer_id))
 WITH CHECK(EXISTS(SELECT 1 FROM basket_v1.retailer_offer o WHERE o.id=retailer_offer_id));
CREATE FUNCTION basket_v1.read_owned_sales(p_retailer uuid,p_cursor uuid,p_limit integer)
 RETURNS TABLE(id uuid,retailer_id uuid,title text,original_terms text,start_at timestamptz,end_at timestamptz,
 last_verified_at timestamptz,verified boolean,destination_ref text,attribution_effect text,source_ref text,policy_authorized boolean,policy_expires_at timestamptz)
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
 SELECT o.id,o.retailer_id,o.title,o.original_terms,o.start_at,o.end_at,o.last_verified_at,o.verified,
 o.destination_ref,o.attribution_effect,s.source_id,
 (p.retailer_id=o.retailer_id AND p.methods ? (s.payload->>'method')
 AND (p.permitted_uses ? 'retailer_offers' OR s.payload->>'method'='test_fixture' AND p.permitted_uses ? 'isolated_test')
 AND NOT EXISTS(SELECT 1 FROM basket_v1.source_control c WHERE c.retailer_id=o.retailer_id AND c.capability='sale' AND c.paused)),p.expires_at
 FROM basket_v1.retailer_offer o
 JOIN LATERAL(SELECT a.source_id,a.policy_id,a.payload FROM basket_v1.offer_source_assertion a WHERE a.retailer_offer_id=o.id AND a.request_fingerprint=o.current_assertion_fingerprint ORDER BY a.id LIMIT 1)s ON true
 LEFT JOIN basket_v1.source_policy p ON p.id=s.policy_id
 WHERE nullif(current_setting('app.user_id',true),'')::uuid IS NOT NULL AND o.retailer_id=p_retailer
 AND (p_cursor IS NULL OR o.id>p_cursor) AND (o.audience='public' OR o.owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 ORDER BY o.id LIMIT least(greatest(p_limit,1),101)
 $$;
REVOKE ALL ON FUNCTION basket_v1.read_owned_sales(uuid,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.read_owned_sales(uuid,uuid,integer) TO basket_api;
