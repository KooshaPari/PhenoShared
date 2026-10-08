import {randomUUID,createHash} from 'node:crypto';
const iso=v=>{if(!Number.isFinite(Date.parse(v)))throw new TypeError('Invalid instant');return new Date(v).toISOString()};
const positive=v=>Number.isSafeInteger(v)&&v>=0;
export const contextFingerprint=({region='US',audience='public',owner_id=null,context_fingerprint})=>{
 const base=context_fingerprint||createHash('sha256').update(JSON.stringify([region,audience])).digest('hex');
 if(audience!=='private')return base;
 if(!owner_id)throw new TypeError('Private context requires owner');
 const suffix=':private:'+owner_id;
 return base.endsWith(suffix)?base:createHash('sha256').update(base).digest('hex').slice(0,32)+suffix;
};
// Bind a receipt to all caller-controlled semantic inputs, not changing arrival
// time or generated database UUIDs. Stable defaults permit equivalent retries.
function requestFingerprint(input,{observed_at,audience,owner_id,context,reviewed,correctionIdentity}) {
 const normalized={local_variant_id:input.local_variant_id,policy_id:input.policy_id,
  window_id:input.window_id??null,attempt_id:input.attempt_id??null,
  observed_at,price_minor:input.price_minor??null,currency:input.currency??null,
  stock:input.stock||'unknown',method:input.method||'test_fixture',
  variant:input.variant??null,variant_specific:input.variant_specific===true,
  region:input.region??null,expected_region:input.expected_region??null,
  expected_currency:input.expected_currency??null,conflict:input.conflict===true,
  quality_class:input.quality_class??null,confidence:input.confidence??null,
  context_fingerprint:context,audience,owner_id,
  extractor_version:input.extractor_version||'controlled-input-v1',
  evidence_ref:input.evidence_ref||'synthetic-controlled-input',
  supersedes:input.supersedes??null,reviewed,correction:correctionIdentity??null};
 return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}
