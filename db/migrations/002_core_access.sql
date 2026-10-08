-- Candidate P05 access layer. Bootstrap only; independent review still required.
CREATE ROLE basket_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
ALTER TABLE basket_v1.watch ADD COLUMN display_title text
 CHECK (display_title IS NULL OR char_length(display_title) BETWEEN 1 AND 256);
CREATE TABLE basket_v1.app_session (
 token_hash char(64) PRIMARY KEY,
 owner_id uuid NOT NULL REFERENCES basket_v1.account,
 audience text NOT NULL CHECK (audience = 'shopping-home-core'),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON basket_v1.app_session FROM PUBLIC, basket_api;
CREATE FUNCTION basket_v1.authenticate_session(p_hash text, p_audience text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, basket_v1 AS $$
DECLARE principal uuid;
BEGIN
 SELECT s.owner_id INTO principal
 FROM basket_v1.app_session s JOIN basket_v1.account a ON a.id=s.owner_id
 WHERE s.token_hash=p_hash AND s.audience=p_audience
 AND s.expires_at>statement_timestamp() AND s.revoked_at IS NULL AND a.state='active'
 FOR SHARE OF s,a;
 RETURN principal;
END $$;
CREATE FUNCTION basket_v1.revoke_session(p_hash text, p_owner uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, basket_v1 AS $$
 UPDATE basket_v1.app_session SET revoked_at=statement_timestamp()
 WHERE token_hash=p_hash AND owner_id=p_owner;
$$;
REVOKE ALL ON FUNCTION basket_v1.authenticate_session(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION basket_v1.revoke_session(text,uuid) FROM PUBLIC;
GRANT USAGE ON SCHEMA basket_v1 TO basket_api;
GRANT EXECUTE ON FUNCTION basket_v1.authenticate_session(text,text),
 basket_v1.revoke_session(text,uuid) TO basket_api;
CREATE TABLE basket_v1.command_receipt (
 owner_id uuid NOT NULL REFERENCES basket_v1.account,
 operation text NOT NULL, idempotency_key text NOT NULL,
 request_hash char(64) NOT NULL, status integer NOT NULL,
 response jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,operation,idempotency_key)
);
ALTER TABLE basket_v1.command_receipt ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.command_receipt FORCE ROW LEVEL SECURITY;
CREATE POLICY owner_isolation ON basket_v1.command_receipt
 USING (owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK (owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
ALTER TABLE basket_v1.audit_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v1.audit_event FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_owner ON basket_v1.audit_event
 USING (subject_owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK (subject_owner_id=nullif(current_setting('app.user_id',true),'')::uuid
 AND actor_id=subject_owner_id);
GRANT SELECT ON basket_v1.capture TO basket_api;
GRANT SELECT, INSERT, UPDATE ON basket_v1.watch TO basket_api;
GRANT SELECT, INSERT ON basket_v1.command_receipt, basket_v1.audit_event TO basket_api;
-- No wallet, vault, operator, account, session-table, DELETE, TRUNCATE, or schema grants.
