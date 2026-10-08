import {randomUUID} from 'node:crypto';

async function asAlertWorker(tx,fn) {
 const role=(await tx.query('SELECT current_user AS role')).rows[0].role;
 await tx.query('SET LOCAL ROLE basket_alert_worker');
 const result=await fn();
 await tx.query("SELECT set_config('role',$1,true)",[role]);return result;
}
export async function enqueueEpisode(tx,input) {return asAlertWorker(tx,()=>enqueueEpisodeImpl(tx,input));}
export async function evaluateObservation(tx,obs,previous,options) {return asAlertWorker(tx,()=>evaluateObservationImpl(tx,obs,previous,options));}

// Caller supplies the same transaction used by observation ingestion.
async function enqueueEpisodeImpl(tx,{ownerId,watchId=null,ruleVersion=null,type,eventKey,evidenceIds=[],reasons={},payload={},at=new Date()}) {
 const episodeId=randomUUID(), outboxId=randomUUID();
 const inserted=await tx.query(`INSERT INTO basket_v1.alert_episode
 (id,owner_id,watch_id,rule_version,type,event_key,evidence_ids,reasons,created_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(owner_id,event_key) DO NOTHING RETURNING id`,
 [episodeId,ownerId,watchId,ruleVersion,type,eventKey,JSON.stringify(evidenceIds),JSON.stringify(reasons),at]);
 if (!inserted.rows.length) return null;
 await tx.query(`INSERT INTO basket_v1.notification_outbox
 (id,owner_id,episode_id,channel,delivery_key,state,next_attempt_at,redacted_payload)
 VALUES($1,$2,$3,'email',$4,'pending',$5,$6)`,[outboxId,ownerId,episodeId,`${ownerId}:${eventKey}`,at,JSON.stringify(payload)]);
 return {episodeId,outboxId};
}

