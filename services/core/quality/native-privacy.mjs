// Actual isolated account deletion + independent native ledger + pg_dump/restore.
import pg from 'pg';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {qaConnection} from './native-alpha-environment.mjs';
import {processAccountDeletion,applyAccountTombstones} from '../../worker/privacy.mjs';
import {bootstrapPrivacyLedger,createPostgresPrivacyLedger,privacyLedgerCheckpoint} from '../../worker/privacy-ledger.mjs';
const execute=promisify(execFile);
export function privatePool(url){const pool=new pg.Pool({connectionString:qaConnection(url).href,max:4,connectionTimeoutMillis:4000});return {pool,query:(sql,args)=>pool.query(sql,args),transaction:async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}},close:()=>pool.end()};}
async function pgTool(name,args,url){
 const target=qaConnection(url);
 try{await execute(name,args,{timeout:30000,maxBuffer:1024*1024,env:{PATH:process.env.PATH,PGHOST:target.hostname,PGPORT:target.port,PGUSER:decodeURIComponent(target.username),PGPASSWORD:decodeURIComponent(target.password),PGDATABASE:target.pathname.slice(1)}});}
 catch{throw Error('isolated_'+name+'_failed');}
}
export async function createNativePrivacy(env){
 if(!env.native)throw Error('native_privacy_environment_required');
 const adminURL=qaConnection(env.native.adminURL),control=privatePool(adminURL.href),suffix=randomUUID().replaceAll('-','');
 const ledgerName='shopping_home_qa_ledger_'+suffix,roles=['basket_qa_privacy_'+suffix,'basket_qa_ledger_'+suffix];
 const created=[],databases=[],connections=[],backups=new Map();let dir,restored,closed=false,trustedCheckpoint;
 const urls=roles.map(role=>{const u=new URL(adminURL);u.username=role;u.password=randomBytes(32).toString('base64url');return u;});
 async function cleanup(){if(closed)return;closed=true;for(const db of connections.reverse())await db.close();for(const name of databases.reverse())await control.query('DROP DATABASE "'+name+'"');for(const role of created.reverse())await control.query('DROP ROLE "'+role+'"');await control.close();if(dir)await rm(dir,{recursive:true,force:true});}
 try{
  for(const [i,role]of roles.entries()){await control.query(`CREATE ROLE "${role}" LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION INHERIT PASSWORD '${urls[i].password}'`);created.push(role);}
  await control.query('GRANT basket_privacy_worker TO "'+roles[0]+'"');
  await control.query('CREATE DATABASE "'+ledgerName+'"');databases.push(ledgerName);
  const ledgerAdminURL=new URL(adminURL);ledgerAdminURL.pathname='/'+ledgerName;
  const ledgerAdmin=privatePool(ledgerAdminURL.href);connections.push(ledgerAdmin);await bootstrapPrivacyLedger(ledgerAdmin);
  await control.query('GRANT basket_privacy_ledger TO "'+roles[1]+'"');
  urls[1].pathname='/'+ledgerName;
  const ledgerDb=privatePool(urls[1].href),privacyDb=privatePool(urls[0].href);connections.push(ledgerDb,privacyDb);
  const ledger=createPostgresPrivacyLedger(ledgerDb,{integrityKey:randomBytes(32)});
  // This test-owned checkpoint is outside the application backup. Production
  // needs independently administered custody/latestness and serialized cutover.
  trustedCheckpoint=privacyLedgerCheckpoint(await ledger.list());
  dir=await mkdtemp(join(tmpdir(),'shopping-home-qa-privacy-'));
  const originalClose=env.close;env.close=async()=>{try{await cleanup();}finally{await originalClose();}};
  return {ledger,ledgerDb,ledgerAdmin,privacyDb,close:cleanup,
   async backup(name){if(typeof name!=='string'||!/^[a-z0-9-]{1,64}$/.test(name)||backups.has(name))throw Error('bounded_unique_backup_name_required');const file=join(dir,name+'.dump');await pgTool('pg_dump',['--format=custom','--file',file],adminURL.href);backups.set(name,file);console.error(JSON.stringify({lane:'native-account-restore',stage:'actual_backup',name}));return {backed_up:true};},
   async deleteAccount(actor){
    const row=(await env.admin.query('SELECT version FROM basket_v1.account WHERE id=$1',[env.id(actor)])).rows[0];
    const response=await env.request(actor,'DELETE','/me',null,{'Idempotency-Key':randomUUID(),'If-Match':'"'+row.version+'"'});
    if(response.status!==202||!response.body?.id)throw Error('actual_account_delete_request_failed');
    const completed=await processAccountDeletion(privacyDb,{operationId:response.body.id,ledger});
    if(completed.state!=='purged')throw Error('actual_account_purge_failed');
    trustedCheckpoint=privacyLedgerCheckpoint(await ledger.list());return response;
   },
   async restore(name,apply){if(apply!==true||!backups.has(name))throw Error('restore_fence_required');if(restored)throw Error('one_isolated_restore_per_reset');
    const restoreName='shopping_home_qa_restore_'+randomUUID().replaceAll('-','');await control.query('CREATE DATABASE "'+restoreName+'"');databases.push(restoreName);
    // pg_restore reinstates global API/worker grants, so database CONNECT is
    // denied before any restored rows exist. Only the dedicated fence login
    // may connect; the isolated admin remains available for recovery tooling.
    await control.query('REVOKE CONNECT ON DATABASE "'+restoreName+'" FROM PUBLIC');
    await control.query('GRANT CONNECT ON DATABASE "'+restoreName+'" TO "'+roles[0]+'"');
    const restoredAdminURL=new URL(adminURL);restoredAdminURL.pathname='/'+restoreName;
    await pgTool('pg_restore',['--exit-on-error','--dbname',restoreName,backups.get(name)],restoredAdminURL.href);
    const privacyURL=new URL(urls[0]);privacyURL.pathname='/'+restoreName;
    const restoredPrivacy=privatePool(privacyURL.href),restoredAdmin=privatePool(restoredAdminURL.href);connections.push(restoredPrivacy,restoredAdmin);
    const runtimeURL=new URL(env.native.runtimeURL);runtimeURL.pathname='/'+restoreName;
    async function assertApiQuarantined(stage){
     const client=new pg.Client({connectionString:runtimeURL.href,connectionTimeoutMillis:4000});
     let denied=false;
     try{await client.connect();}catch(error){if(error.code!=='42501')throw Error('restore_quarantine_unexpected_connection_failure');denied=true;}
     finally{await client.end();}
     if(!denied)throw Error('restore_api_connection_not_quarantined');
     console.error(JSON.stringify({lane:'native-account-restore',stage,api_connection_sqlstate:'42501'}));
    }
    await assertApiQuarantined('before_fence_api_connect_denied');
    const reconciliation=await applyAccountTombstones(restoredPrivacy,{ledger,checkpoint:trustedCheckpoint,requireCheckpoint:true});
    await assertApiQuarantined('after_fence_api_connect_denied');
    // The restored database is exposed for inspection only AFTER service fencing.
    restored={admin:restoredAdmin,privacy:restoredPrivacy};console.error(JSON.stringify({lane:'native-account-restore',stage:'actual_restore_fenced',excluded_accounts:reconciliation.excluded_accounts}));return {restored:true,...reconciliation};
   },
   async inspect(){if(!restored)throw Error('fenced_restore_required');const out={};
    for(const actor of env.tokens.keys()){
     const owner=env.id(actor);let count=0;
     for(const table of ['capture','watch','wallet_item','app_session','command_receipt','observation','retailer_follow','user_preferences','retailer_offer'])count+=Number((await restored.admin.query('SELECT count(*) AS n FROM basket_v1.'+table+' WHERE owner_id=$1',[owner])).rows[0].n);
     const secrets=(await restored.admin.query('SELECT s.ciphertext FROM basket_v1.wallet_secret s WHERE s.owner_id=$1',[owner])).rows;
     out[actor+'_visible_records']=count;out[actor+'_secret_values']=secrets.map(s=>Buffer.from(s.ciphertext).toString('hex'));
    }
    return out;
   }};
 }catch(error){await cleanup();throw error;}
}
export async function nativePrivacyAction(env,state,action,p){
 if(!['backup','delete_account','restore_isolated'].includes(action)&&!(action==='inspect'&&p.kind==='database'&&env.nativePrivacy))return null;
 env.nativePrivacy??=await createNativePrivacy(env);
 if(action==='backup')return env.nativePrivacy.backup(p.name);
 if(action==='delete_account')return env.nativePrivacy.deleteAccount(p.actor);
 if(action==='restore_isolated')return env.nativePrivacy.restore(p.name,p.apply_tombstones);
 return env.nativePrivacy.inspect();
}
