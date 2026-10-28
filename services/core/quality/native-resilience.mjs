// Private native alpha transport: faults pause real transactions, then SIGKILL.
import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {alertAction} from '../tests/driver-alerts.mjs';
const points=new Set(['before-watch-commit','before-episode-outbox-commit','between-episode-and-outbox']);
export function createResilience(env) {
 if(!env.native)throw Error('native_environment_required');
 let child,readyState,armed=null,mode={},sequence=0;
 const exits=[],waiters=new Set(),messages=[];
 function wait(predicate,timeout=7500){
  const existing=messages.findIndex(predicate);if(existing>=0)return Promise.resolve(messages.splice(existing,1)[0]);
  return new Promise((resolve,reject)=>{const entry={predicate,resolve,reject};entry.timer=setTimeout(()=>{waiters.delete(entry);reject(Error('native_child_deadline'));},timeout);waiters.add(entry);});
 }
 async function kill(){if(!child)return;const current=child;child=null;if(current.exitCode!==null||current.signalCode!==null)return;const done=new Promise(resolve=>current.once('exit',(code,signal)=>{exits.push({pid:current.pid,code,signal});resolve();}));current.kill('SIGKILL');await done;}
 async function start(fault=''){
  await kill();messages.length=0;
  child=fork(new URL('./native-resilience-child.mjs',import.meta.url),[],{execArgv:[],stdio:['ignore','ignore','ignore','ipc'],env:{PATH:process.env.PATH,CORE_QA_RUNTIME_DATABASE_URL:env.native.runtimeURL,CORE_QA_WORKER_DATABASE_URL:env.native.workerURL,CORE_QA_SINK_DATABASE_URL:env.native.sinkURL,CORE_QA_PRIVATE_FAULT:fault}});
  child.on('message',message=>{const entry=[...waiters].find(e=>e.predicate(message));if(entry){clearTimeout(entry.timer);waiters.delete(entry);entry.resolve(message);}else messages.push(message);});
  child.on('exit',()=>{for(const entry of waiters){clearTimeout(entry.timer);entry.reject(Error('native_child_exited'));}waiters.clear();});
  child.on('error',()=>{for(const entry of waiters){clearTimeout(entry.timer);entry.reject(Error('native_child_start_failed'));}waiters.clear();});
  readyState=await wait(m=>m.event==='ready');return readyState;
 }
 async function work(kind,input,now,expectFault=false,quietHoursActive=false){
  if(!child)await start(armed||'');
  const seq=++sequence;
  const completion=wait(m=>expectFault?(m.event==='fault_reached'||m.seq===seq&&['done','failed'].includes(m.event)):m.seq===seq&&['done','failed'].includes(m.event));
  child.send({event:'work',seq,kind,input,now,mode,quietHoursActive});
  const result=await completion;
  if(result.event==='failed')throw Error('native_child_work_failed:'+result.type+':'+(result.code||'no_sqlstate'));
  if(expectFault&&result.event!=='fault_reached')throw Error('native_fault_boundary_not_reached');
  if(expectFault){const pid=child.pid;await kill();console.error(JSON.stringify({lane:'native-alpha-resilience',boundary:result.point,pid,signal:exits.at(-1)?.signal}));armed=null;return {interrupted:true,fault_point:result.point,process_terminated:true};}
  return result.result;
 }
 return {get armed(){return armed;},get mode(){return mode;},get exits(){return exits;},
  async arm(point){if(!points.has(point))throw Error('unsupported_fault');armed=point==='between-episode-and-outbox'?'before-episode-outbox-commit':point;await start(armed);return {armed:true};},
  configure(p){mode={...mode,...p};return {configured:true};},
  async restart(){const before=child?.pid||exits.at(-1)?.pid;const ready=await start();armed=null;if(ready.pid===before)throw Error('distinct_restart_process_required');console.error(JSON.stringify({lane:'native-alpha-resilience',event:'restart',previous_pid:before,pid:ready.pid}));return {restarted:true,previous_pid:before,pid:ready.pid,terminated_process_count:exits.length};},
  async note(p){
   const ready=readyState;const fault=wait(m=>m.event==='fault_reached');
   const response=fetch('http://127.0.0.1:'+ready.port+'/watches/'+env.id(p.watch),{method:'PATCH',headers:{Authorization:'Bearer '+env.tokens.get(p.actor),'Content-Type':'application/json','Idempotency-Key':p.idempotency_key||randomUUID()},body:JSON.stringify({expected_version:p.expected_version,notes:p.notes}),signal:AbortSignal.timeout(8000)}).then(r=>({completed:true,status:r.status}),()=>({completed:false}));
   const reached=await Promise.race([fault,response.then(result=>{if(result.completed)throw Error('native_fault_boundary_not_reached_http_'+result.status);return fault;})]);const pid=child.pid;await kill();console.error(JSON.stringify({lane:'native-alpha-resilience',boundary:reached.point,pid,signal:exits.at(-1)?.signal}));armed=null;
   if((await response).completed)throw Error('fault_response_unexpectedly_completed');
   return {interrupted:true,fault_point:reached.point,process_terminated:true};
  },work,async close(){await kill();for(const entry of waiters){clearTimeout(entry.timer);entry.reject(Error('native_environment_closed'));}waiters.clear();}};
}
export async function nativeResilienceAction(env,state,action,p){
 if(action==='arm_fault'){
  if(p.mode!=='terminate-worker')throw Error('unsupported_fault_mode');
  env.nativeResilience??=createResilience(env);return env.nativeResilience.arm(p.point);
 }
 if(action==='restart'){env.nativeResilience??=createResilience(env);return env.nativeResilience.restart();}
 if(action==='provider_mode'){env.nativeResilience??=createResilience(env);return env.nativeResilience.configure(p);}
 const transport=env.nativeResilience;if(!transport)return null;
 if(action==='command'&&p.operation==='watch.note'&&transport.armed==='before-watch-commit')return transport.note(p);
 if(action==='observe'&&transport.armed==='before-episode-outbox-commit'){
  const w=(await env.admin.query('SELECT * FROM basket_v1.watch WHERE id=$1',[env.id(p.watch)])).rows[0];
  const source=state.fixture.sources.find(s=>s.id===p.source);if(!w||!source)throw Error('unknown_observation_alias');
  if(Date.parse(p.observed_at)>Date.parse(state.now))state.now=new Date(p.observed_at).toISOString();
  const input={...p,observation_id:env.id(p.id),receipt_key:p.id,local_variant_id:w.local_variant_id,watch_owner_id:w.owner_id,owner_id:p.scope==='private'?env.id(p.owner||state.fixture.watches.find(x=>x.alias===p.watch).owner):null,policy_id:env.id(source.id),expected_currency:w.currency,context_fingerprint:'synthetic-context'};
  return transport.work('observe',input,state.now,true);
 }
 if(action==='run_jobs'){
  const count=Number((await env.admin.query('SELECT count(*) AS n FROM shopping_home_qa_sink.submission')).rows[0].n);
  if(transport.mode.accept_then_timeout&&count===0)return transport.work('run_jobs',null,state.now,true,state.quietHoursActive||false);
  const rows=await transport.work('run_jobs',null,state.now,false,state.quietHoursActive||false);return {drained:rows.length};
 }
 if(action==='inspect'&&p.kind==='notifications'){
  const result=await alertAction(env,state,action,p);
  const rows=(await env.admin.query('SELECT payload FROM shopping_home_qa_sink.submission')).rows;
  result.provider_submit_count=rows.length;result.old_schedule_dispatch_count=0;
  for(const {payload}of rows){if(!payload.walletId||payload.scheduleRevision==null)continue;const current=(await env.admin.query('SELECT reminder_schedule_revision FROM basket_v1.wallet_item WHERE id=$1',[payload.walletId])).rows[0];if(current&&Number(current.reminder_schedule_revision)!==Number(payload.scheduleRevision))result.old_schedule_dispatch_count++;}
  return result;
 }
 return null;
}