async function worker(db,fn){return db.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_source_worker');return fn(tx)})}
async function principal(tx,owner){await tx.query("SELECT set_config('app.user_id',$1,true)",[owner||''])}
// Read-only helpers never elevate a caller's role or change its principal.
export function observationFreshness(last,now,consecutiveFailures=0) {
 const current=Date.parse(now);
 if(!Number.isFinite(current))throw new TypeError('Invalid current instant');
 if(!Number.isSafeInteger(consecutiveFailures)||consecutiveFailures<0)throw new TypeError('Invalid failed-check count');
 if(last==null)return 'unknown';
 const age=current-Date.parse(last);
 if(!Number.isFinite(age)||age<0)return 'unknown';
 if(consecutiveFailures>=2||age>72*3600000)return 'stale';
 return age<=24*3600000?'fresh':'recent';
}
function selectionScope(scope) {
 if(!scope?.local_variant_id||typeof scope.context_fingerprint!=='string'||!scope.context_fingerprint.trim()
  ||!['public','private'].includes(scope.audience)||!/^[A-Z]{3}$/.test(scope.currency||'')
  ||typeof scope.region!=='string'||!scope.region.trim())throw new TypeError('Explicit qualified observation context required');
 if(scope.audience==='private'&&!scope.owner_id)throw new TypeError('Private context requires owner');
 if(scope.audience==='public'&&scope.owner_id!=null)throw new TypeError('Public context cannot contain private owner');
 return {...scope,owner_id:scope.owner_id??null};
}
export function isQualifiedObservation(row,scope) {
 const s=selectionScope(scope);
 return !!row&&row.local_variant_id===s.local_variant_id&&row.context_fingerprint===s.context_fingerprint
  &&row.audience===s.audience&&(row.owner_id??null)===s.owner_id&&row.region===s.region&&row.currency===s.currency
  &&row.decision==='accepted'&&row.variant_confirmed===true&&['high','medium'].includes(row.quality_class)
  &&((typeof row.price_minor==='number'&&positive(row.price_minor))||(typeof row.price_minor==='string'&&/^[0-9]+$/.test(row.price_minor)&&positive(Number(row.price_minor))))&&Number.isFinite(Date.parse(row.observed_at));
}
export async function selectQualifiedObservation(tx,scope) {
 const s=selectionScope(scope),now=iso(scope.now||new Date().toISOString());
 const row=(await tx.query(`SELECT o.* FROM basket_v1.observation o
 JOIN basket_v1.retailer_variant v ON v.id=o.local_variant_id
 JOIN basket_v1.source_policy p ON p.id=o.policy_id AND p.retailer_id=v.retailer_id
 WHERE o.local_variant_id=$1 AND o.context_fingerprint=$2 AND o.audience=$3
 AND o.owner_id IS NOT DISTINCT FROM $4::uuid AND o.currency=$5 AND o.region=$6
 AND o.decision='accepted' AND o.variant_confirmed AND o.quality_class IN ('high','medium')
 AND o.price_minor IS NOT NULL AND o.observed_at<=$7
 ORDER BY o.observed_at DESC,o.received_at DESC,o.id DESC LIMIT 1`,
 [s.local_variant_id,s.context_fingerprint,s.audience,s.owner_id,s.currency,s.region,now])).rows[0]||null;
 return isQualifiedObservation(row,s)?row:null;
}
export async function latestObservation(tx,{local_variant_id,context_fingerprint,audience='public',owner_id=null}){
 // Internal ingestion history is already exact-context scoped; consumer reads must
 // use selectQualifiedObservation with an explicit currency and region binding.
 return (await tx.query(`SELECT * FROM basket_v1.observation WHERE local_variant_id=$1 AND context_fingerprint=$2 AND audience=$3 AND owner_id IS NOT DISTINCT FROM $4::uuid AND decision='accepted' AND variant_confirmed AND quality_class IN ('high','medium') ORDER BY observed_at DESC,received_at DESC,id DESC LIMIT 1`,[local_variant_id,context_fingerprint,audience,owner_id])).rows[0]||null;
}
export async function bindWatchContext(tx,{watchId,ownerId,local_variant_id,context_fingerprint,audience,region,currency}) {
 const scope=selectionScope({local_variant_id,context_fingerprint,audience,region,currency,owner_id:audience==='private'?ownerId:null});
 const principal=(await tx.query("SELECT nullif(current_setting('app.user_id',true),'') AS owner")).rows[0]?.owner;
 if(principal!==ownerId)throw new Error('Authenticated context owner required');
 const w=(await tx.query('SELECT * FROM basket_v1.watch WHERE id=$1 AND owner_id=$2',[watchId,ownerId])).rows[0];
 if(!w||w.lifecycle==='deleted'||w.tracking!=='confirmed'||w.local_variant_id!==local_variant_id||w.currency!==currency)throw new Error('Watch context identity mismatch');
 const source=(await tx.query(`SELECT r.region FROM basket_v1.source_runtime r JOIN basket_v1.retailer_variant v ON v.retailer_id=r.retailer_id WHERE v.id=$1`,[local_variant_id])).rows[0];
 if(!source||source.region!==region)throw new Error('Source region binding mismatch');
 const boundContext=contextFingerprint(scope);
 if(boundContext!==context_fingerprint)throw new Error('Private fingerprint lacks owner binding');
 return (await tx.query(`INSERT INTO basket_v1.watch_source_context(watch_id,owner_id,local_variant_id,context_fingerprint,audience,region,currency)
 VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(watch_id) DO UPDATE SET
 owner_id=excluded.owner_id,local_variant_id=excluded.local_variant_id,context_fingerprint=excluded.context_fingerprint,
 audience=excluded.audience,region=excluded.region,currency=excluded.currency RETURNING *`,
 [watchId,ownerId,local_variant_id,context_fingerprint,audience,region,currency])).rows[0];
}
export async function ingestObservation(db,input,{now=input.received_at||input.observed_at,onAccepted}={}){
 return worker(db,tx=>ingestInTransaction(tx,input,{now,onAccepted}));
}
export async function ingestInTransaction(tx,input,{now=input.observed_at,onAccepted,reviewed=false,correctionIdentity}={}){
 const observed_at=iso(input.observed_at),received_at=iso(now),audience=input.audience||input.scope||'public',owner_id=audience==='private'?input.owner_id:null;
 if(!['public','private'].includes(audience)||audience==='private'&&!owner_id)throw new TypeError('Private audience requires owner');
 await principal(tx,input.watch_owner_id||owner_id);
 const context=contextFingerprint({...input,audience,owner_id});
 const receipt=input.receipt_key||input.id||randomUUID();
 const fingerprint=requestFingerprint(input,{observed_at,audience,owner_id,context,reviewed,correctionIdentity});
 // Serialize receipt identity even when a conflicting retry changes variant/context.
 await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))',['observation-receipt:'+receipt]);
 // Serialize a variant/context's current-state selection, including empty histories.
 await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))',[input.local_variant_id+':'+context]);
 const replay=(await tx.query('SELECT * FROM basket_v1.observation WHERE receipt_key=$1',[receipt])).rows[0];
 if(replay){if(!replay.request_fingerprint||replay.request_fingerprint!==fingerprint)throw new Error('Observation receipt conflict');return {...replay,replayed:true};}
 const variant=(await tx.query('SELECT * FROM basket_v1.retailer_variant WHERE id=$1',[input.local_variant_id])).rows[0];
 if(!variant)throw new Error('Unknown variant');
 const policy=(await tx.query('SELECT * FROM basket_v1.source_policy WHERE id=$1 AND retailer_id=$2',[input.policy_id,variant.retailer_id])).rows[0];
 if(!policy)throw new Error('Unknown source policy');
 const runtime=(await tx.query('SELECT * FROM basket_v1.source_runtime WHERE retailer_id=$1',[variant.retailer_id])).rows[0];
 const method=input.method||'test_fixture';
 const previous=await latestObservation(tx,{local_variant_id:variant.id,context_fingerprint:context,audience,owner_id});
 const price=positive(input.price_minor)?input.price_minor:null,currency=typeof input.currency==='string'&&/^[A-Z]{3}$/.test(input.currency)?input.currency:null;
 const variantConfirmed=input.variant_specific===true&&(!input.variant||input.variant===variant.normalized_variant_key||input.variant===variant.id);
 let reason=null,decision='accepted';
 const expectedCurrency=input.expected_currency||previous?.currency;
 if(!variantConfirmed)reason='variant_unconfirmed';
 else if(price===null)reason='missing_price';
 else if(!currency)reason='missing_currency';
 else if((expectedCurrency&&currency!==expectedCurrency)||(previous?.currency&&currency!==previous.currency))reason='currency_conflict';
 else if(!input.region||input.region!==(runtime?.region||'US')||(input.expected_region&&input.region!==input.expected_region))reason='region_conflict';
 else if(input.conflict)reason='source_conflict';
 else if(!policy.methods.includes(method))reason='method_denied';
 else if(policy.expires_at&&Date.parse(policy.expires_at)<=Date.parse(received_at))reason='policy_expired';
 else if(runtime&&runtime.access==='denied')reason='policy_denied';
 if(reason)decision='rejected';
 else if(Date.parse(observed_at)>Date.parse(received_at)+300000){decision='quarantined';reason='future_evidence'}
 else if(previous&&Date.parse(observed_at)===Date.parse(previous.observed_at)&&(price!==Number(previous.price_minor)||(input.stock||'unknown')!==previous.stock)&&!reviewed){decision='quarantined';reason='ambiguous_observation_order'}
 else if(previous&&(Number(previous.price_minor)===0?price!==0:Math.abs(price-Number(previous.price_minor))>Number(previous.price_minor)*.7)&&!reviewed){decision='quarantined';reason='price_anomaly'}
 const id=input.observation_id||randomUUID();
 const row=(await tx.query(`INSERT INTO basket_v1.observation(id,local_variant_id,window_id,attempt_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,owner_id,evidence_ref,supersedes,receipt_key,request_fingerprint,region) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) RETURNING *`,[id,variant.id,input.window_id||null,input.attempt_id||null,observed_at,received_at,price,currency,input.stock||'unknown',method,decision==='accepted'?'high':'low',decision,variantConfirmed,context,input.extractor_version||'controlled-input-v1',policy.id,audience,owner_id,input.evidence_ref||'synthetic-controlled-input',input.supersedes||null,receipt,fingerprint,input.region||null])).rows[0];
 if(decision==='quarantined')await tx.query(`INSERT INTO basket_v1.operator_review_case(id,retailer_id,kind,state,summary_redacted,opened_at,updated_at) VALUES($1,$2,'observation_anomaly','open',$3,$4,$4)`,[randomUUID(),variant.retailer_id,reason,received_at]);
 const advances=decision==='accepted'&&(!previous||Date.parse(observed_at)>Date.parse(previous.observed_at)||input.supersedes===previous.id||(reviewed&&input.supersedes&&Date.parse(observed_at)===Date.parse(previous.observed_at))); 
 if(advances){
 // Only public evidence updates the public health pointer; private history never leaks there.
 if(audience==='public')await tx.query(`INSERT INTO basket_v1.source_health(local_variant_id,last_accepted_observation,last_success_at,consecutive_failures,version) VALUES($1,$2,$3,0,1) ON CONFLICT(local_variant_id) DO UPDATE SET last_accepted_observation=excluded.last_accepted_observation,last_success_at=excluded.last_success_at,consecutive_failures=0,version=basket_v1.source_health.version+1`,[variant.id,id,observed_at]);
 if(onAccepted){await onAccepted(tx,row,previous,{now:received_at,reviewedCorrection:reviewed&&!!input.supersedes});await tx.query('SET LOCAL ROLE basket_source_worker');}
 }
 return {...row,reason,advances};
}
export async function correctObservation(db,{observationId,actorId,price_minor,reason,receipt_key},{now,onAccepted}={}){
 if(!reason?.trim())throw new TypeError('Correction reason required');
 return worker(db,async tx=>{
 const allowed=(await tx.query(`SELECT 1 FROM basket_v1.operator_grant WHERE actor_id=$1 AND role IN ('operator','source_operator') AND (expires_at IS NULL OR expires_at>$2)`,[actorId,iso(now)])).rows.length;
 if(!allowed)throw new Error('Operator authority required');
 const old=(await tx.query('SELECT * FROM basket_v1.observation WHERE id=$1',[observationId])).rows[0];
 if(!old||old.decision!=='quarantined'||!old.variant_confirmed||!old.currency)throw new Error('Only qualified same-context anomaly can be corrected');
 const result=await ingestInTransaction(tx,{...old,observation_id:randomUUID(),id:undefined,price_minor,variant_specific:true,region:old.region,reviewed:true,supersedes:old.id,receipt_key:receipt_key||randomUUID()},{now,onAccepted,reviewed:true,correctionIdentity:{actorId,reason}});
 if(!result.replayed){await tx.query("SELECT set_config('app.operator_id',$1,true)",[actorId]);await tx.query(`INSERT INTO basket_v1.audit_event(id,actor_id,action,resource_ref,reason,redacted_metadata,occurred_at) VALUES($1,$2,'observation.corrected',$3,$4,'{}',$5)`,[randomUUID(),actorId,old.id,reason,iso(now)])}
 return result;
 });
}
export async function updateSourceState(db,{retailerId,access,enabled,remainingRequests,region}){return worker(db,tx=>tx.query(`INSERT INTO basket_v1.source_runtime(retailer_id,access,enabled,remaining_requests,region,state) VALUES($1,$2,$3,$4,$5,'ready') ON CONFLICT(retailer_id) DO UPDATE SET access=CASE WHEN $6 THEN $2 ELSE basket_v1.source_runtime.access END,enabled=CASE WHEN $7 THEN $3 ELSE basket_v1.source_runtime.enabled END,remaining_requests=CASE WHEN $8 THEN $4 ELSE basket_v1.source_runtime.remaining_requests END,region=CASE WHEN $9 THEN $5 ELSE basket_v1.source_runtime.region END,version=basket_v1.source_runtime.version+1`,[retailerId,access??'denied',enabled??false,remainingRequests??0,region||'US',access!==undefined,enabled!==undefined,remainingRequests!==undefined,region!==undefined]))}
export async function setOperatingState(db,{state,owner}){return worker(db,tx=>tx.query(`UPDATE basket_v1.worker_operating_state SET state=COALESCE($1,state),owner_id=CASE WHEN $3 THEN $2::uuid ELSE owner_id END WHERE singleton`,[state||null,owner||null,Object.hasOwn(arguments[1],'owner')]))}
export async function capabilities(db){return worker(db,async tx=>{const s=(await tx.query('SELECT * FROM basket_v1.worker_operating_state')).rows[0];return {live_sources:s?.state==='running'&&!!s.owner_id&&s.live_sources,purchase_execution:false,route_protection:false}})}
export async function planChecks(db,windows){return worker(db,async tx=>{
 const out=[];
 for(const w of windows){const audience=w.audience||'public',owner=w.owner_id||null;if(audience==='private'&&!owner)throw new TypeError('Private window requires owner');const context=contextFingerprint({...w,audience,owner_id:owner});
 out.push((await tx.query(`INSERT INTO basket_v1.check_window(id,local_variant_id,context_fingerprint,due_at,deadline_at,status,policy_id,audience,owner_id) VALUES($1,$2,$3,$4,$5,'due',$6,$7,$8) ON CONFLICT(local_variant_id,context_fingerprint,due_at) DO UPDATE SET id=basket_v1.check_window.id RETURNING *`,[w.id||randomUUID(),w.local_variant_id,context,iso(w.due_at),iso(w.deadline_at),w.policy_id,audience,owner])).rows[0]);}
 return out;
})}
export async function recordCheckFailure(db,{windowId,now,error='source_failed'}){return worker(db,async tx=>{
 const window=(await tx.query(`UPDATE basket_v1.check_window SET status='failed' WHERE id=$1 AND status NOT IN ('succeeded','failed','missed') RETURNING *`,[windowId])).rows[0];
 if(!window)return false;
 if(window.audience==='private')return true;
 await tx.query(`INSERT INTO basket_v1.source_health(local_variant_id,consecutive_failures,version) VALUES($1,1,1) ON CONFLICT(local_variant_id) DO UPDATE SET consecutive_failures=basket_v1.source_health.consecutive_failures+1,version=basket_v1.source_health.version+1`,[window.local_variant_id]);
 return true;
})}
export async function runDueChecks(db,{now,dispatchLimit=100,fetch,onAccepted}={}){
 now=iso(now);if(!positive(dispatchLimit)||dispatchLimit>1000)throw new TypeError('Bounded dispatch limit required');
 if(typeof fetch!=='function')throw new TypeError('A controlled, authorized source transport is required');
 const leases=await worker(db,async tx=>{
 const operating=(await tx.query('SELECT * FROM basket_v1.worker_operating_state WHERE singleton FOR SHARE')).rows[0];
 const due=(await tx.query(`SELECT w.*,p.retailer_id,p.methods,p.expires_at FROM basket_v1.check_window w JOIN basket_v1.source_policy p ON p.id=w.policy_id WHERE w.due_at<=$1 AND w.status='due' ORDER BY w.due_at,w.id FOR UPDATE OF w SKIP LOCKED`,[now])).rows;
 const claimed=[];
 for(const w of due){
 const s=(await tx.query('SELECT * FROM basket_v1.source_runtime WHERE retailer_id=$1 FOR UPDATE',[w.retailer_id])).rows[0];
 const paused=(await tx.query("SELECT 1 FROM basket_v1.source_control WHERE retailer_id=$1 AND capability='price_stock' AND paused",[w.retailer_id])).rows.length;
 let state=!operating?.owner_id||operating.state!=='running'?'operating_stopped':!s?.enabled||paused?'source_disabled':s.access==='denied'||w.expires_at&&Date.parse(w.expires_at)<=Date.parse(now)?'policy_denied':Number(s.remaining_requests)<=0?'budget_deferred':null;
 if(state){await tx.query("UPDATE basket_v1.check_window SET status='blocked' WHERE id=$1",[w.id]);if(s)await tx.query('UPDATE basket_v1.source_runtime SET state=$2 WHERE retailer_id=$1',[w.retailer_id,state]);continue}
 if(claimed.length>=dispatchLimit){if(Date.parse(w.deadline_at)<=Date.parse(now))await tx.query("UPDATE basket_v1.check_window SET status='missed' WHERE id=$1",[w.id]);continue}
 const attempt=randomUUID(),number=w.attempt_count+1,method=w.methods[0];
 await tx.query("UPDATE basket_v1.check_window SET status='leased',attempt_count=$2 WHERE id=$1",[w.id,number]);
 await tx.query('UPDATE basket_v1.source_runtime SET remaining_requests=remaining_requests-1,state=\'ready\' WHERE retailer_id=$1',[w.retailer_id]);
 await tx.query(`INSERT INTO basket_v1.check_attempt(id,window_id,attempt_number,started_at,method,result) VALUES($1,$2,$3,$4,$5,'started')`,[attempt,w.id,number,now,method]);claimed.push({...w,attempt_id:attempt,method});
 }
 return claimed;
 });
 for(const w of leases){try{
 const input=await fetch(w);
 await worker(db,async tx=>{
 const result=await ingestInTransaction(tx,{...input,local_variant_id:w.local_variant_id,policy_id:w.policy_id,context_fingerprint:w.context_fingerprint,audience:w.audience,owner_id:w.owner_id,window_id:w.id,attempt_id:w.attempt_id,method:w.method},{now,onAccepted});
 await tx.query('UPDATE basket_v1.check_attempt SET completed_at=$2,result=$3 WHERE id=$1',[w.attempt_id,now,result.decision]);
 await tx.query('UPDATE basket_v1.check_window SET status=$2 WHERE id=$1',[w.id,result.decision==='accepted'?'succeeded':'failed']);
 });
 }catch{await recordCheckFailure(db,{windowId:w.id,now});await worker(db,tx=>tx.query("UPDATE basket_v1.check_attempt SET completed_at=$2,result='failed',error_code='source_failed' WHERE id=$1",[w.attempt_id,now]));}}
 return {dispatched:leases.length};
}
