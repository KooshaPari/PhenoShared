-- Isolated candidate account privacy worker. No worker is authorized by API role membership.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_privacy_worker') THEN
  CREATE ROLE basket_privacy_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS NOREPLICATION;
 ELSIF EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='basket_privacy_worker' AND
  (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolinherit OR r.rolbypassrls OR r.rolreplication OR r.rolcanlogin
  OR EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid))) THEN
  RAISE EXCEPTION 'Unsafe existing privacy worker role';
 END IF;
END $$;
CREATE TABLE basket_v1.account_deletion_intent (
 operation_id uuid PRIMARY KEY REFERENCES basket_v1.operation,
 owner_id uuid NOT NULL UNIQUE REFERENCES basket_v1.account,
 subject_ref char(64) NOT NULL UNIQUE CHECK(subject_ref ~ '^[a-f0-9]{64}$'),
 effective_at timestamptz NOT NULL, state text NOT NULL CHECK(state IN ('pending','purged')),
 ledger_auth_tag char(64), purged_at timestamptz
);
REVOKE ALL ON basket_v1.account_deletion_intent FROM PUBLIC,basket_api,basket_privacy_worker;
CREATE TABLE basket_v1.privacy_delivery_receipt (
 id uuid PRIMARY KEY, subject_ref char(64) NOT NULL,
 state text NOT NULL CHECK(state IN ('accepted','delivered','unknown')),
 channel text NOT NULL, delivery_key text NOT NULL, provider_message_id text,
 attempts integer NOT NULL, retained_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
REVOKE ALL ON basket_v1.privacy_delivery_receipt FROM PUBLIC,basket_api,basket_privacy_worker;
CREATE FUNCTION basket_v1.request_account_deletion(p_owner uuid,p_version bigint,p_key text,p_hash text,p_subject text,p_operation uuid)
RETURNS TABLE(result_code text,operation_id uuid,operation_created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
DECLARE a record; previous record; at_time timestamptz:=statement_timestamp();
BEGIN
 IF p_owner IS DISTINCT FROM nullif(current_setting('app.user_id',true),'')::uuid THEN
  RETURN QUERY SELECT 'not_found'::text,NULL::uuid,NULL::timestamptz;RETURN;
 END IF;
 IF p_version IS NULL OR p_version<1 OR p_key IS NULL OR char_length(p_key) NOT BETWEEN 1 AND 96 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR p_subject IS NULL OR p_subject !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid account deletion identity'; END IF;
 SELECT * INTO a FROM basket_v1.account WHERE id=p_owner FOR UPDATE;
 IF NOT FOUND THEN RETURN QUERY SELECT 'not_found'::text,NULL::uuid,NULL::timestamptz;RETURN;END IF;
 SELECT * INTO previous FROM basket_v1.operation WHERE owner_id=p_owner AND type='delete_account' AND idempotency_key=p_key;
 IF FOUND THEN
  IF previous.request_hash<>p_hash THEN RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::timestamptz;
  ELSE RETURN QUERY SELECT 'requested'::text,previous.id,previous.created_at;END IF;RETURN;
 END IF;
 IF a.state<>'active' OR a.version<>p_version THEN RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::timestamptz;RETURN;END IF;
 INSERT INTO basket_v1.operation(id,owner_id,type,state,request_hash,idempotency_key,created_at)
 VALUES(p_operation,p_owner,'delete_account','accepted',p_hash,p_key,at_time);
 INSERT INTO basket_v1.account_deletion_intent VALUES(p_operation,p_owner,p_subject,at_time,'pending',NULL,NULL);
 INSERT INTO basket_v1.privacy_request(id,owner_id,kind,status,manifest,requested_at)
 VALUES(p_operation,p_owner,'delete_account','accepted','{"primary_purge":"pending","external_ledger":"pending"}',at_time);
 INSERT INTO basket_v1.deletion_tombstone(id,pseudonymous_subject_ref,scope,effective_at,restore_enforcement_ref)
 VALUES(p_operation,p_subject,'account',at_time,'pending-external-ledger');
 UPDATE basket_v1.account SET state='deleting',version=version+1 WHERE id=p_owner;
 UPDATE basket_v1.app_session SET revoked_at=at_time WHERE owner_id=p_owner AND revoked_at IS NULL;
 UPDATE basket_v1.watch SET lifecycle='deleted',tracking='removed',version=version+1 WHERE owner_id=p_owner AND lifecycle<>'deleted';
 UPDATE basket_v1.wallet_item SET muted=true,status='archived',deletion_requested_at=at_time WHERE owner_id=p_owner;
 UPDATE basket_v1.notification_outbox SET state='superseded',redacted_payload='{}' WHERE owner_id=p_owner AND state IN ('pending','failed');
 INSERT INTO basket_v1.audit_event VALUES(p_operation,p_owner,p_owner,'account.delete_request',p_subject,NULL,'{}',at_time);
 RETURN QUERY SELECT 'requested'::text,p_operation,at_time;
END $$;

CREATE FUNCTION basket_v1.privacy_purge_subject(p_owner uuid,p_subject text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
BEGIN
 -- Delete private descendants first; retain only scrubbed account and minimal audit/operation/privacy receipts.
 IF to_regclass('basket_v1.alert_evaluation_state') IS NOT NULL THEN
  DELETE FROM basket_v1.alert_evaluation_state WHERE watch_id IN (SELECT id FROM basket_v1.watch WHERE owner_id=p_owner)
   OR observation_id IN (SELECT id FROM basket_v1.observation WHERE owner_id=p_owner);
 END IF;
 DELETE FROM basket_v1.savings_entry WHERE owner_id=p_owner;
 DELETE FROM basket_v1.outcome WHERE owner_id=p_owner;
 DELETE FROM basket_v1.wallet_reminder WHERE owner_id=p_owner;
 INSERT INTO basket_v1.privacy_delivery_receipt(id,subject_ref,state,channel,delivery_key,provider_message_id,attempts)
 SELECT id,p_subject,state,channel,encode(sha256(convert_to(delivery_key,'UTF8')),'hex'),
  CASE WHEN provider_message_id IS NULL THEN NULL ELSE encode(sha256(convert_to(provider_message_id,'UTF8')),'hex') END,attempts FROM basket_v1.notification_outbox
 WHERE owner_id=p_owner AND state IN ('accepted','delivered','unknown') ON CONFLICT(id) DO NOTHING;
 DELETE FROM basket_v1.notification_outbox WHERE owner_id=p_owner;
 DELETE FROM basket_v1.alert_episode WHERE owner_id=p_owner;
 DELETE FROM basket_v1.outbound_action WHERE owner_id=p_owner;
 IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='basket_v1' AND table_name='retailer_offer' AND column_name='owner_id') THEN
  DELETE FROM basket_v1.offer_source_assertion WHERE retailer_offer_id IN (SELECT id FROM basket_v1.retailer_offer WHERE owner_id=p_owner);
  DELETE FROM basket_v1.retailer_offer WHERE owner_id=p_owner;
 END IF;
 DELETE FROM basket_v1.wallet_item WHERE owner_id=p_owner; -- FK cascades secret and revision.
 DELETE FROM basket_v1.watch WHERE owner_id=p_owner; -- Explicit context binding cascades.
 DELETE FROM basket_v1.capture WHERE owner_id=p_owner;
 UPDATE basket_v1.source_health SET last_accepted_observation=NULL,last_success_at=NULL
  WHERE last_accepted_observation IN (SELECT id FROM basket_v1.observation WHERE owner_id=p_owner);
 DELETE FROM basket_v1.observation WHERE owner_id=p_owner;
 IF to_regclass('basket_v1.source_runtime') IS NOT NULL THEN
  DELETE FROM basket_v1.check_attempt WHERE window_id IN (SELECT id FROM basket_v1.check_window WHERE owner_id=p_owner);
  DELETE FROM basket_v1.check_window WHERE owner_id=p_owner;
  UPDATE basket_v1.worker_operating_state SET state='stopped',owner_id=NULL WHERE owner_id=p_owner;
 END IF;
 DELETE FROM basket_v1.retailer_follow WHERE owner_id=p_owner;
 DELETE FROM basket_v1.user_preferences WHERE owner_id=p_owner;
 DELETE FROM basket_v1.command_receipt WHERE owner_id=p_owner;
 DELETE FROM basket_v1.app_session WHERE owner_id=p_owner;
 DELETE FROM basket_v1.operator_grant WHERE actor_id=p_owner OR granted_by=p_owner;
 UPDATE basket_v1.source_control SET paused=true,reason='Operator account deleted',qualification_ref=NULL WHERE changed_by=p_owner;
 UPDATE basket_v1.alert_suppression SET reason='Operator account deleted' WHERE created_by=p_owner;
 UPDATE basket_v1.operator_review_case SET assigned_actor=NULL WHERE assigned_actor=p_owner;
 UPDATE basket_v1.audit_event SET reason=NULL,redacted_metadata='{}',resource_ref='account-privacy-redacted'
  WHERE actor_id=p_owner OR subject_owner_id=p_owner;
 UPDATE basket_v1.operation SET result_ref=NULL WHERE owner_id=p_owner;
 UPDATE basket_v1.privacy_request SET manifest='{"primary_purge":"complete","external_ledger":"verified"}' WHERE owner_id=p_owner;
 UPDATE basket_v1.job SET redacted_input='{}',state='canceled' WHERE redacted_input->>'privacy_request_id' IN
  (SELECT id::text FROM basket_v1.privacy_request WHERE owner_id=p_owner);
 UPDATE basket_v1.account SET email_ciphertext=decode('','hex'),timezone='UTC',locale='en-US',state='deleted' WHERE id=p_owner;
END $$;
CREATE FUNCTION basket_v1.privacy_deletion_state(p_operation uuid)
RETURNS TABLE(owner_id uuid,subject_ref text,effective_at timestamptz,operation_id uuid,state text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
 SELECT i.owner_id,i.subject_ref::text,i.effective_at,i.operation_id,i.state FROM basket_v1.account_deletion_intent i WHERE i.operation_id=p_operation;
$$;
CREATE FUNCTION basket_v1.complete_account_deletion(p_operation uuid,p_subject text,p_tag text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
DECLARE i record;
BEGIN
 SELECT * INTO i FROM basket_v1.account_deletion_intent WHERE operation_id=p_operation FOR UPDATE;
 IF NOT FOUND OR p_subject IS NULL OR i.subject_ref<>p_subject OR p_tag IS NULL OR p_tag !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid account deletion fence';END IF;
 IF i.state='purged' THEN RETURN 'purged';END IF;
 PERFORM 1 FROM basket_v1.account WHERE id=i.owner_id FOR UPDATE;
 PERFORM basket_v1.privacy_purge_subject(i.owner_id,p_subject);
 UPDATE basket_v1.account_deletion_intent SET state='purged',ledger_auth_tag=p_tag,purged_at=statement_timestamp() WHERE operation_id=p_operation;
 UPDATE basket_v1.operation SET state='succeeded' WHERE id=p_operation;
 UPDATE basket_v1.privacy_request SET status='succeeded' WHERE id=p_operation;
 UPDATE basket_v1.deletion_tombstone SET restore_enforcement_ref='external-ledger:'||p_tag WHERE id=p_operation;
 RETURN 'purged';
END $$;
CREATE FUNCTION basket_v1.privacy_restore_accounts() RETURNS TABLE(owner_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$ SELECT id FROM basket_v1.account; $$;
CREATE FUNCTION basket_v1.restore_account_exclusion(p_owner uuid,p_subject text,p_operation uuid,p_effective timestamptz,p_tag text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
BEGIN
 IF p_subject IS NULL OR p_subject !~ '^[a-f0-9]{64}$' OR p_tag IS NULL OR p_tag !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid restore exclusion';END IF;
 PERFORM 1 FROM basket_v1.account WHERE id=p_owner FOR UPDATE;
 IF NOT FOUND THEN RETURN 'absent';END IF;
 UPDATE basket_v1.account SET state='deleting' WHERE id=p_owner;
 PERFORM basket_v1.privacy_purge_subject(p_owner,p_subject);
 INSERT INTO basket_v1.deletion_tombstone VALUES(p_operation,p_subject,'account',p_effective,'external-ledger:'||p_tag)
 ON CONFLICT(id) DO NOTHING;
 RETURN 'purged';
END $$;
REVOKE ALL ON FUNCTION basket_v1.request_account_deletion(uuid,bigint,text,text,text,uuid),basket_v1.privacy_purge_subject(uuid,text),
 basket_v1.privacy_deletion_state(uuid),basket_v1.complete_account_deletion(uuid,text,text),basket_v1.privacy_restore_accounts(),
 basket_v1.restore_account_exclusion(uuid,text,uuid,timestamptz,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.request_account_deletion(uuid,bigint,text,text,text,uuid) TO basket_api;
GRANT USAGE ON SCHEMA basket_v1 TO basket_privacy_worker;
GRANT EXECUTE ON FUNCTION basket_v1.privacy_deletion_state(uuid),basket_v1.complete_account_deletion(uuid,text,text),basket_v1.privacy_restore_accounts(),
 basket_v1.restore_account_exclusion(uuid,text,uuid,timestamptz,text) TO basket_privacy_worker;