async function evaluateObservationImpl(tx,obs,previous,{now=obs.received_at||obs.observed_at,reviewedCorrection=false}={}) {
 if(obs.decision!=='accepted'||obs.price_minor==null||!obs.variant_confirmed||obs.quality_class==='low'
 ||new Date(now)-new Date(obs.observed_at)>86400000||new Date(obs.observed_at)>new Date(now)) return [];
 const watches=(await tx.query(`SELECT w.* FROM basket_v1.watch w JOIN basket_v1.account a ON a.id=w.owner_id
 JOIN basket_v1.watch_source_context c ON c.watch_id=w.id AND c.owner_id=w.owner_id
 WHERE w.local_variant_id=$1 AND w.currency=$2 AND a.state='active'
 AND c.local_variant_id=$1 AND c.currency=$2 AND c.context_fingerprint=$5 AND c.audience=$3 AND c.region=$6
 AND ($3='public' OR w.owner_id=$4) ORDER BY w.id FOR UPDATE OF w`,
 [obs.local_variant_id,obs.currency,obs.audience,obs.owner_id,obs.context_fingerprint,obs.region])).rows;
 const created=[];
 for(const w of watches) {
  const state=(await tx.query('SELECT * FROM basket_v1.alert_evaluation_state WHERE watch_id=$1 AND context_fingerprint=$2',[w.id,obs.context_fingerprint])).rows[0];
  if(state && (new Date(state.observed_at)>new Date(obs.observed_at)
   ||new Date(state.observed_at).getTime()===new Date(obs.observed_at).getTime()&&!(reviewedCorrection&&obs.supersedes))) continue;
  const previousMatches=previous?.context_fingerprint===obs.context_fingerprint&&previous?.currency===obs.currency
   &&previous?.audience===obs.audience&&previous?.owner_id===obs.owner_id&&previous?.decision==='accepted';
  const prior=previousMatches?previous:null;
  const priorStock=state?.stock??prior?.stock;
  const hadBaseline=state?state.baseline_minor!=null:Boolean(prior);
  const baseline=state?(state.baseline_minor??obs.price_minor):(prior?.price_minor??obs.price_minor);
  const priorPrice=state?.last_price_minor??prior?.price_minor;
  const floor=Number(state?.floor_minor??baseline);
  await tx.query(`INSERT INTO basket_v1.alert_evaluation_state(watch_id,context_fingerprint,observation_id,stock,observed_at,baseline_minor,floor_minor,last_price_minor)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(watch_id,context_fingerprint) DO UPDATE SET
  observation_id=excluded.observation_id,stock=excluded.stock,observed_at=excluded.observed_at,last_price_minor=excluded.last_price_minor,
  baseline_minor=coalesce(alert_evaluation_state.baseline_minor,excluded.baseline_minor),floor_minor=coalesce(alert_evaluation_state.floor_minor,excluded.floor_minor)`,
  [w.id,obs.context_fingerprint,obs.id,obs.stock,obs.observed_at,baseline,floor,obs.price_minor]);
  if(w.lifecycle!=='active'||w.tracking!=='confirmed') continue;
  if(w.baseline_minor==null)await tx.query('UPDATE basket_v1.watch SET baseline_minor=$2 WHERE id=$1',[w.id,baseline]);
  if(!hadBaseline) continue;
  const events=w.rule.events||[];
  const low=events.includes('any_drop')&&Number(obs.price_minor)<floor;
  const target=events.includes('target')&&w.rule.target_minor!=null&&priorPrice!=null
   &&Number(priorPrice)>Number(w.rule.target_minor)&&Number(obs.price_minor)<=Number(w.rule.target_minor);
  const restock=events.includes('restock')&&w.rule.restock_enabled!==false&&priorStock==='out_of_stock' && obs.stock==='in_stock';
  if(!low&&!restock&&!target) continue;
  await tx.query('UPDATE basket_v1.alert_evaluation_state SET floor_minor=$3 WHERE watch_id=$1 AND context_fingerprint=$2',[w.id,obs.context_fingerprint,Math.min(floor,Number(obs.price_minor))]);
  const reasons=[low?'any_drop':null,restock?'restock':null,target?'target':null].filter(Boolean).sort();
  const type=reasons.length===1?(low?'new_low':reasons[0]):'watch';
  const eventKey=`watch:${w.id}:${w.rule_version}:${obs.id}:${reasons.join(',')}:${obs.context_fingerprint}`;
  const event=await enqueueEpisode(tx,{ownerId:w.owner_id,watchId:w.id,ruleVersion:w.rule_version,type,eventKey,evidenceIds:[obs.id],
   reasons:{events:reasons,priorStock,price_minor:obs.price_minor},payload:{watchId:w.id,observationId:obs.id,context:obs.context_fingerprint,
   type,reasons,price_minor:Number(obs.price_minor),currency:obs.currency,target_minor:w.rule.target_minor??null},at:now});
  if(event) created.push(event);
 }
 return created;
}

async function stillQualifies(tx,row,{revalidate,now}) {
 if(!row.watch_id) return revalidate ? Boolean(await revalidate(tx,row)) : false;
 const w=(await tx.query(`SELECT w.*,a.state AS account_state,c.region AS bound_region,c.audience AS bound_audience FROM basket_v1.watch w
 JOIN basket_v1.account a ON a.id=w.owner_id
 JOIN basket_v1.watch_source_context c ON c.watch_id=w.id AND c.owner_id=w.owner_id
 WHERE w.id=$1 AND c.context_fingerprint=$2 AND c.currency=w.currency AND c.local_variant_id=w.local_variant_id FOR SHARE OF w`,[row.watch_id,row.redacted_payload.context])).rows[0];
 if(!w ||w.account_state!=='active'||w.lifecycle!=='active'||w.tracking!=='confirmed'||Number(w.rule_version)!==Number(row.rule_version)) return false;
 if(!(await tx.query('SELECT basket_v1.alert_account_active($1) AS active',[w.owner_id])).rows[0].active) return false;
 await tx.query("SELECT set_config('app.user_id',$1,true)",[w.owner_id]);
 const o=(await tx.query(`SELECT o.* FROM basket_v1.alert_evaluation_state s JOIN basket_v1.observation o ON o.id=s.observation_id
 WHERE s.watch_id=$1 AND s.context_fingerprint=$2`,[row.watch_id,row.redacted_payload.context])).rows[0];
 const health=(await tx.query('SELECT consecutive_failures FROM basket_v1.source_health WHERE local_variant_id=$1',[w.local_variant_id])).rows[0];
 if(w.bound_audience==='public'&&health?.consecutive_failures>=2||new Date(now)-new Date(o?.observed_at)>86400000) return false;
 if(!o||o.region!==w.bound_region||o.audience!==w.bound_audience||!o.variant_confirmed||!['high','medium'].includes(o.quality_class)||new Date(o.observed_at)>new Date(now)||o.decision!=='accepted'||o.currency!==row.redacted_payload.currency||o.price_minor==null) return false;
 const reasons=row.redacted_payload.reasons||[row.type];
 return (reasons.includes('restock')&&o.stock==='in_stock')
 ||(reasons.includes('any_drop')&&Number(o.price_minor)<=row.redacted_payload.price_minor)
 ||(reasons.includes('target')&&Number(o.price_minor)<=Number(row.redacted_payload.target_minor));
}

