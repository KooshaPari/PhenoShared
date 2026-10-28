// Private SH-DRIVER transport/normalization only. No production route imports this file.
import {randomUUID} from 'node:crypto';
import {ingestObservation,correctObservation,planChecks,runDueChecks,recordCheckFailure,updateSourceState,setOperatingState,capabilities,observationFreshness,isQualifiedObservation,contextFingerprint} from '../../worker/source.mjs';
import {evaluateObservation} from '../../worker/alerts.mjs';
const instant=value=>new Date(value).toISOString().replace('.000Z','Z');
const aliases=env=>new Map([...env.ids].map(([a,id])=>[id,a]));
const query=(env,sql,args=[])=>env.admin.query(sql,args);
async function watch(env,alias){const row=(await query(env,'SELECT * FROM basket_v1.watch WHERE id=$1',[env.id(alias)])).rows[0];if(!row)throw new Error('Unknown watch');return row}
async function source(env,state,alias){const definition=state.fixture.sources.find(s=>s.id===alias);if(!definition)throw new Error('Unknown source');return {...definition,policyId:env.id(definition.id),retailerId:env.id(definition.retailer)}}
async function baseWindow(env,state,sourceAlias){const s=await source(env,state,sourceAlias);const v=(await query(env,'SELECT id FROM basket_v1.retailer_variant WHERE retailer_id=$1 ORDER BY id LIMIT 1',[s.retailerId])).rows[0];if(!v)throw new Error('Unknown source variant');return {local_variant_id:v.id,policy_id:s.policyId,due_at:state.now,deadline_at:state.now,context_fingerprint:'synthetic-context'}}
async function defaultWindows(env,state){if(Number((await query(env,'SELECT count(*) AS n FROM basket_v1.check_window')).rows[0].n))return;await planChecks(env.workerAdapter,await Promise.all(state.fixture.sources.map(s=>baseWindow(env,state,s.id))))}
export async function sourceAction(env,state,action,p){
 if(!env.workerAdapter)return null;
 if(action==='observe'){
 const w=await watch(env,p.watch),s=await source(env,state,p.source);
 if(Date.parse(p.observed_at)>Date.parse(state.now))state.now=instant(p.observed_at);
 const result=await ingestObservation(env.workerAdapter,{...p,observation_id:env.id(p.id),receipt_key:p.id,local_variant_id:w.local_variant_id,watch_owner_id:w.owner_id,owner_id:p.scope==='private'?env.id(p.owner||state.fixture.watches.find(x=>x.alias===p.watch).owner):null,policy_id:s.policyId,expected_currency:w.currency,context_fingerprint:'synthetic-context'},{now:state.now,onAccepted:evaluateObservation});
 return {id:p.id,decision:result.decision};
 }
 if(action==='correct_observation'){
 const result=await correctObservation(env.workerAdapter,{observationId:env.id(p.id),actorId:env.id(p.actor),price_minor:p.price_minor,reason:p.reason,receipt_key:p.receipt_key||randomUUID()},{now:state.now,onAccepted:evaluateObservation});return {id:result.id,decision:result.decision};
 }
 if(['source_policy','source_control','set_budget'].includes(action)){
 const s=await source(env,state,p.source);
 await updateSourceState(env.workerAdapter,{retailerId:s.retailerId,...(action==='source_policy'?{access:p.access}:action==='source_control'?{enabled:p.enabled}:{remainingRequests:p.remaining_requests})});return {updated:true};
 }
 if(action==='operating_state'){await setOperatingState(env.workerAdapter,{...(Object.hasOwn(p,'owner')?{owner:p.owner===null?null:env.id(p.owner)}:{}),...(p.state?{state:p.state}:{})});return {updated:true}}
 if(action==='enable_capability'){const c=await capabilities(env.workerAdapter);return {allowed:c[p.capability]===true}}
 if(action==='configure_checks'){
 // Test setup alters only undispatched test windows, never erases attempts or evidence.
 await query(env,"DELETE FROM basket_v1.check_window WHERE attempt_count=0");
 const base=await baseWindow(env,state,state.fixture.sources[0].id),windows=[];
 if(p.same_public_context_users||p.private_context_users){for(const ignored of p.same_public_context_users||[])windows.push({...base});for(const owner of p.private_context_users||[])windows.push({...base,audience:'private',owner_id:env.id(owner)});}
 else{if(!Number.isSafeInteger(p.due_windows)||p.due_windows<0||p.due_windows>1000)throw new Error('Bounded due windows required');for(let n=0;n<p.due_windows;n++)windows.push({...base,context_fingerprint:'synthetic-due-'+n})}
 state.sourceDispatchLimit=p.dispatch_limit??100;const rows=await planChecks(env.workerAdapter,windows);return {scheduled:rows.length};
 }
 if(action==='run_due_checks'||action==='run_checks'){
 if(p.now&&Date.parse(p.now)>Date.parse(state.now))state.now=instant(p.now);
 await defaultWindows(env,state);
 return runDueChecks(env.workerAdapter,{now:state.now,dispatchLimit:state.sourceDispatchLimit??100,onAccepted:evaluateObservation,fetch:async window=>{
 // An actual controlled source transport invocation. Its attempt receipt is persisted by the worker.
 const row=state.fixture.watches.find(w=>env.id(w.variant)===window.local_variant_id);
 const v=(await query(env,'SELECT normalized_variant_key FROM basket_v1.retailer_variant WHERE id=$1',[window.local_variant_id])).rows[0];
 return {id:randomUUID(),price_minor:row?.price_minor==null?null:Number(row.price_minor),currency:row?.currency??null,stock:row?.stock||'unknown',variant:v.normalized_variant_key,variant_specific:true,region:'US',observed_at:state.now,evidence_ref:'synthetic-controlled-source'};
 }});
 }
 if(action==='check_failed'){
 const base=await baseWindow(env,state,p.source);base.id=env.id(p.window);base.context_fingerprint='synthetic-failure:'+p.window;
 await planChecks(env.workerAdapter,[base]);await recordCheckFailure(env.workerAdapter,{windowId:base.id,now:state.now});return {recorded:true};
 }
 if(action==='clear_baseline'){
 const w=await watch(env,p.watch);await query(env,'UPDATE basket_v1.watch SET baseline_minor=NULL,alert_floor_minor=NULL WHERE id=$1',[w.id]);await query(env,'DELETE FROM basket_v1.alert_evaluation_state WHERE watch_id=$1',[w.id]);return {updated:true};
 }
 if(action==='set_prior_stock'){
 if(!['in_stock','out_of_stock','preorder','backorder','unknown'].includes(p.stock))throw new Error('Invalid stock setup');
 const w=await watch(env,p.watch);await query(env,'UPDATE basket_v1.alert_evaluation_state SET stock=$2 WHERE watch_id=$1',[w.id,p.stock]);return {updated:true};
 }
 if(action==='inspect'&&p.kind==='watches'){
 const rows=(await query(env,'SELECT w.*,h.consecutive_failures FROM basket_v1.watch w LEFT JOIN basket_v1.source_health h ON h.local_variant_id=w.local_variant_id')).rows,out={},names=aliases(env);
 for(const w of rows){
 const binding=(await query(env,'SELECT * FROM basket_v1.watch_source_context WHERE watch_id=$1 AND owner_id=$2 AND local_variant_id=$3 AND currency=$4',[w.id,w.owner_id,w.local_variant_id,w.currency])).rows[0];
 let history=[];
 if(binding&&w.tracking==='confirmed'){
 const capture=(await query(env,'SELECT status,local_variant_id FROM basket_v1.capture WHERE id=$1 AND owner_id=$2',[w.capture_id,w.owner_id])).rows[0];
 if(capture?.status==='resolved'&&capture.local_variant_id===w.local_variant_id){
 const scope={...binding,owner_id:binding.audience==='private'?w.owner_id:null};
 history=(await query(env,`SELECT * FROM basket_v1.observation WHERE local_variant_id=$1
 AND context_fingerprint=$2 AND audience=$3 AND owner_id IS NOT DISTINCT FROM $4::uuid
 AND currency=$5 AND region=$6 AND decision='accepted' AND variant_confirmed
 AND quality_class IN ('high','medium') AND price_minor IS NOT NULL AND observed_at<=$7
 ORDER BY observed_at DESC,received_at DESC,id DESC`,[w.local_variant_id,binding.context_fingerprint,binding.audience,scope.owner_id,binding.currency,binding.region,state.now])).rows.filter(o=>isQualifiedObservation(o,scope));
 }}
 const latest=history[0],failures=binding?.audience==='public'?Number(w.consecutive_failures||0):0;
 out[names.get(w.id)||w.id]={exists:w.lifecycle!=='deleted',notes:w.notes,version:Number(w.version),currency:w.currency,last_price_minor:latest?.price_minor==null?null:Number(latest.price_minor),last_observed_at:latest?instant(latest.observed_at):null,history_count:history.length,accepted_observations_added:history.filter(o=>o.evidence_ref!=='synthetic-fixture'&&o.evidence_ref!=='synthetic-prior-stock-setup').length,freshness:observationFreshness(latest?.observed_at??null,state.now,failures)};}
 return out;
 }
 if(action==='inspect'&&p.kind==='observations'){
 const rows=(await query(env,'SELECT * FROM basket_v1.observation ORDER BY received_at,observed_at,id')).rows,names=aliases(env),out={};
 for(const o of rows){out[names.get(o.id)||o.receipt_key]={price_minor:o.price_minor==null?null:Number(o.price_minor),decision:o.decision,supersedes:o.supersedes?names.get(o.supersedes)||o.supersedes:null};}
 const latest=(await query(env,`SELECT * FROM basket_v1.observation WHERE evidence_ref<>'synthetic-fixture' ORDER BY received_at DESC,(supersedes IS NOT NULL) DESC,observed_at DESC,id DESC LIMIT 1`)).rows[0];
 if(latest)out.latest={...out[names.get(latest.id)||latest.receipt_key]};return out;
 }
 if(action==='inspect'&&p.kind==='sources'){
 const rows=(await query(env,'SELECT policy.id,coalesce(r.enabled,false) AS enabled FROM basket_v1.source_policy policy LEFT JOIN basket_v1.source_runtime r USING(retailer_id)')).rows,names=aliases(env);return Object.fromEntries(rows.map(r=>[names.get(r.id)||r.id,{enabled:r.enabled}]));
 }
 if(action==='inspect'&&p.kind==='windows'){
 const r=(await query(env,`SELECT count(*) AS due,count(*) FILTER(WHERE attempt_count>0) AS dispatched,count(*) FILTER(WHERE status='missed') AS missed FROM basket_v1.check_window WHERE due_at<=$1`,[state.now])).rows[0];return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Number(v)]));
 }
 if(action==='inspect'&&p.kind==='transport'){
 const rows=(await query(env,`SELECT p.id,w.audience,count(a.id) AS count FROM basket_v1.check_attempt a JOIN basket_v1.check_window w ON w.id=a.window_id JOIN basket_v1.source_policy p ON p.id=w.policy_id GROUP BY p.id,w.audience`)).rows,names=aliases(env),out={total_requests:0,public_requests:0,private_requests:0};
 for(const s of state.fixture.sources)out[s.id]={request_count:0};for(const r of rows){const n=Number(r.count),key=names.get(r.id)||r.id;out[key]??={request_count:0};out[key].request_count+=n;out.total_requests+=n;out[r.audience==='private'?'private_requests':'public_requests']+=n;}return out;
 }
 if(action==='inspect'&&p.kind==='jobs'){
 const rows=(await query(env,'SELECT p.id,r.state FROM basket_v1.source_policy p JOIN basket_v1.source_runtime r USING(retailer_id)')).rows,names=aliases(env);return Object.fromEntries(rows.map(r=>[names.get(r.id)||r.id,{state:r.state}]));
 }
 if(action==='inspect'&&p.kind==='audit')return {observation_corrections:Number((await query(env,"SELECT count(*) AS n FROM basket_v1.audit_event WHERE action='observation.corrected'")).rows[0].n)};
 if(action==='inspect'&&p.kind==='capabilities')return capabilities(env.workerAdapter);
 return null;
}
