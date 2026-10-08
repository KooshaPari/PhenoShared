-- Private owner-scoped worker storage; never granted to shopper basket_api.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_wallet_worker') THEN
  CREATE ROLE basket_wallet_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
 END IF;
END $$;
ALTER TABLE basket_v1.wallet_reminder ADD COLUMN catch_up boolean NOT NULL DEFAULT false;
GRANT USAGE ON SCHEMA basket_v1 TO basket_wallet_worker;
GRANT SELECT, UPDATE ON basket_v1.wallet_item TO basket_wallet_worker;
GRANT SELECT, INSERT, UPDATE ON basket_v1.wallet_reminder TO basket_wallet_worker;
-- Only owner-scoped pending outbox cancellation; provider enqueue uses alerts role.
GRANT SELECT, UPDATE ON basket_v1.notification_outbox TO basket_wallet_worker;
