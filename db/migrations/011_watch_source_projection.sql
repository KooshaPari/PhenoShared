-- Explicit trusted context bindings; never inferred from the newest variant row.
ALTER TABLE basket_v1.observation ADD COLUMN region text
 CHECK(region IS NULL OR char_length(region) BETWEEN 1 AND 64);
ALTER TABLE basket_v1.capture ADD COLUMN resolved_canonical_url text
 CHECK(resolved_canonical_url IS NULL OR char_length(resolved_canonical_url)<=2048);
CREATE TABLE basket_v1.watch_source_context (
 watch_id uuid PRIMARY KEY, owner_id uuid NOT NULL,
 local_variant_id uuid NOT NULL REFERENCES basket_v1.retailer_variant,
 context_fingerprint text NOT NULL CHECK(char_length(context_fingerprint) BETWEEN 1 AND 512),
 audience text NOT NULL CHECK(audience IN ('public','private')),
 region text NOT NULL CHECK(char_length(region) BETWEEN 1 AND 64),
 currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 FOREIGN KEY(watch_id,owner_id) REFERENCES basket_v1.watch(id,owner_id) ON DELETE CASCADE
);
ALTER TABLE basket_v1.watch_source_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.watch_source_context FORCE ROW LEVEL SECURITY;
CREATE POLICY bound_owner ON basket_v1.watch_source_context
 USING(owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
REVOKE ALL ON basket_v1.watch_source_context FROM PUBLIC,basket_api;
CREATE FUNCTION basket_v1.read_owned_watch_source(p_watch uuid)
RETURNS TABLE(source_retailer_id uuid,source_price_minor bigint,source_currency text,
 source_observed_at timestamptz,source_next_check_at timestamptz,
 source_failures integer,source_projection_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
DECLARE owned record; accepted record; due timestamptz; failures integer:=0;
BEGIN
 SELECT w.*,b.context_fingerprint,b.audience,b.region,b.currency AS bound_currency,v.retailer_id
 INTO owned FROM basket_v1.watch w
 JOIN basket_v1.capture c ON c.id=w.capture_id AND c.owner_id=w.owner_id
 JOIN basket_v1.watch_source_context b ON b.watch_id=w.id AND b.owner_id=w.owner_id AND b.local_variant_id=w.local_variant_id
 JOIN basket_v1.retailer_variant v ON v.id=w.local_variant_id
 WHERE w.id=p_watch AND w.owner_id=nullif(current_setting('app.user_id',true),'')::uuid
 AND w.lifecycle<>'deleted' AND w.tracking='confirmed' AND c.status='resolved'
 AND c.local_variant_id=w.local_variant_id AND w.currency=b.currency;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT o.* INTO accepted FROM basket_v1.observation o
 JOIN basket_v1.source_policy p ON p.id=o.policy_id AND p.retailer_id=owned.retailer_id
 WHERE o.local_variant_id=owned.local_variant_id AND o.context_fingerprint=owned.context_fingerprint
 AND o.audience=owned.audience AND o.region=owned.region
 AND (o.audience='public' AND o.owner_id IS NULL OR o.audience='private' AND o.owner_id=owned.owner_id)
 AND o.decision='accepted' AND o.variant_confirmed AND o.quality_class IN ('high','medium')
 AND o.price_minor IS NOT NULL AND o.currency=owned.bound_currency
 AND o.observed_at<=statement_timestamp()
 ORDER BY o.observed_at DESC,o.received_at DESC,o.id DESC LIMIT 1;
 IF owned.audience='public' THEN
  SELECT coalesce(h.consecutive_failures,0) INTO failures FROM basket_v1.source_health h WHERE h.local_variant_id=owned.local_variant_id;
 END IF;
 -- Worker scope columns are additive007; core-only installs must still work.
 IF to_regclass('basket_v1.source_runtime') IS NOT NULL AND owned.lifecycle='active' THEN
  SELECT min(x.due_at) INTO due FROM basket_v1.check_window x
  JOIN basket_v1.source_policy p ON p.id=x.policy_id AND p.retailer_id=owned.retailer_id
  JOIN basket_v1.source_runtime r ON r.retailer_id=p.retailer_id AND r.region=owned.region
  WHERE x.local_variant_id=owned.local_variant_id AND x.context_fingerprint=owned.context_fingerprint
  AND x.audience=owned.audience AND (x.audience='public' AND x.owner_id IS NULL OR x.audience='private' AND x.owner_id=owned.owner_id)
  AND x.status IN ('due','leased') AND r.enabled AND r.access<>'denied'
  AND (p.expires_at IS NULL OR p.expires_at>statement_timestamp());
 END IF;
 RETURN QUERY SELECT owned.retailer_id,accepted.price_minor,accepted.currency::text,
  accepted.observed_at,due,coalesce(failures,0),statement_timestamp();
END $$;
REVOKE ALL ON FUNCTION basket_v1.read_owned_watch_source(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.read_owned_watch_source(uuid) TO basket_api;
