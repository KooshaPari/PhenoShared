-- Candidate alert worker storage. No public API grants or provider credentials.
CREATE TABLE basket_v1.alert_evaluation_state (
 watch_id uuid PRIMARY KEY REFERENCES basket_v1.watch,
 context_fingerprint text NOT NULL,
 observation_id uuid NOT NULL REFERENCES basket_v1.observation,
 stock text NOT NULL,
 observed_at timestamptz NOT NULL
);
CREATE INDEX notification_dispatch_due ON basket_v1.notification_outbox(state,next_attempt_at);
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_alert_worker') THEN
 CREATE ROLE basket_alert_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
END IF; END $$;
GRANT USAGE ON SCHEMA basket_v1 TO basket_alert_worker;
GRANT SELECT ON basket_v1.account,basket_v1.watch,basket_v1.observation TO basket_alert_worker;
GRANT UPDATE(baseline_minor,alert_floor_minor) ON basket_v1.watch TO basket_alert_worker;
GRANT SELECT,INSERT,UPDATE ON basket_v1.alert_evaluation_state,basket_v1.notification_outbox TO basket_alert_worker;
GRANT SELECT,INSERT ON basket_v1.alert_episode TO basket_alert_worker;
-- This role operates across owners under a separately authenticated private worker.
CREATE POLICY alert_worker_watch ON basket_v1.watch TO basket_alert_worker USING(true) WITH CHECK(true);
CREATE POLICY alert_worker_episode ON basket_v1.alert_episode TO basket_alert_worker USING(true) WITH CHECK(true);
CREATE POLICY alert_worker_outbox ON basket_v1.notification_outbox TO basket_alert_worker USING(true) WITH CHECK(true);
GRANT SELECT ON basket_v1.source_health TO basket_alert_worker;
CREATE POLICY alert_worker_observation ON basket_v1.observation TO basket_alert_worker
 USING(audience='public' OR owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
CREATE FUNCTION basket_v1.alert_account_active(p_owner uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
 DECLARE current_state text;
 BEGIN SELECT state INTO current_state FROM basket_v1.account WHERE id=p_owner FOR SHARE;
 RETURN current_state='active'; END $$;
REVOKE ALL ON FUNCTION basket_v1.alert_account_active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.alert_account_active(uuid) TO basket_alert_worker;
