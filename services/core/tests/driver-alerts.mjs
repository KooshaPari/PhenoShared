// Private controlled provider transport. No real recipient or network submission.
import {dispatchAlerts} from '../../worker/alerts.mjs';
import {revalidateSaleDigest} from '../../worker/sales.mjs';
import {revalidateWalletReminder} from '../../worker/wallet.mjs';

export function createProvider() {
 const submissions=[], accepted=new Map();
 const adapter={submissions,mode:{accept_then_timeout:false,status_lookup:'accepted'},
  async submit({deliveryKey,payload}) {
   submissions.push({deliveryKey,payload,submittedAt:new Date().toISOString()});
   const messageId=`synthetic-test-sink-${submissions.length}`;
   accepted.set(deliveryKey,{state:'accepted',messageId});
   if(adapter.mode.accept_then_timeout)throw new Error('Controlled sink accepted then reply lost');
   return accepted.get(deliveryKey);
  },
  async lookup(deliveryKey) {
   if(adapter.mode.status_lookup==='unavailable')return {state:'unavailable'};
   return accepted.get(deliveryKey)||{state:'unknown'};
  }
 };
 return adapter;
}

export async function alertAction(env,state,action,p) {
 if(action==='provider_mode') {
  state.provider??=createProvider();
  state.provider.mode={...state.provider.mode,...p};return {configured:true};
 }
 if(action==='quiet_hours') {state.quietHoursActive=Boolean(p.active_now);return {active_now:state.quietHoursActive};}
 if(action==='clear_baseline') {
  // Explicit protected protocol setup, not an application command or public route.
  const id=env.id(p.watch);
  await env.pg.query('UPDATE basket_v1.watch SET baseline_minor=NULL,alert_floor_minor=NULL WHERE id=$1',[id]);
  await env.pg.query('UPDATE basket_v1.alert_evaluation_state SET baseline_minor=NULL,floor_minor=NULL WHERE watch_id=$1',[id]);
  return {updated:true};
 }
 if(action==='set_prior_stock') {
  if(!['in_stock','out_of_stock','unknown','preorder','backorder'].includes(p.stock))throw new Error('Invalid stock setup');
  const id=env.id(p.watch);
  const row=(await env.pg.query(`SELECT w.id,o.context_fingerprint,o.id AS observation_id,o.observed_at
   FROM basket_v1.watch w JOIN basket_v1.observation o ON o.local_variant_id=w.local_variant_id
   WHERE w.id=$1 AND o.decision='accepted' ORDER BY o.observed_at DESC LIMIT 1`,[id])).rows[0];
  if(!row)throw new Error('Prior accepted evidence unavailable');
  await env.pg.query(`INSERT INTO basket_v1.alert_evaluation_state(watch_id,context_fingerprint,observation_id,stock,observed_at)
   VALUES($1,$2,$3,$4,$5) ON CONFLICT(watch_id,context_fingerprint) DO UPDATE SET stock=excluded.stock`,
   [id,row.context_fingerprint,row.observation_id,p.stock,row.observed_at]);
  return {updated:true};
 }
 if(action==='run_jobs') {
  state.provider??=createProvider();
  const rows=await dispatchAlerts(env.workerAdapter,state.provider,{now:state.now,quietHoursActive:state.quietHoursActive||false,
   revalidate:async(tx,row)=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[row.owner_id]);return row.type==='sale_digest'?revalidateSaleDigest(tx,row,state.now):revalidateWalletReminder(tx,row,state.now);}});
  return {drained:rows.length};
 }
 if(action==='inspect'&&p.kind==='notifications') {
  const counts=(await env.pg.query(`SELECT
   (SELECT count(*) FROM basket_v1.alert_episode) AS episodes,
   (SELECT count(*) FROM basket_v1.alert_episode e LEFT JOIN basket_v1.notification_outbox o ON o.episode_id=e.id WHERE o.id IS NULL) AS orphan_episodes,
   (SELECT count(*) FROM basket_v1.notification_outbox o LEFT JOIN basket_v1.alert_episode e ON e.id=o.episode_id WHERE e.id IS NULL) AS orphan_outbox`)).rows[0];
  const rows=(await env.pg.query(`SELECT o.*,e.type,e.created_at FROM basket_v1.notification_outbox o
   JOIN basket_v1.alert_episode e ON e.id=o.episode_id ORDER BY e.created_at,o.id`)).rows;
  const result={new_episode_count:Number(counts.episodes),wallet_reminder_count:rows.filter(row=>row.type==='wallet_reminder').length,provider_submit_count:state.provider?.submissions.length||0,
   orphan_episode_count:Number(counts.orphan_episodes),orphan_outbox_count:Number(counts.orphan_outbox),
   latest_delivery_state:rows.at(-1)?.state??null};
  let old=0;
  for(const submission of state.provider?.submissions||[]) {
   const payload=submission.payload;
   if(!payload.walletId||payload.scheduleRevision==null)continue;
   const current=(await env.pg.query('SELECT reminder_schedule_revision FROM basket_v1.wallet_item WHERE id=$1',[payload.walletId])).rows[0];
   if(current&&Number(current.reminder_schedule_revision)!==Number(payload.scheduleRevision))old++;
  }
  result.old_schedule_dispatch_count=old;
  return result;
 }
 return null;
}
