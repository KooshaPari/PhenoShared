-- Basket V1 reference bootstrap. NOT EXECUTED OR MIGRATION-QUALIFIED.
-- Alternative to ../001_core.reference.sql, NOT its successor. Run only in a new
-- disposable qualification database after review. Application roles/grants, KMS,
-- auth/session setup, partitioning and online deployment remain implementation work.
BEGIN;
CREATE SCHEMA basket_v1;
SET search_path = basket_v1, public;
CREATE TABLE account (
 id uuid PRIMARY KEY, email_ciphertext bytea NOT NULL, timezone text NOT NULL,
 locale text NOT NULL DEFAULT 'en-US', version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 state text NOT NULL CHECK(state IN ('active','deleting','deleted')), created_at timestamptz NOT NULL
);
CREATE TABLE retailer (
 id uuid PRIMARY KEY, name text NOT NULL, candidate_domains jsonb NOT NULL,
 price_stock_status text NOT NULL CHECK(price_stock_status IN ('unassessed','supported','degraded','manual_only','blocked')),
 sale_status text NOT NULL, policy_version text, qualification_ref text, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE source_policy (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 version bigint NOT NULL CHECK(version>0), methods jsonb NOT NULL, permitted_uses jsonb NOT NULL,
 retention_days integer NOT NULL CHECK(retention_days>=0), expires_at timestamptz,
 authority_ref text NOT NULL, UNIQUE(retailer_id,version)
);
CREATE TABLE retailer_product (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 retailer_product_key text NOT NULL, canonical_url text NOT NULL, title text NOT NULL,
 brand text, identifier_assertions jsonb NOT NULL DEFAULT '[]', version bigint NOT NULL CHECK(version>0),
 UNIQUE(retailer_id,retailer_product_key), UNIQUE(id,retailer_id)
);
-- No global product key, GTIN uniqueness or cross-retailer identity assignment in V1.
CREATE TABLE retailer_variant (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL, product_id uuid NOT NULL,
 normalized_variant_key text NOT NULL, raw_selection jsonb NOT NULL,
 normalized_selection jsonb NOT NULL, variant_url text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(product_id,retailer_id) REFERENCES retailer_product(id,retailer_id),
 UNIQUE(product_id,normalized_variant_key), UNIQUE(id,retailer_id)
);
CREATE TABLE capture (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 original_url_ciphertext bytea NOT NULL, source_type text NOT NULL,
 sanitized_hops jsonb NOT NULL DEFAULT '[]', status text NOT NULL,
 selected_variant jsonb NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 manual_title text, failure_code text, version bigint NOT NULL CHECK(version>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id)
);
CREATE TABLE watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 capture_id uuid NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 rule jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 lifecycle text NOT NULL CHECK(lifecycle IN ('active','paused','archived','bought','not_interested','deleted')),
 tracking text NOT NULL CHECK(tracking IN ('confirmed','needs_confirmation','manual_only','removed')),
 baseline_minor bigint CHECK(baseline_minor>=0), alert_floor_minor bigint CHECK(alert_floor_minor>=0),
 currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), notes text,
 version bigint NOT NULL CHECK(version>0), created_at timestamptz NOT NULL,
 FOREIGN KEY(capture_id,owner_id) REFERENCES capture(id,owner_id), UNIQUE(id,owner_id),
 CHECK(tracking<>'confirmed' OR local_variant_id IS NOT NULL)
);
CREATE UNIQUE INDEX active_local_watch_unique ON watch(owner_id,local_variant_id)
 WHERE local_variant_id IS NOT NULL AND lifecycle IN ('active','paused');
