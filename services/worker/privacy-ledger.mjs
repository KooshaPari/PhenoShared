// This ledger belongs in a separately protected database outside application backups.
import { createHash,createHmac,timingSafeEqual } from 'node:crypto';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function bootstrapPrivacyLedger(admin){
 await admin.query('BEGIN');try{await admin.query(`CREATE SCHEMA basket_privacy;
  DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='basket_privacy_ledger') THEN
   CREATE ROLE basket_privacy_ledger NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS NOREPLICATION;
  ELSIF EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='basket_privacy_ledger' AND
   (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolinherit OR r.rolbypassrls OR r.rolreplication OR r.rolcanlogin
   OR EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid))) THEN RAISE EXCEPTION 'Unsafe existing privacy ledger role';
  END IF;END $$;
  CREATE TABLE basket_privacy.account_exclusion(subject_ref char(64) PRIMARY KEY,record jsonb NOT NULL,auth_tag char(64) NOT NULL);
  CREATE FUNCTION basket_privacy.immutable_fence() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Privacy fence is append only';END $$;
  CREATE TRIGGER no_fence_mutation BEFORE UPDATE OR DELETE ON basket_privacy.account_exclusion FOR EACH ROW EXECUTE FUNCTION basket_privacy.immutable_fence();
  REVOKE ALL ON SCHEMA basket_privacy FROM PUBLIC;
  REVOKE ALL ON ALL TABLES IN SCHEMA basket_privacy FROM PUBLIC;
  GRANT USAGE ON SCHEMA basket_privacy TO basket_privacy_ledger;
  GRANT SELECT,INSERT ON basket_privacy.account_exclusion TO basket_privacy_ledger;`);await admin.query('COMMIT');}
 catch(error){await admin.query('ROLLBACK');throw error;}
}
function normalized(record){
 if(record?.version!==1||record.scope!=='account'||!/^[a-f0-9]{64}$/.test(record.subject_ref||'')||!uuid.test(record.operation_id||'')||!Number.isFinite(Date.parse(record.effective_at)))throw new TypeError('Invalid privacy fence');
 return {version:1,subject_ref:record.subject_ref,scope:'account',effective_at:new Date(record.effective_at).toISOString(),operation_id:record.operation_id};
}
// Pin this value outside the ledger backup, after authenticated ledger reads.
// A caller-generated value from the restored ledger is not a trust checkpoint.
export function privacyLedgerCheckpoint(records){
 if(!Array.isArray(records))throw new TypeError('Invalid privacy ledger snapshot');
 const seen=new Set();
 const canonical=records.map(input=>{
  const record=normalized(input);
  if(!/^[a-f0-9]{64}$/.test(input.auth_tag||'')||seen.has(record.subject_ref))throw new TypeError('Invalid or duplicate privacy ledger fence');
  seen.add(record.subject_ref);return {...record,auth_tag:input.auth_tag};
 }).sort((a,b)=>a.subject_ref.localeCompare(b.subject_ref));
 return {version:1,fence_count:canonical.length,digest:createHash('sha256').update('basket-privacy-ledger-checkpoint-v1\n').update(JSON.stringify(canonical)).digest('hex')};
}
export function verifyPrivacyLedgerCheckpoint(records,checkpoint){
 if(checkpoint?.version!==1||!Number.isSafeInteger(checkpoint.fence_count)||checkpoint.fence_count<0||!/^[a-f0-9]{64}$/.test(checkpoint.digest||''))throw new TypeError('Independent privacy completeness checkpoint required');
 const actual=privacyLedgerCheckpoint(records);
 if(actual.fence_count!==checkpoint.fence_count||actual.digest!==checkpoint.digest)throw new Error('Privacy ledger completeness checkpoint mismatch');
 return actual;
}
export function createPostgresPrivacyLedger(database,{integrityKey}){
 if(!Buffer.isBuffer(integrityKey)||integrityKey.length!==32)throw new TypeError('Provisioned privacy ledger integrity key required');
 const key=Buffer.from(integrityKey);
 const tag=record=>createHmac('sha256',key).update(JSON.stringify(normalized(record))).digest('hex');
 function verified(row){
  if(!row)return null;const record=normalized(row.record),actual=Buffer.from(row.auth_tag.trim(),'hex'),expected=Buffer.from(tag(record),'hex');
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected)||row.subject_ref.trim()!==record.subject_ref)throw new Error('Privacy fence integrity failure');
  return {...record,auth_tag:row.auth_tag.trim()};
 }
 async function use(fn){return database.transaction(async tx=>{
  await tx.query('SET LOCAL ROLE basket_privacy_ledger');
  const safe=(await tx.query(`SELECT r.rolsuper,r.rolbypassrls,r.rolcreatedb,r.rolcreaterole,r.rolreplication,r.rolinherit,r.rolcanlogin,
   EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS outgoing_membership,
   has_schema_privilege(current_user,'basket_privacy','CREATE') AS create_schema,
   has_table_privilege(current_user,'basket_privacy.account_exclusion','UPDATE,DELETE,TRUNCATE') AS mutation
   FROM pg_roles r WHERE rolname=current_user`)).rows[0];
  if(!safe||Object.values(safe).some(Boolean))throw new Error('Unsafe privacy ledger role');return fn(tx);
 });}
 return {
  async append(input){const record=normalized(input),auth=tag(record);return use(async tx=>{
   await tx.query('INSERT INTO basket_privacy.account_exclusion(subject_ref,record,auth_tag) VALUES($1,$2,$3) ON CONFLICT(subject_ref) DO NOTHING',[record.subject_ref,record,auth]);
   const stored=verified((await tx.query('SELECT * FROM basket_privacy.account_exclusion WHERE subject_ref=$1',[record.subject_ref])).rows[0]);
   if(JSON.stringify(normalized(stored))!==JSON.stringify(record))throw new Error('Privacy fence identity conflict');return stored;
  });},
  async find(subject){if(!/^[a-f0-9]{64}$/.test(subject))throw new TypeError('Invalid privacy subject');return use(async tx=>verified((await tx.query('SELECT * FROM basket_privacy.account_exclusion WHERE subject_ref=$1',[subject])).rows[0]));},
  async list(){return use(async tx=>(await tx.query('SELECT * FROM basket_privacy.account_exclusion ORDER BY subject_ref')).rows.map(verified));}
 };
}
