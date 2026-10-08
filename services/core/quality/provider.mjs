// Private Neon QA lane. Bootstrap/admin credentials are deliberately unavailable.
import assert from 'node:assert/strict';
import { nativeDatabase,assertRuntimeRole } from '../src/database.mjs';
import { createCoreServer } from '../src/service.mjs';
const report={lane:'Neon PostgreSQL 17 native runtime',status:'BLOCKED',qualification:'synthetic isolated QA branch only; not production or provider disaster recovery'};
let db,server,stage='configuration';
try{
  if(!process.env.CORE_QA_PROVIDER_FIXTURE){report.reason='Approved restricted QA fixture secret is unavailable';console.log(JSON.stringify(report,null,2));process.exit(2);}
  const fixture=JSON.parse(process.env.CORE_QA_PROVIDER_FIXTURE),url=new URL(fixture.runtime_url);
  const qaHost='ep-twilight-breeze-a4pggxwp.us-east-1.aws.neon.tech';
  if(![qaHost,'ep-twilight-breeze-a4pggxwp-pooler.us-east-1.aws.neon.tech'].includes(url.hostname)||url.pathname!=='/shopping_home_qa_20261008'||url.username!=='basket_qa_runtime_restricted_20261008')throw new Error('unsafe_qa_configuration');
  // Normalize only the same pinned QA branch to its direct native endpoint.
  url.hostname=qaHost;url.searchParams.set('sslmode','verify-full');
  stage='role_and_connections';db=nativeDatabase(url.href);
  const pids=await Promise.all([db.transaction(async tx=>{await assertRuntimeRole(tx);return Number((await tx.query('SELECT pg_backend_pid() AS pid')).rows[0].pid);}),db.transaction(async tx=>{await assertRuntimeRole(tx);return Number((await tx.query('SELECT pg_backend_pid() AS pid')).rows[0].pid);})]);
  assert.notEqual(pids[0],pids[1]);
  server=createCoreServer(db);await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port,path='/watches/'+fixture.watch;
  async function request(token,method,target,body,key){const res=await fetch(origin+target,{method,signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json','Idempotency-Key':key}:{})},body:body?JSON.stringify(body):undefined});return {status:res.status,body:res.status===204?null:await res.json()};}
  stage='parallel_idempotency';const body={expected_version:1,notes:'synthetic Neon QA'};
  const results=await Promise.all(Array.from({length:8},()=>request(fixture.token,'PATCH',path,body,'provider-concurrent')));
  report.parallel_statuses=results.map(x=>x.status);assert.ok(results.every(x=>x.status===200&&x.body.version===2));for(const result of results)assert.deepEqual(result,results[0]);
  stage='audit_and_version';await db.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[fixture.owner]);assert.equal(Number((await tx.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE subject_owner_id=$1',[fixture.owner])).rows[0].n),1);});
  assert.equal((await request(fixture.token,'PATCH',path,{expected_version:1,notes:'stale'},'provider-stale')).status,409);
  stage='owner_isolation';assert.equal((await request(fixture.other_token,'GET',path)).status,404);
  stage='sql_rollback';await assert.rejects(db.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[fixture.owner]);await tx.query("UPDATE basket_v1.watch SET notes='partial' WHERE id=$1",[fixture.watch]);await tx.query('SELECT 1/0');}));
  assert.equal((await request(fixture.token,'GET',path)).body.notes,'synthetic Neon QA');
  stage='revocation';assert.equal((await request(fixture.token,'DELETE','/session')).status,204);assert.equal((await request(fixture.token,'GET',path)).status,401);
  report.status='PASS';report.assertions=['restricted native login and separate backend connections','eight same-key HTTP requests, one audit','stale-version conflict','other-owner denial','SQL rollback','revocation'];
}catch(error){report.status=stage==='configuration'?'BLOCKED':'FAIL';report.failure_stage=stage;report.failure_type=error.name;}
finally{if(server)await new Promise(r=>server.close(r));if(db)await db.close();}
console.log(JSON.stringify(report,null,2));process.exitCode={PASS:0,FAIL:1,BLOCKED:2}[report.status];
