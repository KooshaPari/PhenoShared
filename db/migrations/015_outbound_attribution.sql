-- Disclosed navigation provenance; no provider, enrollment or payment authority.
ALTER TABLE basket_v1.outbound_action ADD COLUMN watch_id uuid;
ALTER TABLE basket_v1.outbound_action ADD COLUMN capture_id uuid;
ALTER TABLE basket_v1.outbound_action ADD COLUMN target_version bigint CHECK(target_version>0);
ALTER TABLE basket_v1.outbound_action ADD COLUMN destination_url_ciphertext bytea;
ALTER TABLE basket_v1.outbound_action ADD COLUMN original_route_preserved boolean;
ALTER TABLE basket_v1.outbound_action ADD COLUMN authority_ref text;
ALTER TABLE basket_v1.outbound_action ADD COLUMN policy_fingerprint char(64);
ALTER TABLE basket_v1.outbound_action ADD COLUMN expires_at timestamptz;
ALTER TABLE basket_v1.outbound_action ADD FOREIGN KEY(watch_id,owner_id) REFERENCES basket_v1.watch(id,owner_id) ON DELETE CASCADE;
ALTER TABLE basket_v1.outbound_action ADD FOREIGN KEY(capture_id,owner_id) REFERENCES basket_v1.capture(id,owner_id) ON DELETE CASCADE;
CREATE UNIQUE INDEX outbound_disclosed_gesture ON basket_v1.outbound_action(owner_id,user_gesture_id);
GRANT SELECT, INSERT ON basket_v1.outbound_action TO basket_api;
-- Existing forced owner RLS remains; no worker/operator or shopper deletion grant.
