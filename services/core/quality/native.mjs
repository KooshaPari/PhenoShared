// Private native smoke lane. Never imported by the application.
// Two externally provisioned URLs must target the same FRESH isolated QA DB.
import pg from 'pg';
import assert from 'node:assert/strict';
import { randomUUID,randomBytes } from 'node:crypto';
import { bootstrap,nativeDatabase,assertRuntimeRole } from '../src/database.mjs';
import { createCoreServer,tokenHash } from '../src/service.mjs';
const report={lane:'native PostgreSQL connections and concurrency',status:'BLOCKED',qualification:'native smoke only; process crash/restore and production qualification are separate'};
const adminText=process.env.CORE_QA_ADMIN_DATABASE_URL,runtimeText=process.env.CORE_QA_RUNTIME_DATABASE_URL;
if(!adminText||!runtimeText){report.reason='Two explicitly provisioned isolated native QA connections are unavailable';console.log(JSON.stringify(report,null,2));process.exit(2);}
let admin,db,server,pool,stage='configuration';
try {
  const a=new URL(adminText),r=new URL(runtimeText),name=decodeURIComponent(a.pathname.slice(1)),role=decodeURIComponent(r.username);
  if(!/^shopping_home_qa_[a-z0-9_]+$/.test(name)||a.hostname!==r.hostname||a.port!==r.port||a.pathname!==r.pathname||!/^basket_qa_runtime_[a-z0-9_]+$/.test(role))throw new Error('unsafe_qa_configuration');
  stage='admin_connection';admin=new pg.Client({connectionString:adminText,connectionTimeoutMillis:5000});await admin.connect();
  if((await admin.query("SELECT to_regnamespace('basket_v1') AS existing")).rows[0].existing)throw new Error('requires_fresh_qa_database');
  stage='bootstrap';await bootstrap(admin);
  // Role exists already; never create/login or modify credentials here.
  await admin.query('GRANT basket_api TO "'+role+'"');
  const owner=randomUUID(),other=randomUUID(),capture=randomUUID(),watch=randomUUID(),token=randomBytes(32).toString('base64url');
  for(const id of [owner,other])await admin.query("INSERT INTO basket_v1.account(id,email_ciphertext,timezone,state,created_at) VALUES($1,$2,'America/Los_Angeles','active',now())",[id,Buffer.from('SYNTHETIC-NATIVE-QA')]);
  await admin.query("INSERT INTO basket_v1.app_session(token_hash,owner_id,audience,expires_at) VALUES($1,$2,'shopping-home-core',now()+interval '1 hour')",[tokenHash(token),owner]);
  await admin.query("INSERT INTO basket_v1.capture(id,owner_id,original_url_ciphertext,source_type,status,selected_variant,manual_title,version,created_at) VALUES($1,$2,$3,'retailer','manual_only','{\"quantity\":1}','Synthetic native QA',1,now())",[capture,owner,Buffer.from('SYNTHETIC-SEED-NOT-PRIVATE-URL')]);
  const rule={events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false};
  await admin.query("INSERT INTO basket_v1.watch(id,owner_id,capture_id,rule,rule_version,lifecycle,tracking,currency,version,created_at) VALUES($1,$2,$3,$4,1,'active','manual_only','USD',1,now())",[watch,owner,capture,rule]);
  pool=new pg.Pool({connectionString:runtimeText,max:2,connectionTimeoutMillis:5000});
  const clients=await Promise.all([pool.connect(),pool.connect()]);
  try{
    const pids=[];
    for(const c of clients){await assertRuntimeRole(c);pids.push((await c.query('SELECT pg_backend_pid() AS pid')).rows[0].pid);}
    assert.notEqual(pids[0],pids[1]);report.distinct_native_connections=true;
  }finally{for(const c of clients)c.release();}
  db=nativeDatabase(runtimeText);server=createCoreServer(db);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  async function request(method,path,body,key){const res=await fetch(origin+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':key}:{})},body:body?JSON.stringify(body):undefined});return {status:res.status,body:res.status===204?null:await res.json()};}
  stage='parallel_http';const results=await Promise.all(Array.from({length:8},()=>request('PATCH','/watches/'+watch,{expected_version:1,notes:'native concurrency'},'native-concurrent')));
  report.parallel_statuses=results.map(x=>x.status);
  assert.ok(results.every(x=>x.status===200&&x.body.version===2));stage='receipt_replay';for(const result of results)assert.deepEqual(result,results[0]);
  stage='audit_and_stale';
  assert.equal(Number((await admin.query('SELECT count(*) AS n FROM basket_v1.audit_event')).rows[0].n),1);
  assert.equal((await request('PATCH','/watches/'+watch,{expected_version:1,notes:'stale'},'native-stale')).status,409);
  stage='rollback';await assert.rejects(db.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[owner]);await tx.query("UPDATE basket_v1.watch SET notes='partial' WHERE id=$1",[watch]);await tx.query('SELECT 1/0');}));
  assert.equal((await request('GET','/watches/'+watch)).body.notes,'native concurrency');
  stage='owner_isolation';await db.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[other]);assert.equal((await tx.query('SELECT * FROM basket_v1.watch')).rows.length,0);});
  stage='revocation';assert.equal((await request('DELETE','/session')).status,204);assert.equal((await request('GET','/watches')).status,401);
  report.status='PASS';report.assertions=['separate role-login connections','same-key parallel HTTP one audited commit','stale-version conflict','SQL error rollback','RLS other-owner denial','revoked token denial'];
}catch(error){report.status=error.message==='requires_fresh_qa_database'?'BLOCKED':'FAIL';report.failure_stage=stage;report.failure_type=error.message==='requires_fresh_qa_database'||error.message==='unsafe_qa_configuration'?error.message:error.name;}
finally{if(server)await new Promise(r=>server.close(r));if(db)await db.close();if(pool)await pool.end();if(admin)await admin.end();}
console.log(JSON.stringify(report,null,2));process.exitCode={PASS:0,FAIL:1,BLOCKED:2}[report.status];
