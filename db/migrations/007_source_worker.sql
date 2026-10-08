-- Candidate source worker. Never granted to basket_api or an anonymous client.
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_source_worker') THEN CREATE ROLE basket_source_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS; END IF; END $$;
CREATE TABLE basket_v1.source_runtime (
 retailer_id uuid PRIMARY KEY REFERENCES basket_v1.retailer,
 enabled boolean NOT NULL DEFAULT false,
 access text NOT NULL DEFAULT 'denied' CHECK(access IN ('denied','allowed','allowed_test_only')),
 remaining_requests bigint NOT NULL DEFAULT 0 CHECK(remaining_requests>=0),
 region text NOT NULL DEFAULT 'US', state text NOT NULL DEFAULT 'blocked',
 version bigint NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE basket_v1.worker_operating_state (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 state text NOT NULL DEFAULT 'stopped', owner_id uuid REFERENCES basket_v1.account,
 live_sources boolean NOT NULL DEFAULT false
);
INSERT INTO basket_v1.worker_operating_state(singleton) VALUES(true);
ALTER TABLE basket_v1.check_window ADD COLUMN audience text NOT NULL DEFAULT 'public' CHECK(audience IN ('public','private'));
ALTER TABLE basket_v1.check_window ADD COLUMN owner_id uuid REFERENCES basket_v1.account;
ALTER TABLE basket_v1.check_window ADD CONSTRAINT private_window_owner CHECK(audience<>'private' OR owner_id IS NOT NULL);
-- NULL identifies legacy fixture evidence; replay against it fails closed. No reinterpretation/backfill.
ALTER TABLE basket_v1.observation ADD COLUMN request_fingerprint char(64) CHECK(request_fingerprint IS NULL OR request_fingerprint ~ '^[a-f0-9]{64}$');
ALTER TABLE basket_v1.observation ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.observation FORCE ROW LEVEL SECURITY;
CREATE POLICY source_observation_scope ON basket_v1.observation TO basket_source_worker
 USING(audience='public' OR owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(audience='public' OR owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
GRANT USAGE ON SCHEMA basket_v1 TO basket_source_worker;
GRANT SELECT ON basket_v1.retailer,basket_v1.retailer_product,basket_v1.retailer_variant,basket_v1.source_policy,basket_v1.source_control,basket_v1.operator_grant,basket_v1.watch TO basket_source_worker;
GRANT SELECT,INSERT ON basket_v1.observation TO basket_source_worker;
GRANT SELECT,INSERT,UPDATE ON basket_v1.source_health,basket_v1.source_runtime,basket_v1.worker_operating_state,basket_v1.check_window,basket_v1.check_attempt,basket_v1.operator_review_case TO basket_source_worker;
-- Correction audit uses a purpose-limited policy and role; shopper privileges unchanged.
CREATE POLICY source_correction_audit ON basket_v1.audit_event TO basket_source_worker
 USING(action='observation.corrected') WITH CHECK(action='observation.corrected' AND actor_id=nullif(current_setting('app.operator_id',true),'')::uuid);
GRANT SELECT,INSERT ON basket_v1.audit_event TO basket_source_worker;