CREATE TABLE check_window (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 context_fingerprint text NOT NULL, due_at timestamptz NOT NULL, deadline_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('due','leased','succeeded','failed','blocked','missed')),
 policy_id uuid NOT NULL REFERENCES source_policy, attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 UNIQUE(local_variant_id,context_fingerprint,due_at), CHECK(deadline_at>=due_at)
);
CREATE TABLE check_attempt (
 id uuid PRIMARY KEY, window_id uuid NOT NULL REFERENCES check_window,
 attempt_number integer NOT NULL CHECK(attempt_number>0), started_at timestamptz NOT NULL,
 completed_at timestamptz, method text NOT NULL, result text NOT NULL,
 error_code text, evidence_ref text, cost_units jsonb NOT NULL DEFAULT '{}',
 UNIQUE(window_id,attempt_number)
);
CREATE TABLE observation (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 window_id uuid REFERENCES check_window, attempt_id uuid REFERENCES check_attempt,
 observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
 price_minor bigint CHECK(price_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 stock text NOT NULL CHECK(stock IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
 method text NOT NULL, quality_class text NOT NULL CHECK(quality_class IN ('high','medium','low')),
 decision text NOT NULL CHECK(decision IN ('accepted','quarantined','rejected')),
 variant_confirmed boolean NOT NULL, context_fingerprint text NOT NULL,
 extractor_version text NOT NULL, policy_id uuid NOT NULL REFERENCES source_policy,
 audience text NOT NULL CHECK(audience IN ('public','private')),
 owner_id uuid REFERENCES account, evidence_ref text NOT NULL, supersedes uuid REFERENCES observation,
 receipt_key text NOT NULL UNIQUE,
 CHECK(audience<>'private' OR owner_id IS NOT NULL),
 CHECK(decision<>'accepted' OR (price_minor IS NOT NULL AND currency IS NOT NULL AND variant_confirmed))
);
CREATE INDEX observation_history ON observation(local_variant_id,observed_at DESC);
CREATE TABLE source_health (
 local_variant_id uuid PRIMARY KEY REFERENCES retailer_variant,
 last_accepted_observation uuid REFERENCES observation, last_success_at timestamptz,
 consecutive_failures integer NOT NULL DEFAULT 0 CHECK(consecutive_failures>=0), version bigint NOT NULL
);
CREATE TABLE alert_episode (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 watch_id uuid, rule_version bigint, type text NOT NULL, event_key text NOT NULL,
 evidence_ids jsonb NOT NULL, reasons jsonb NOT NULL, created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 UNIQUE(owner_id,event_key), UNIQUE(id,owner_id)
);
CREATE TABLE notification_outbox (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 episode_id uuid NOT NULL, channel text NOT NULL, delivery_key text NOT NULL UNIQUE,
 state text NOT NULL CHECK(state IN ('pending','accepted','delivered','failed','unknown','superseded')),
 next_attempt_at timestamptz, provider_message_id text, attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 redacted_payload jsonb NOT NULL, FOREIGN KEY(episode_id,owner_id) REFERENCES alert_episode(id,owner_id)
);
CREATE TABLE wallet_item (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 kind text NOT NULL, primary_value text NOT NULL CHECK(primary_value IN ('amount','percent','code')),
 amount_minor bigint CHECK(amount_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 percent_bps integer CHECK(percent_bps BETWEEN 1 AND 10000), has_code boolean NOT NULL,
 expiry_precision text NOT NULL CHECK(expiry_precision IN ('instant','date','unknown')),
 expiry_instant timestamptz, expiry_date date, expiry_timezone text, timezone_assumed boolean NOT NULL,
 terms jsonb NOT NULL, status text NOT NULL CHECK(status IN ('active','used','expired','archived')),
 source text NOT NULL CHECK(source='user_entered'), value_origin text NOT NULL,
 reminder_days jsonb NOT NULL, muted boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reminder_schedule_revision bigint NOT NULL DEFAULT 1 CHECK(reminder_schedule_revision>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id),
 CHECK(primary_value<>'amount' OR (amount_minor IS NOT NULL AND currency IS NOT NULL)),
 CHECK(primary_value<>'percent' OR percent_bps IS NOT NULL),
 CHECK(primary_value<>'code' OR has_code),
 CHECK((expiry_precision='unknown' AND expiry_instant IS NULL AND expiry_date IS NULL)
 OR (expiry_precision='instant' AND expiry_instant IS NOT NULL AND expiry_date IS NULL)
 OR (expiry_precision='date' AND expiry_date IS NOT NULL AND expiry_timezone IS NOT NULL AND expiry_instant IS NULL))
);
-- Wallet code never appears in wallet_item or ordinary DTOs. Dedicated vault service only.
CREATE TABLE wallet_secret (
 wallet_item_id uuid PRIMARY KEY, owner_id uuid NOT NULL, ciphertext bytea NOT NULL,
 kms_key_version text NOT NULL, masked_suffix text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE wallet_revision (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 version bigint NOT NULL, redacted_snapshot jsonb NOT NULL, changed_at timestamptz NOT NULL,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,version)
);
CREATE TABLE wallet_reminder (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 item_version bigint NOT NULL, schedule_revision bigint NOT NULL CHECK(schedule_revision>0), window_days integer NOT NULL CHECK(window_days>=0),
 channel text NOT NULL, reminder_at timestamptz NOT NULL, state text NOT NULL,
 dedup_key text NOT NULL UNIQUE, episode_id uuid REFERENCES alert_episode,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,schedule_revision,window_days,channel)
);
-- Metadata-only edits increment item_version but preserve the schedule revision and sent windows.
CREATE TABLE retailer_follow (
 owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 following boolean NOT NULL, sale_delivery text NOT NULL, membership_declared boolean NOT NULL,
 card_type_declared text, version bigint NOT NULL CHECK(version>=0), PRIMARY KEY(owner_id,retailer_id)
);
CREATE TABLE retailer_offer (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer, logical_event_key text NOT NULL,
 title text NOT NULL, original_terms text NOT NULL, start_at timestamptz, end_at timestamptz,
 regions jsonb NOT NULL, attribution_effect text NOT NULL, destination_ref text NOT NULL,
 last_verified_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(retailer_id,logical_event_key),
 CHECK(end_at IS NULL OR start_at IS NULL OR end_at>=start_at)
);
CREATE TABLE offer_source_assertion (
 id uuid PRIMARY KEY, retailer_offer_id uuid NOT NULL REFERENCES retailer_offer,
 source_id text NOT NULL, source_offer_id text NOT NULL, source_revision text NOT NULL,
 policy_id uuid NOT NULL REFERENCES source_policy, payload jsonb NOT NULL,
 UNIQUE(source_id,source_offer_id,source_revision)
);
CREATE TABLE outcome (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, watch_id uuid NOT NULL,
 alert_id uuid, kind text NOT NULL, confirmed_price_minor bigint CHECK(confirmed_price_minor>=0),
 currency char(3), created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 FOREIGN KEY(alert_id,owner_id) REFERENCES alert_episode(id,owner_id), UNIQUE(id,owner_id)
);
CREATE TABLE savings_entry (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, outcome_id uuid NOT NULL,
 baseline_ref text NOT NULL, baseline_minor bigint, action_minor bigint, currency char(3),
 state text NOT NULL CHECK(state IN ('potential','user_confirmed','dismissed')),
 value_origin_ref text, created_at timestamptz NOT NULL,
 FOREIGN KEY(outcome_id,owner_id) REFERENCES outcome(id,owner_id)
);
CREATE TABLE outbound_action (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, request_hash text NOT NULL,
 idempotency_key text NOT NULL, disclosure_version text NOT NULL, user_gesture_id text NOT NULL,
 benefit_ref text, agreement_ref text, affiliate_applied boolean NOT NULL,
 destination_ref text NOT NULL, route_kind text NOT NULL, created_at timestamptz NOT NULL,
 UNIQUE(owner_id,idempotency_key), CHECK(NOT affiliate_applied OR (benefit_ref IS NOT NULL AND agreement_ref IS NOT NULL))
);
CREATE TABLE operation (
 id uuid PRIMARY KEY, owner_id uuid REFERENCES account, type text NOT NULL, state text NOT NULL,
 request_hash text NOT NULL, idempotency_key text NOT NULL, result_ref text,
 created_at timestamptz NOT NULL, UNIQUE(owner_id,type,idempotency_key)
);
CREATE TABLE user_preferences (
 owner_id uuid PRIMARY KEY REFERENCES account, settings jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
-- Operator tables are not exposed to ordinary account clients. Production role grants
-- and integration tests remain required; no anonymous/direct database access is assumed.
CREATE TABLE operator_grant (
 actor_id uuid NOT NULL REFERENCES account, role text NOT NULL,
 expires_at timestamptz, granted_by uuid NOT NULL REFERENCES account,
 PRIMARY KEY(actor_id,role)
);
CREATE TABLE source_control (
 retailer_id uuid NOT NULL REFERENCES retailer, capability text NOT NULL,
 paused boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reason text NOT NULL, qualification_ref text, changed_by uuid NOT NULL REFERENCES account,
 changed_at timestamptz NOT NULL, PRIMARY KEY(retailer_id,capability)
);
CREATE TABLE operator_review_case (
 id uuid PRIMARY KEY, retailer_id uuid REFERENCES retailer,
 kind text NOT NULL, state text NOT NULL, summary_redacted text NOT NULL,
 assigned_actor uuid REFERENCES account, opened_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE TABLE alert_suppression (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 event_types jsonb NOT NULL, reason text NOT NULL, until_at timestamptz NOT NULL,
 policy_version bigint NOT NULL CHECK(policy_version>0), created_by uuid NOT NULL REFERENCES account,
 created_at timestamptz NOT NULL, CHECK(until_at>created_at)
);
CREATE TABLE audit_event (
 id uuid PRIMARY KEY, actor_id uuid, subject_owner_id uuid, action text NOT NULL,
 resource_ref text NOT NULL, reason text, redacted_metadata jsonb NOT NULL, occurred_at timestamptz NOT NULL
);
CREATE TABLE privacy_request (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, kind text NOT NULL,
 status text NOT NULL, manifest jsonb NOT NULL, requested_at timestamptz NOT NULL
);
CREATE TABLE deletion_tombstone (
 id uuid PRIMARY KEY, pseudonymous_subject_ref text NOT NULL, scope text NOT NULL,
 effective_at timestamptz NOT NULL, restore_enforcement_ref text NOT NULL
);
CREATE TABLE job (
 id uuid PRIMARY KEY, operation text NOT NULL, work_key text NOT NULL UNIQUE,
 redacted_input jsonb NOT NULL, state text NOT NULL, due_at timestamptz NOT NULL,
 lease_owner text, lease_until timestamptz, attempts integer NOT NULL CHECK(attempts>=0),
 budget_ref text NOT NULL, release_manifest_hash text NOT NULL
);
CREATE FUNCTION immutable_observation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Observation updates forbidden; append a correction receipt'; END $$;
CREATE TRIGGER observation_no_update BEFORE UPDATE ON observation
 FOR EACH ROW EXECUTE FUNCTION immutable_observation();
-- SELECT/DELETE retention authority must be configured separately. Application roles
-- must NOT be schema owners or BYPASSRLS; workers require purpose-limited roles.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['capture','watch','alert_episode','notification_outbox','wallet_item',
 'wallet_secret','wallet_revision','wallet_reminder','retailer_follow','outcome','savings_entry',
 'outbound_action','operation','user_preferences','privacy_request'] LOOP
  EXECUTE format('ALTER TABLE basket_v1.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE basket_v1.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY owner_isolation ON basket_v1.%I USING (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid) WITH CHECK (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v1 FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA basket_v1 FROM PUBLIC;
COMMIT;
