// Private account-deletion orchestration. No default ledger, keys or external calls.
import { createHash,randomUUID } from 'node:crypto';
import { verifyPrivacyLedgerCheckpoint } from './privacy-ledger.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function accountSubjectRef(ownerId){if(!uuid.test(ownerId))throw new TypeError('Invalid account identity');return createHash('sha256').update('deletion-subject:'+ownerId.toLowerCase()).digest('hex');}
export async function requestAccountDeletion(tx,{ownerId,expectedVersion,idempotencyKey,requestHash}){
 if(!uuid.test(ownerId)||!/^[1-9][0-9]*$/.test(String(expectedVersion))||BigInt(expectedVersion)>9223372036854775807n||typeof idempotencyKey!=='string'||idempotencyKey.length<1||idempotencyKey.length>96||!/^[a-f0-9]{64}$/.test(requestHash||''))throw new TypeError('Invalid account deletion command');
 return (await tx.query('SELECT * FROM basket_v1.request_account_deletion($1,$2,$3,$4,$5,$6)',[ownerId,String(expectedVersion),idempotencyKey,requestHash,accountSubjectRef(ownerId),randomUUID()])).rows[0];
}
async function worker(db,fn){return db.transaction(async tx=>{
 await tx.query('SET LOCAL ROLE basket_privacy_worker');
 const flags=(await tx.query(`SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolinherit,rolcanlogin,
  EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=pg_roles.oid) AS outgoing_membership,
  pg_has_role(current_user,'basket_api','MEMBER') AS api_member,
  has_schema_privilege(current_user,'basket_v1','CREATE') AS schema_create,
  has_table_privilege(current_user,'basket_v1.wallet_secret','SELECT') AS secret_read,
  has_table_privilege(current_user,'basket_v1.app_session','SELECT') AS session_read
  FROM pg_roles WHERE rolname=current_user`)).rows[0];
 if(!flags||Object.values(flags).some(Boolean))throw new Error('Unsafe privacy worker role');
 return fn(tx);
});}
function recordOf(row){return {version:1,subject_ref:row.subject_ref,scope:'account',effective_at:new Date(row.effective_at).toISOString(),operation_id:row.operation_id};}
export async function processAccountDeletion(db,{operationId,ledger}){
 if(!uuid.test(operationId)||!ledger?.append||!ledger?.find)throw new TypeError('Independent privacy ledger required');
 const row=await worker(db,async tx=>(await tx.query('SELECT * FROM basket_v1.privacy_deletion_state($1)',[operationId])).rows[0]);
 if(!row)throw new Error('Account deletion operation unavailable');
 const requested=recordOf(row);
 await ledger.append(requested);
 const persisted=await ledger.find(row.subject_ref);
 if(!persisted||JSON.stringify(recordOf(persisted))!==JSON.stringify(requested)||!/^[a-f0-9]{64}$/.test(persisted.auth_tag||''))throw new Error('Privacy fence persistence not confirmed');
 const result=await worker(db,async tx=>(await tx.query('SELECT basket_v1.complete_account_deletion($1,$2,$3) AS state',[operationId,row.subject_ref,persisted.auth_tag])).rows[0].state);
 return {operation_id:operationId,state:result,external_ledger:'verified'};
}
export async function applyAccountTombstones(restoredDb,{ledger,checkpoint,requireCheckpoint=false}){
 if(!ledger?.list)throw new TypeError('Independent privacy ledger required before restore exposure');
 if(requireCheckpoint&&!checkpoint)throw new TypeError('Independent privacy completeness checkpoint required');
 // Verify the complete fetched fence set BEFORE touching any restored account.
 const fences=await ledger.list();
 if(checkpoint!==undefined)verifyPrivacyLedgerCheckpoint(fences,checkpoint);
 const map=new Map();
 for(const record of fences){if(map.has(record.subject_ref))throw new Error('Duplicate restore privacy fence');if(record.scope!=='account'||record.version!==1||!/^[a-f0-9]{64}$/.test(record.subject_ref||'')||!/^[a-f0-9]{64}$/.test(record.auth_tag||'')||!uuid.test(record.operation_id)||!Number.isFinite(Date.parse(record.effective_at)))throw new Error('Invalid restore privacy fence');map.set(record.subject_ref,record);}
 return worker(restoredDb,async tx=>{
  const accounts=(await tx.query('SELECT * FROM basket_v1.privacy_restore_accounts()')).rows;
  let purged=0;
  for(const row of accounts){const subject=accountSubjectRef(row.owner_id),fence=map.get(subject);if(!fence)continue;
   const result=(await tx.query('SELECT basket_v1.restore_account_exclusion($1,$2,$3,$4,$5) AS state',[row.owner_id,subject,fence.operation_id,fence.effective_at,fence.auth_tag])).rows[0].state;
   if(result==='purged')purged++;
  }
  return {state:'reconciled',excluded_accounts:purged,fence_count:fences.length};
 });
}