// A durable unknown mark precedes any network effect. Losing a reply never authorizes resend.
export async function dispatchAlerts(inputDb,provider,{now=new Date(),quietHoursActive=false,revalidate,limit=100}={}) {
 now=new Date(now);
 const db={transaction:fn=>inputDb.transaction(tx=>asAlertWorker(tx,()=>fn(tx)))};
 if(!provider?.submit) throw new TypeError('Notification provider adapter required');
 const rows=await db.transaction(async tx=>(await tx.query(`SELECT o.*,e.watch_id,e.rule_version,e.type FROM basket_v1.notification_outbox o
 JOIN basket_v1.alert_episode e ON e.id=o.episode_id WHERE o.state IN ('pending','unknown')
 AND (o.next_attempt_at IS NULL OR o.next_attempt_at<=$1) ORDER BY e.created_at,o.id LIMIT $2`,[now,limit])).rows);
 const results=[];
 for(const row of rows) {
  if(row.state==='unknown') {
   let status; try {status=await provider.lookup?.(row.delivery_key);} catch {status=null;}
   if(status?.state==='accepted'||status?.state==='delivered') await db.transaction(tx=>tx.query(`UPDATE basket_v1.notification_outbox
    SET state=$2,provider_message_id=$3 WHERE id=$1 AND state='unknown'`,[row.id,status.state,status.messageId??null]));
   results.push({id:row.id,state:status?.state==='accepted'||status?.state==='delivered'?status.state:'unknown'}); continue;
  }
  if(typeof quietHoursActive==='function'?await quietHoursActive(row.owner_id,now):quietHoursActive) continue;
  const claimed=await db.transaction(async tx=>{
   const locked=(await tx.query('SELECT state FROM basket_v1.notification_outbox WHERE id=$1 FOR UPDATE',[row.id])).rows[0];
   if(locked?.state!=='pending') return false;
   if(!await stillQualifies(tx,row,{revalidate,now})) {await tx.query("UPDATE basket_v1.notification_outbox SET state='superseded' WHERE id=$1",[row.id]);return false;}
   await tx.query("UPDATE basket_v1.notification_outbox SET state='unknown',attempts=attempts+1 WHERE id=$1",[row.id]);return true;
  });
  if(!claimed) continue;
  let status; try {status=await provider.submit({deliveryKey:row.delivery_key,payload:row.redacted_payload});} catch {status=null;}
  const state=['accepted','delivered'].includes(status?.state)?status.state:status?.state==='rejected'?'failed':'unknown';
  await db.transaction(tx=>tx.query(`UPDATE basket_v1.notification_outbox SET state=$2,provider_message_id=$3
   WHERE id=$1 AND state='unknown'`,[row.id,state,status?.messageId??null]));
  results.push({id:row.id,state});
 }
 return results;
}
