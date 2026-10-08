-- Candidate request/containment only. Purge/restore worker remains disabled.
ALTER TABLE basket_v1.wallet_item ADD COLUMN deletion_requested_at timestamptz;
CREATE FUNCTION basket_v1.request_resource_deletion(
 p_owner uuid,p_kind text,p_resource uuid,p_version bigint,p_operation uuid,
 p_key text,p_hash text,p_subject_ref text,p_privacy uuid,p_tombstone uuid,p_job uuid)
RETURNS TABLE(result_code text,operation_id uuid,operation_created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,basket_v1 AS $$
DECLARE v_version bigint;v_created timestamptz:=statement_timestamp();
BEGIN
 IF p_owner IS DISTINCT FROM nullif(current_setting('app.user_id',true),'')::uuid THEN
  RETURN QUERY SELECT 'not_found'::text,NULL::uuid,NULL::timestamptz;RETURN;
 END IF;
 IF p_kind='watch' THEN
  SELECT w.version INTO v_version FROM basket_v1.watch w
   WHERE w.id=p_resource AND w.owner_id=p_owner AND w.lifecycle<>'deleted' FOR UPDATE;
 ELSIF p_kind='wallet' THEN
  SELECT w.version INTO v_version FROM basket_v1.wallet_item w
   WHERE w.id=p_resource AND w.owner_id=p_owner AND w.deletion_requested_at IS NULL FOR UPDATE;
 ELSE RAISE EXCEPTION 'Unsupported deletion resource';END IF;
 IF v_version IS NULL THEN RETURN QUERY SELECT 'not_found'::text,NULL::uuid,NULL::timestamptz;RETURN;END IF;
 IF v_version<>p_version THEN RETURN QUERY SELECT 'conflict'::text,NULL::uuid,NULL::timestamptz;RETURN;END IF;
 IF p_kind='watch' THEN
  UPDATE basket_v1.watch SET lifecycle='deleted',tracking='removed',version=version+1 WHERE id=p_resource AND owner_id=p_owner;
  UPDATE basket_v1.notification_outbox o SET state='superseded'
   WHERE o.owner_id=p_owner AND o.state IN ('pending','failed') AND o.episode_id IN
   (SELECT e.id FROM basket_v1.alert_episode e WHERE e.owner_id=p_owner AND e.watch_id=p_resource);
 ELSE
  UPDATE basket_v1.wallet_item SET status='archived',muted=true,deletion_requested_at=v_created,version=version+1 WHERE id=p_resource AND owner_id=p_owner;
 END IF;
 INSERT INTO basket_v1.privacy_request(id,owner_id,kind,status,manifest,requested_at)
  VALUES(p_privacy,p_owner,'delete_'||p_kind,'blocked',jsonb_build_object('resource_id',p_resource,'primary_purge','not_executed','restore_enforcement','not_qualified'),v_created);
 INSERT INTO basket_v1.deletion_tombstone(id,pseudonymous_subject_ref,scope,effective_at,restore_enforcement_ref)
  VALUES(p_tombstone,p_subject_ref,p_kind||':'||p_resource::text,v_created,'candidate-unqualified:'||p_privacy::text);
 INSERT INTO basket_v1.operation(id,owner_id,type,state,request_hash,idempotency_key,result_ref,created_at)
  VALUES(p_operation,p_owner,'delete_'||p_kind,'blocked',p_hash,p_key,p_privacy::text,v_created);
 INSERT INTO basket_v1.job(id,operation,work_key,redacted_input,state,due_at,attempts,budget_ref,release_manifest_hash)
  VALUES(p_job,'privacy.purge',p_kind||':'||p_resource::text,jsonb_build_object('privacy_request_id',p_privacy),'blocked',v_created,0,'candidate-no-external-effects','unqualified');
 INSERT INTO basket_v1.audit_event(id,actor_id,subject_owner_id,action,resource_ref,redacted_metadata,occurred_at)
  VALUES(p_operation,p_owner,p_owner,p_kind||'.delete_request',p_resource::text,'{}',v_created);
 RETURN QUERY SELECT 'requested'::text,p_operation,v_created;
END $$;
REVOKE ALL ON FUNCTION basket_v1.request_resource_deletion(uuid,text,uuid,bigint,uuid,text,text,text,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION basket_v1.request_resource_deletion(uuid,text,uuid,bigint,uuid,text,text,text,uuid,uuid,uuid) TO basket_api;
GRANT SELECT ON basket_v1.operation TO basket_api;
-- No direct tombstone, job, privacy-request, DELETE, or vault grants to basket_api.
