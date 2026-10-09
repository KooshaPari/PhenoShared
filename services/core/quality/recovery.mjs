// Local disposable native PostgreSQL only; never operates against cloud/private data.
import pg from 'pg';
import assert from 'node:assert/strict';
import { fork,spawnSync } from 'node:child_process';
import { randomUUID,randomBytes } from 'node:crypto';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { tokenHash } from '../src/service.mjs';
const report={lane:'disposable native crash and restore',status:'BLOCKED',assertions:[],qualification:'synthetic local PostgreSQL only; no provider recovery or production release'};
let admin,child,dir,stage='configuration';
const adminUrl=new URL(process.env.CORE_QA_ADMIN_DATABASE_URL||'http://unconfigured');
const runtimeUrl=new URL(process.env.CORE_QA_RUNTIME_DATABASE_URL||'http://unconfigured');
function safe(url){return url.hostname==='127.0.0.1'&&/^shopping_home_qa_[a-z0-9_]+$/.test(url.pathname.slice(1));}
function command(name,args,extra={}){
  const result=spawnSync(join(process.env.PG_QA_BIN,name),args,{encoding:'utf8',timeout:30000,...extra});
  if(result.error||result.status!==0)throw new Error('qa_command_failed');
}
async function connect(url){const c=new pg.Client({connectionString:url.href,connectionTimeoutMillis:5000});await c.connect();return c;}
function event(proc,name){return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>finish(new Error('child_event_deadline')),10000);
  const onMessage=m=>{if(m.event===name)finish(null,m);};
  const onExit=()=>finish(new Error('unexpected_child_exit'));
  function finish(error,value){clearTimeout(timer);proc.off('message',onMessage);proc.off('exit',onExit);error?reject(error):resolve(value);}
  proc.on('message',onMessage);proc.on('exit',onExit);
});}
async function start(fault='',url=runtimeUrl){
  child=fork(new URL('./recovery-child.mjs',import.meta.url),[],{env:{PATH:process.env.PATH,CORE_QA_RUNTIME_DATABASE_URL:url.href,CORE_QA_PRIVATE_FAULT:fault},stdio:['ignore','ignore','ignore','ipc']});
  const ready=await event(child,'listening');return 'http://127.0.0.1:'+ready.port;
}
async function stop(signal){if(!child)return;const p=child;child=null;const exited=new Promise(r=>p.once('exit',r));signal?p.kill(signal):p.send({event:'stop'});await exited;}
async function request(origin,token,method,path,body,key,version){
  const response=await fetch(origin+path,{method,signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{}),...(key?{'Idempotency-Key':key}:{}),...(version?{'If-Match':'"'+version+'"'}:{})},body:body?JSON.stringify(body):undefined});
  return {status:response.status,body:response.status===204?null:await response.json()};
}
try{
  if(!safe(adminUrl)||!safe(runtimeUrl)||adminUrl.host!==runtimeUrl.host||adminUrl.pathname!==runtimeUrl.pathname||!/^basket_qa_runtime_[a-z0-9_]+$/.test(runtimeUrl.username)||!process.env.PG_QA_BIN||!process.env.PG_QA_DATA)throw new Error('unsafe_qa_configuration');
  stage='seed';admin=await connect(adminUrl);
  assert.equal((await admin.query('SELECT version FROM basket_v1.core_migration_receipt')).rows[0].version,'core-access-0.8');
  const owner=randomUUID(),other=randomUUID(),capture=randomUUID(),watch=randomUUID();
  const token=randomBytes(32).toString('base64url'),liveToken=randomBytes(32).toString('base64url'),otherToken=randomBytes(32).toString('base64url');
  for(const id of [owner,other])await admin.query("INSERT INTO basket_v1.account(id,email_ciphertext,timezone,state,created_at) VALUES($1,$2,'UTC','active',now())",[id,Buffer.from('SYNTHETIC-RECOVERY')]);
  for(const [value,id] of [[token,owner],[liveToken,owner],[otherToken,other]])await admin.query("INSERT INTO basket_v1.app_session(token_hash,owner_id,audience,expires_at) VALUES($1,$2,'shopping-home-core',now()+interval '1 hour')",[tokenHash(value),id]);
  await admin.query("INSERT INTO basket_v1.capture(id,owner_id,original_url_ciphertext,source_type,status,selected_variant,manual_title,version,created_at) VALUES($1,$2,$3,'retailer','manual_only','{\"quantity\":1}','Synthetic recovery',1,now())",[capture,owner,Buffer.from('SYNTHETIC')]);
  await admin.query("INSERT INTO basket_v1.watch(id,owner_id,capture_id,rule,rule_version,lifecycle,tracking,currency,version,created_at) VALUES($1,$2,$3,$4,1,'active','manual_only','USD',1,now())",[watch,owner,capture,{events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false}]);
  const path='/watches/'+watch,body={expected_version:1,notes:'committed recovery'},key='recovery-commit';
  stage='kill_before_commit';let origin=await start('before_commit');
  let reached=event(child,'before_commit');let pending=request(origin,token,'PATCH',path,body,key).then(()=>false,()=>true);
  await reached;await stop('SIGKILL');assert.equal(await pending,true);
  // A new transaction waits for the dead backend's row lock, then observes rollback.
  const before=await admin.query('SELECT notes,version FROM basket_v1.watch WHERE id=$1 FOR UPDATE',[watch]);
  assert.equal(Number(before.rows[0].version),1);assert.equal(before.rows[0].notes,null);
  assert.equal(Number((await admin.query('SELECT count(*) AS n FROM basket_v1.command_receipt WHERE owner_id=$1',[owner])).rows[0].n),0);
  assert.equal(Number((await admin.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE subject_owner_id=$1',[owner])).rows[0].n),0);
  report.assertions.push('SIGKILL before commit rolls back write, receipt and audit');
  stage='kill_after_commit_before_response';origin=await start('after_commit');reached=event(child,'after_commit');pending=request(origin,token,'PATCH',path,body,key).then(()=>false,()=>true);
  await reached;await stop('SIGKILL');assert.equal(await pending,true);
  assert.equal(Number((await admin.query('SELECT version FROM basket_v1.watch WHERE id=$1',[watch])).rows[0].version),2);
  origin=await start();const replay=await request(origin,token,'PATCH',path,body,key);
  assert.equal(replay.status,200);assert.equal(replay.body.version,2);
  assert.equal(Number((await admin.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE subject_owner_id=$1',[owner])).rows[0].n),1);
  report.assertions.push('lost response after committed write replays without a second audit');
  stage='database_immediate_restart';await stop();await admin.end();admin=null;
  command('pg_ctl',['-D',process.env.PG_QA_DATA,'-m','immediate','stop']);
  command('pg_ctl',['-D',process.env.PG_QA_DATA,'-l',join(process.env.PG_QA_DATA,'recovery.log'),'-o','-h 127.0.0.1 -p '+adminUrl.port+' -k '+tmpdir(),'start']);
  admin=await connect(adminUrl);origin=await start();assert.deepEqual(await request(origin,token,'PATCH',path,body,key),replay);
  assert.equal(Number((await admin.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE subject_owner_id=$1',[owner])).rows[0].n),1);
  report.assertions.push('immediate PostgreSQL shutdown and WAL recovery preserve committed receipt');
  stage='delete_and_revoke';const deletion=await request(origin,token,'DELETE',path,null,'recovery-delete',2);
  assert.equal(deletion.status,202);assert.equal(deletion.body.status,'blocked');
  assert.equal((await request(origin,liveToken,'GET',path)).status,404);
  assert.equal((await request(origin,token,'DELETE','/session')).status,204);
  await stop();
  stage='backup_restore';dir=await mkdtemp(join(tmpdir(),'shopping-home-qa-backup-'));
  const backup=join(dir,'synthetic.dump'),restoreName='shopping_home_qa_restore_'+Date.now();
  const pgEnv={...process.env,PGHOST:adminUrl.hostname,PGPORT:adminUrl.port,PGUSER:decodeURIComponent(adminUrl.username),PGPASSWORD:decodeURIComponent(adminUrl.password),PGDATABASE:adminUrl.pathname.slice(1)};
  command('pg_dump',['-Fc','-f',backup],{env:pgEnv});
  command('createdb',[restoreName],{env:pgEnv});
  command('pg_restore',['--exit-on-error','--dbname',restoreName,backup],{env:pgEnv});
  const restoredRuntime=new URL(runtimeUrl);restoredRuntime.pathname='/'+restoreName;
  origin=await start('',restoredRuntime);
  assert.equal((await request(origin,token,'GET','/watches')).status,401);
  assert.equal((await request(origin,liveToken,'GET',path)).status,404);
  assert.deepEqual(await request(origin,liveToken,'GET','/operations/'+deletion.body.id),{status:200,body:deletion.body});
  assert.equal((await request(origin,otherToken,'GET','/operations/'+deletion.body.id)).status,404);
  assert.equal((await request(origin,otherToken,'GET',path)).status,404);
  const restoredAdmin=new URL(adminUrl);restoredAdmin.pathname='/'+restoreName;
  const restored=await connect(restoredAdmin);
  try{
    assert.equal((await restored.query('SELECT lifecycle FROM basket_v1.watch WHERE id=$1',[watch])).rows[0].lifecycle,'deleted');
    assert.equal(Number((await restored.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE subject_owner_id=$1',[owner])).rows[0].n),2);
  }finally{await restored.end();}
  report.assertions.push('pg_dump/pg_restore retain deletion hiding, blocked operation, revoked session and owner isolation');
  report.status='PASS';
}catch(error){report.status=stage==='configuration'?'BLOCKED':'FAIL';report.failure_stage=stage;report.failure_type=error.name;}
finally{if(child)await stop('SIGKILL');if(admin)await admin.end();if(dir)await rm(dir,{recursive:true,force:true});}
console.log(JSON.stringify(report,null,2));process.exitCode={PASS:0,FAIL:1,BLOCKED:2}[report.status];
