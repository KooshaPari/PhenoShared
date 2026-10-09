// Native worker crash evidence; controlled source only, no merchant network.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {nativeAlphaEnvironment} from './native-alpha-environment.mjs';
import {parseNativeArguments} from './driver-native.mjs';
import {planChecks,claimDueChecks,startSourceAttempt,completeSourceAttempt,recoverExpiredSourceLeases} from '../../worker/source.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
async function crash(env,phase,now){
 const child=fork(new URL('./native-resilience-child.mjs',import.meta.url),[],{execArgv:[],stdio:['ignore','ignore','ignore','ipc'],env:{PATH:process.env.PATH,CORE_QA_RUNTIME_DATABASE_URL:env.native.runtimeURL,CORE_QA_WORKER_DATABASE_URL:env.native.workerURL,CORE_QA_SINK_DATABASE_URL:env.native.sinkURL}});
 const event=name=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill('SIGKILL');finish(Error('source_child_deadline'));},8000);const message=m=>{if(m.event===name)finish(null,m);else if(m.event==='failed')finish(Error('source_child_failed:'+m.type+':'+m.code));};const exit=()=>finish(Error('source_child_exited'));function finish(error,value){clearTimeout(timer);child.off('message',message);child.off('exit',exit);error?reject(error):resolve(value);}child.on('message',message);child.on('exit',exit);});
 try{await event('ready');const paused=event('fault_reached');child.send({event:'work',seq:1,kind:'source_lease_crash',input:{phase},now});const boundary=await paused;const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));child.kill('SIGKILL');const exit=await exited;assert.equal(exit.signal,'SIGKILL');console.error(JSON.stringify({lane:'native-source-lease',phase,pid:child.pid,signal:exit.signal}));return boundary.lease;}
 finally{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');}
}
export async function runNativeSourceLeaseCases({adminURL}){
 const results=[];
 for(const phase of ['reserved','started']){
  const env=await nativeAlphaEnvironment(fixture,undefined,{adminURL});
  try{
   const now=fixture.clock,after='2026-10-05T16:00:02Z';
   await planChecks(env.workerAdapter,[{local_variant_id:env.id('variant-a-S'),policy_id:env.id('source-a'),due_at:now,deadline_at:'2026-10-05T16:10:00Z',context_fingerprint:'synthetic-context'}]);
   const before=Number((await env.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime WHERE retailer_id=$1',[env.id('retailer-a')])).rows[0].remaining_requests);
   const lease=await crash(env,phase,now);
   assert.equal((await claimDueChecks(env.workerAdapter,{now,workerId:'concurrent-second',dispatchLimit:1})).length,0,'live persisted lease cannot be reclaimed');
   const recovered=await recoverExpiredSourceLeases(env.workerAdapter,{now:after});assert.equal(recovered.length,1);assert.equal(recovered[0].state,phase==='reserved'?'due':'unknown');
   await assert.rejects(completeSourceAttempt(env.workerAdapter,lease,{price_minor:9000,currency:'USD',stock:'in_stock',variant:'variant-a-S',variant_specific:true,region:'US',observed_at:after},{now:after}),e=>e.code==='SOURCE_LEASE_LOST');
   const remaining=Number((await env.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime WHERE retailer_id=$1',[env.id('retailer-a')])).rows[0].remaining_requests);
   assert.equal(remaining,phase==='reserved'?before:before-1);
   const next=await claimDueChecks(env.workerAdapter,{now:after,workerId:'restarted-worker',dispatchLimit:1});
   assert.equal(next.length,phase==='reserved'?1:0);
   if(phase==='reserved'){assert.notEqual(next[0].lease_token,lease.lease_token);assert.equal(await startSourceAttempt(env.workerAdapter,next[0],{now:after}),true);await assert.rejects(startSourceAttempt(env.workerAdapter,lease,{now:after}),e=>e.code==='SOURCE_LEASE_LOST');}
   const state=(await env.pg.query('SELECT phase FROM basket_v1.check_attempt WHERE id=$1',[lease.attempt_id])).rows[0].phase;assert.equal(state,phase==='reserved'?'cancelled':'unknown');
   assert.equal(Number((await env.pg.query("SELECT count(*) AS n FROM basket_v1.observation WHERE receipt_key LIKE 'source-attempt:%'")).rows[0].n),0);
   results.push({id:'NATIVE-SOURCE-CRASH-'+phase.toUpperCase(),status:'PASS',pid_boundary:'actual SIGKILL',late_completion_fenced:true});
  }finally{await env.close();}
 }
 const deadlineEnv=await nativeAlphaEnvironment(fixture,undefined,{adminURL});
 try{
  const now=fixture.clock,after='2026-10-05T16:00:02Z';
  const window={local_variant_id:deadlineEnv.id('variant-a-S'),policy_id:deadlineEnv.id('source-a'),due_at:now,deadline_at:'2026-10-05T16:00:01Z',context_fingerprint:'native-deadline'};
  await planChecks(deadlineEnv.workerAdapter,[window]);
  const [lease]=await claimDueChecks(deadlineEnv.workerAdapter,{now,workerId:'native-deadline',leaseMs:300000,dispatchLimit:1});assert.ok(lease);
  assert.equal(await startSourceAttempt(deadlineEnv.workerAdapter,lease,{now}),true);
  await assert.rejects(completeSourceAttempt(deadlineEnv.workerAdapter,lease,{price_minor:9000,currency:'USD',stock:'in_stock',variant:'variant-a-S',variant_specific:true,region:'US',observed_at:after},{now:after}),e=>e.code==='SOURCE_LEASE_LOST');
  await planChecks(deadlineEnv.workerAdapter,[{...window,context_fingerprint:'native-start-deadline'}]);
  const [reserved]=await claimDueChecks(deadlineEnv.workerAdapter,{now,workerId:'native-start-deadline',leaseMs:300000,dispatchLimit:1});assert.ok(reserved);
  assert.equal(await startSourceAttempt(deadlineEnv.workerAdapter,reserved,{now:after}),false);
  const missed=(await deadlineEnv.pg.query('SELECT status,blocked_reason FROM basket_v1.check_window WHERE id=$1',[reserved.id])).rows[0];assert.equal(missed.status,'missed');assert.equal(missed.blocked_reason,'deadline_elapsed');
  assert.equal(Number((await deadlineEnv.pg.query("SELECT count(*) AS n FROM basket_v1.observation WHERE receipt_key LIKE 'source-attempt:%'")).rows[0].n),0);
  results.push({id:'NATIVE-SOURCE-DEADLINE-FENCE',status:'PASS',late_start_fenced:true,late_completion_fenced:true});
 }finally{await deadlineEnv.close();}
 return {lane:'native source lease crash',status:'PASS',cases:results,qualification:'synthetic native PostgreSQL only; no live retailer evidence'};
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 try{console.log(JSON.stringify(await runNativeSourceLeaseCases(parseNativeArguments(process.argv.slice(2)))));}
 catch(error){console.log(JSON.stringify({lane:'native source lease crash',status:'FAIL',type:error.name,code:error.code||null}));process.exitCode=1;}
}
