// Private subprocess-only faults. Never imported by production entry points.
import pg from 'pg';
import {nativeDatabase} from '../src/database.mjs';
import {createCoreServer} from '../src/service.mjs';
import {workerDatabase} from '../../worker/database.mjs';
import {ingestObservation,claimDueChecks,startSourceAttempt} from '../../worker/source.mjs';
import {evaluateObservation,dispatchAlerts} from '../../worker/alerts.mjs';
import {revalidateWalletReminder} from '../../worker/wallet.mjs';
import {randomUUID} from 'node:crypto';
import {qaConnection} from './native-alpha-environment.mjs';
const runtime=qaConnection(process.env.CORE_QA_RUNTIME_DATABASE_URL);
const workerURL=qaConnection(process.env.CORE_QA_WORKER_DATABASE_URL);
const sinkURL=qaConnection(process.env.CORE_QA_SINK_DATABASE_URL);
if(runtime.host!==workerURL.host||runtime.pathname!==workerURL.pathname||sinkURL.pathname!==runtime.pathname||sinkURL.host!==runtime.host)throw Error('isolated_connections_must_match');
const native=nativeDatabase(runtime.href),workerPool=new pg.Pool({connectionString:workerURL.href,max:4,connectionTimeoutMillis:3000}),sinkPool=new pg.Pool({connectionString:sinkURL.href,max:2,connectionTimeoutMillis:3000});
const fault=process.env.CORE_QA_PRIVATE_FAULT||'';
const hold=()=>new Promise(()=>{});
async function reached(point,details={}){process.send({event:'fault_reached',point,...details});await hold();}
const api={close:()=>native.close(),async transaction(fn){return native.transaction(async tx=>{const result=await fn(tx);if(fault==='before-watch-commit'&&result.status===200&&result.body?.version===2)await reached(fault);return result;});}};
const workerNative=workerDatabase(workerPool);
const worker={transaction:fn=>workerNative.transaction(tx=>fn({query:async(sql,args)=>{const result=await tx.query(sql,args);if(fault==='before-episode-outbox-commit'&&/INSERT\s+INTO\s+basket_v1\.alert_episode/i.test(sql)&&result.rows.length)await reached(fault);return result;}}))};
const server=createCoreServer(api);
server.listen(0,'127.0.0.1',()=>process.send({event:'ready',port:server.address().port,pid:process.pid}));
process.on('message',async message=>{
 if(message.event==='stop'){await new Promise(resolve=>server.close(resolve));await Promise.all([native.close(),workerPool.end(),sinkPool.end()]);process.exit(0);}
 if(message.event!=='work')return;
 try{
  let result;
  if(message.kind==='observe')result=await ingestObservation(worker,message.input,{now:message.now,onAccepted:evaluateObservation});
  else if(message.kind==='source_lease_crash'){
   const leases=await claimDueChecks(worker,{now:message.now,workerId:'native-crash-child',leaseMs:1000,dispatchLimit:1});
   if(leases.length!==1)throw Error('one_controlled_lease_required');
   const lease=leases[0];
   if(message.input.phase==='started'&&!await startSourceAttempt(worker,lease,{now:message.now}))throw Error('source_start_denied');
   await reached('source-'+message.input.phase,{lease});
  }
  else if(message.kind==='run_jobs'){
   const mode=message.mode||{};
   const provider={async submit({deliveryKey,payload}){
    const id=randomUUID();await sinkPool.query("INSERT INTO shopping_home_qa_sink.submission(id,delivery_key,payload,state) VALUES($1,$2,$3,'accepted')",[id,deliveryKey,payload]);
    if(mode.accept_then_timeout)await reached('after-provider-acceptance');return {state:'accepted',messageId:id};
   },async lookup(key){if(mode.status_lookup==='unavailable')return null;const row=(await sinkPool.query('SELECT id,state FROM shopping_home_qa_sink.submission WHERE delivery_key=$1 ORDER BY created_at DESC,id DESC LIMIT 1',[key])).rows[0];return row?{state:row.state,messageId:row.id}:null;}};
   result=await dispatchAlerts(worker,provider,{now:message.now,quietHoursActive:message.quietHoursActive||false,revalidate:async(tx,row)=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[row.owner_id]);return revalidateWalletReminder(tx,row,message.now);}});
  }else throw Error('unknown_private_work');
  process.send({event:'done',seq:message.seq,result});
 }catch(error){process.send({event:'failed',seq:message.seq,type:error.name,code:/^[A-Z0-9]{5}$/.test(error.code||'')?error.code:null});}
});
