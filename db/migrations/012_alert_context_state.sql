-- Preserve separate historical alert evaluation per exact authorized source context.
ALTER TABLE basket_v1.alert_evaluation_state DROP CONSTRAINT alert_evaluation_state_pkey;
ALTER TABLE basket_v1.alert_evaluation_state ADD PRIMARY KEY(watch_id,context_fingerprint);
ALTER TABLE basket_v1.alert_evaluation_state ADD COLUMN baseline_minor bigint CHECK(baseline_minor>=0);
ALTER TABLE basket_v1.alert_evaluation_state ADD COLUMN floor_minor bigint CHECK(floor_minor>=0);
ALTER TABLE basket_v1.alert_evaluation_state ADD COLUMN last_price_minor bigint CHECK(last_price_minor>=0);
UPDATE basket_v1.alert_evaluation_state s SET last_price_minor=o.price_minor FROM basket_v1.observation o WHERE o.id=s.observation_id;
-- Recover baseline from actual accepted same-context history, never a global floor
-- that may have been influenced by another market or audience.
UPDATE basket_v1.alert_evaluation_state s SET baseline_minor=(
 SELECT o.price_minor FROM basket_v1.observation o JOIN basket_v1.watch w ON w.id=s.watch_id
 WHERE o.local_variant_id=w.local_variant_id AND o.context_fingerprint=s.context_fingerprint
 AND o.decision='accepted' AND o.currency=w.currency
 AND (o.audience='public' OR o.owner_id=w.owner_id)
 ORDER BY o.observed_at,o.received_at,o.id LIMIT 1);
UPDATE basket_v1.alert_evaluation_state s SET floor_minor=least(s.baseline_minor,(
 SELECT min((o.redacted_payload->>'price_minor')::bigint)
 FROM basket_v1.notification_outbox o JOIN basket_v1.alert_episode e ON e.id=o.episode_id
 WHERE e.watch_id=s.watch_id AND o.redacted_payload->>'context'=s.context_fingerprint
 AND (o.redacted_payload->>'price_minor') ~ '^[0-9]+$'));
GRANT SELECT ON basket_v1.watch_source_context TO basket_alert_worker;
CREATE POLICY alert_worker_context ON basket_v1.watch_source_context TO basket_alert_worker USING(true);
