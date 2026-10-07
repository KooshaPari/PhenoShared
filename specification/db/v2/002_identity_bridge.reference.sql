-- Basket V2 additive identity bridge. NOT EXECUTED.
-- Requires reviewed V1 bootstrap, NOT the legacy full-target DDL.
-- Run only in Q-V2 or approved V2; no hidden V1 clustering.
BEGIN;
CREATE SCHEMA basket_v2;
CREATE TABLE basket_v2.product_model (
 id uuid PRIMARY KEY, brand text, model_key text NOT NULL, category_profile_version text NOT NULL,
 identity_attributes jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE basket_v2.canonical_variant (
 id uuid PRIMARY KEY, model_id uuid NOT NULL REFERENCES basket_v2.product_model,
 valid_configuration jsonb NOT NULL, variant_key text NOT NULL,
 UNIQUE(model_id,variant_key)
);
CREATE TABLE basket_v2.variant_assignment (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES basket_v1.retailer_variant,
 canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 valid_from timestamptz NOT NULL, valid_to timestamptz, evidence_refs jsonb NOT NULL,
 resolver_version text NOT NULL, decision_actor text NOT NULL, supersedes uuid,
 CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX one_current_assignment ON basket_v2.variant_assignment(local_variant_id)
 WHERE valid_to IS NULL;
CREATE TABLE basket_v2.matched_watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES basket_v1.account,
 local_watch_id uuid NOT NULL, canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 activation_at timestamptz NOT NULL, explicit_consent_ref text NOT NULL,
 baseline_evidence jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 FOREIGN KEY(local_watch_id,owner_id) REFERENCES basket_v1.watch(id,owner_id)
);
ALTER TABLE basket_v2.matched_watch ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v2.matched_watch FORCE ROW LEVEL SECURITY;
CREATE POLICY matched_owner ON basket_v2.matched_watch
 USING(owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v2 FROM PUBLIC;
COMMIT;
-- No UPDATE to basket_v1.observation/watch IDs. Rollback disables V2 dispatch and
-- drops/rebuilds V2 projections only after retaining assignment/audit evidence.
