// Native worker qualification in its own disposable loopback database.
// No live sources, emails, application credentials, or inherited test database writes.
import pg from 'pg';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {bootstrap} from '../src/database.mjs';
import {ingestObservation,bindWatchContext,contextFingerprint} from '../../worker/source.mjs';
import {evaluateObservation,dispatchAlerts,enqueueEpisode} from '../../worker/alerts.mjs';
import {scheduleWallet,runWalletReminders,revalidateWalletReminder} from '../../worker/wallet.mjs';
const report={lane:'native PostgreSQL restricted worker integration',status:'BLOCKED',qualification:'synthetic native worker evidence; no live source, external provider, device, crash recovery or release approval'};
const adminText=process.env.CORE_QA_ADMIN_DATABASE_URL,runtimeText=process.env.CORE_QA_RUNTIME_DATABASE_URL;
if(!adminText||!runtimeText){report.reason='Explicit isolated native QA connections unavailable';console.log(JSON.stringify(report));process.exit(2)}
let control,admin,pool,dbName,loginCreated=false,stage='configuration';
const login='basket_worker_qa_ci';
try {
 const a=new URL(adminText),r=new URL(runtimeText);
 if(!['127.0.0.1','localhost','[::1]'].includes(a.hostname)||a.hostname!==r.hostname||a.port!==r.port||a.pathname!==r.pathname||
 !/^shopping_home_qa_[a-z0-9_]+$/.test(decodeURIComponent(a.pathname.slice(1))))throw Error('unsafe_qa_configuration');
 const {bootstrapWorkers,assertWorkerRole,workerDatabase}=await import('../../worker/database.mjs');
 stage='provision';control=new pg.Client({connectionString:adminText,connectionTimeoutMillis:5000});await control.connect();
 if((await control.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[login])).rows.length)throw Error('requires_unused_worker_login');
 const password=randomBytes(32).toString('base64url');
 await control.query(`CREATE ROLE ${login} LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION INHERIT PASSWORD '${password}'`);loginCreated=true;
 dbName='shopping_home_qa_workers_'+randomUUID().replaceAll('-','');
 await control.query('CREATE DATABASE "'+dbName+'"');
 a.pathname='/'+dbName;admin=new pg.Client({connectionString:a.toString(),connectionTimeoutMillis:5000});await admin.connect();
 stage='bootstrap';await bootstrap(admin);await bootstrapWorkers(admin);
 await admin.query(`GRANT basket_worker TO ${login}`);
 r.pathname='/'+dbName;r.username=login;r.password=password;
 pool=new pg.Pool({connectionString:r.toString(),max:8,connectionTimeoutMillis:5000});
 const clients=await Promise.all([pool.connect(),pool.connect()]);
 try {
  for(const c of clients)await assertWorkerRole(c);
  const pids=await Promise.all(clients.map(c=>c.query('SELECT pg_backend_pid() pid')));
  assert.notEqual(pids[0].rows[0].pid,pids[1].rows[0].pid);
  const flags=(await clients[0].query(`SELECT r.rolsuper,r.rolbypassrls,r.rolcreatedb,r.rolcreaterole,
    pg_has_role(current_user,'basket_api','MEMBER') shopper_member
    FROM pg_roles r WHERE r.rolname=current_user`)).rows[0];
  assert.equal(flags.rolsuper,false);assert.equal(flags.rolbypassrls,false);assert.equal(flags.rolcreatedb,false);assert.equal(flags.rolcreaterole,false);assert.equal(flags.shopper_member,false);
  report.separate_native_connections=true;report.worker_login_excludes_shopper_role=true;
 }finally{for(const c of clients)c.release()}
 const db=workerDatabase(pool);
 const owner=randomUUID(),other=randomUUID(),retailer=randomUUID(),policy=randomUUID(),product=randomUUID(),variant=randomUUID(),capture=randomUUID(),watch=randomUUID(),wallet=randomUUID();
 const now='2026-10-05T16:00:00Z';
 stage='synthetic_fixture';
 for(const id of [owner,other])await admin.query("INSERT INTO basket_v1.account(id,email_ciphertext,timezone,state,created_at) VALUES($1,$2,'America/Los_Angeles','active',$3)",[id,Buffer.from('SYNTHETIC-NO-EMAIL'),now]);
 await admin.query("INSERT INTO basket_v1.retailer(id,name,candidate_domains,price_stock_status,sale_status,version) VALUES($1,'Synthetic native source','[]','supported','unassessed',1)",[retailer]);
 await admin.query("INSERT INTO basket_v1.source_policy(id,retailer_id,version,methods,permitted_uses,retention_days,authority_ref) VALUES($1,$2,1,'[\"test_fixture\"]','[\"isolated_test\"]',1,'synthetic native worker QA')",[policy,retailer]);
 await admin.query("INSERT INTO basket_v1.retailer_product(id,retailer_id,retailer_product_key,canonical_url,title,version) VALUES($1,$2,'synthetic','https://merchant.test/synthetic','Synthetic',1)",[product,retailer]);
 await admin.query("INSERT INTO basket_v1.retailer_variant(id,retailer_id,product_id,normalized_variant_key,raw_selection,normalized_selection,version) VALUES($1,$2,$3,'S','{}','{}',1)",[variant,retailer,product]);
 await admin.query("INSERT INTO basket_v1.capture(id,owner_id,original_url_ciphertext,source_type,status,selected_variant,local_variant_id,manual_title,version,created_at) VALUES($1,$2,$3,'retailer','resolved','{}',$4,'Synthetic',1,$5)",[capture,owner,Buffer.from('SYNTHETIC-NOT-PRIVATE-URL'),variant,now]);
 await admin.query(`INSERT INTO basket_v1.watch(id,owner_id,capture_id,local_variant_id,rule,rule_version,lifecycle,tracking,baseline_minor,alert_floor_minor,currency,version,created_at)
 VALUES($1,$2,$3,$4,'{"events":["any_drop"],"currency":"USD","delivery":"immediate","restock_enabled":false}',1,'active','confirmed',12000,12000,'USD',1,$5)`,[watch,owner,capture,variant,now]);
 await admin.query(`INSERT INTO basket_v1.wallet_item(id,owner_id,retailer_id,kind,primary_value,amount_minor,currency,has_code,expiry_precision,expiry_date,expiry_timezone,timezone_assumed,terms,status,source,value_origin,reminder_days,muted,version,created_at)
 VALUES($1,$2,$3,'promotional_credit','amount',4000,'USD',false,'date','2026-11-02','America/Los_Angeles',false,'{}','active','user_entered','existing_promotional_value','[14,7,3,1]',false,1,$4)`,[wallet,owner,retailer,now]);
 await admin.query("INSERT INTO basket_v1.source_runtime(retailer_id,enabled,access,remaining_requests,region,state) VALUES($1,true,'allowed_test_only',100,'US','active')",[retailer]);
 const base={local_variant_id:variant,policy_id:policy,variant:'S',variant_specific:true,region:'US',price_minor:12000,currency:'USD',stock:'in_stock',observed_at:now,evidence_ref:'synthetic-native-transport'};
 await db.transaction(async tx=>{
  await tx.query('SET LOCAL ROLE basket_source_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[owner]);
  await bindWatchContext(tx,{watchId:watch,ownerId:owner,local_variant_id:variant,
   context_fingerprint:contextFingerprint(base),audience:'public',region:'US',currency:'USD'});
 });
 await ingestObservation(db,{...base,receipt_key:'synthetic-seed'},{onAccepted:evaluateObservation});
 stage='parallel_ingestion';
 const duplicate={...base,price_minor:10000,observed_at:'2026-10-05T17:00:00Z',receipt_key:'native-concurrent-observation'};
 const rows=await Promise.all(Array.from({length:8},()=>ingestObservation(db,duplicate,{onAccepted:evaluateObservation})));
 assert.equal(new Set(rows.map(row=>row.id)).size,1);
 assert.equal(Number((await admin.query('SELECT count(*) n FROM basket_v1.alert_episode')).rows[0].n),1);
 assert.equal(Number((await admin.query('SELECT count(*) n FROM basket_v1.notification_outbox')).rows[0].n),1);
 stage='parallel_provider';
 const submissions=new Map();
 const provider={async submit({deliveryKey}){submissions.set(deliveryKey,(submissions.get(deliveryKey)||0)+1);return {state:'delivered',messageId:'synthetic-'+randomUUID()}},async lookup(){return null}};
 await Promise.all(Array.from({length:8},()=>dispatchAlerts(db,provider,{now:'2026-10-05T17:00:00Z'})));
 assert.equal([...submissions.values()].reduce((a,b)=>a+b,0),1);
 assert.equal((await admin.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'delivered');
 stage='transaction_rollback';
 const selectedContext=contextFingerprint(base);
 const beforeState=(await admin.query('SELECT * FROM basket_v1.alert_evaluation_state WHERE watch_id=$1 AND context_fingerprint=$2',[watch,selectedContext])).rows[0];
 assert.ok(beforeState,'exact bound alert context must have persisted state');
 assert.equal(Number(beforeState.floor_minor),10000);
 const beforeOutbox=(await admin.query('SELECT count(*) n FROM basket_v1.notification_outbox')).rows[0].n;
 await assert.rejects(ingestObservation(db,{...base,price_minor:9000,observed_at:'2026-10-05T18:00:00Z',receipt_key:'native-rollback'},{onAccepted:async(tx,row,previous,opts)=>{await evaluateObservation(tx,row,previous,opts);throw Error('synthetic-before-commit')}}));
 assert.equal(Number((await admin.query("SELECT count(*) n FROM basket_v1.observation WHERE receipt_key='native-rollback'")).rows[0].n),0);
 assert.equal(Number((await admin.query('SELECT count(*) n FROM basket_v1.alert_episode')).rows[0].n),1);
 const afterState=(await admin.query('SELECT * FROM basket_v1.alert_evaluation_state WHERE watch_id=$1 AND context_fingerprint=$2',[watch,selectedContext])).rows[0];
 assert.deepEqual(afterState,beforeState,'rollback preserves observation pointer, prior stock, time, baseline and notified floor');
 assert.equal((await admin.query('SELECT count(*) n FROM basket_v1.notification_outbox')).rows[0].n,beforeOutbox,'rollback leaves no additional delivery row');
 stage='calendar_and_wallet_concurrency';
 const walletDb={transaction:fn=>db.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_wallet_worker');return fn(tx)})};
 const args={ownerId:owner,walletId:wallet,now};
 const schedules=await Promise.all([scheduleWallet(walletDb,args),scheduleWallet(walletDb,args)]);
 assert.equal(schedules[0].jobs.find(row=>row.window_days===1).at,'2026-11-01T17:00:00.000Z');
 assert.equal(schedules[0].jobs.find(row=>row.window_days===3).at,'2026-10-30T16:00:00.000Z');
 const generated=await Promise.all(Array.from({length:8},()=>runWalletReminders(walletDb,{...args,now:'2026-10-19T16:00:00Z',enqueue:enqueueEpisode})));
 assert.equal(generated.reduce((sum,row)=>sum+row.queued,0),1);
 const revalidate=async(tx,row)=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[row.owner_id]);return revalidateWalletReminder(tx,row,'2026-10-19T16:00:00Z')};
 await Promise.all(Array.from({length:8},()=>dispatchAlerts(db,provider,{now:'2026-10-19T16:00:00Z',revalidate})));
 assert.equal([...submissions.values()].reduce((a,b)=>a+b,0),2);
 assert.ok([...submissions.values()].every(count=>count===1));
 stage='wallet_owner_isolation';
 assert.deepEqual(await scheduleWallet(walletDb,{...args,ownerId:other}),{jobs:[]});
 await db.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_wallet_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[other]);assert.equal((await tx.query('SELECT id FROM basket_v1.wallet_item')).rows.length,0);await tx.query('SAVEPOINT vault_denial');await assert.rejects(tx.query('SELECT * FROM basket_v1.wallet_secret'));await tx.query('ROLLBACK TO SAVEPOINT vault_denial');});
 report.status='PASS';report.assertions=['non-superuser non-bypass distinct worker connections without shopper membership','eight concurrent observation retries produce one episode and outbox','eight concurrent dispatchers submit once to controlled provider','SQL callback failure rolls back observation episode outbox and floor','native DST calendar scheduling and concurrent window uniqueness','concurrent Wallet generation and delivery once','other-owner Wallet denial and vault table denial'];
}catch(error){report.status=['unsafe_qa_configuration','requires_unused_worker_login'].includes(error.message)?'BLOCKED':'FAIL';report.failure_stage=stage;report.failure_type=['unsafe_qa_configuration','requires_unused_worker_login'].includes(error.message)?error.message:error.name;}
finally {
 if(pool)await pool.end().catch(()=>{});if(admin)await admin.end().catch(()=>{});
 if(control){
  if(dbName)try{await control.query('DROP DATABASE IF EXISTS "'+dbName+'"')}catch{report.cleanup_database='FAILED';report.status='FAIL'}
  if(loginCreated)try{await control.query('DROP ROLE '+login)}catch{report.cleanup_login='FAILED';report.status='FAIL'}
  await control.end().catch(()=>{});
 }
}
console.log(JSON.stringify(report,null,2));process.exitCode={PASS:0,FAIL:1,BLOCKED:2}[report.status];
