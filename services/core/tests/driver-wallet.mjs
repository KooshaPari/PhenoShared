// Private transport adapter: HTTP edits and persisted worker evidence only.
import { randomUUID } from 'node:crypto';
import { scheduleWallet,runWalletReminders,revalidateWalletReminder } from '../../worker/wallet.mjs';
import { enqueueEpisode,dispatchAlerts } from '../../worker/alerts.mjs';

function iso(value) { return value instanceof Date ? value.toISOString() : value; }
async function walletRow(env,id) {
 return (await env.pg.query('SELECT * FROM basket_v1.wallet_item WHERE id=$1',[id])).rows[0];
}
function alias(env,id) {return [...env.ids].find(([,value])=>value===id)?.[0];}
async function worker(env,owner,fn) {
 return env.workerAdapter.transaction(async tx=>{
  await tx.query("SELECT set_config('app.user_id',$1,true)",[owner]);
  await tx.query('SET LOCAL ROLE basket_wallet_worker');
  return fn(tx);
 });
}
function clock(state,p) {
 if(p.now && (!state.now || Date.parse(p.now)>Date.parse(state.now)))state.now=p.now;
 return state.now;
}
export async function walletAction(env,state,action,p) {
 if(action==='wallet_edit') {
  // WalletPatch has no title representation. Preserve the blocked interface gap.
  if(Object.hasOwn(p,'title'))return null;
  const id=env.id(p.wallet), row=await walletRow(env,id); if(!row)throw new Error('Wallet fixture unavailable');
  state.walletBaselines??=new Map();
  if(!state.walletBaselines.has(id))state.walletBaselines.set(id,row.amount_minor===null?null:Number(row.amount_minor));
  const body={expected_version:Number(row.version)};
  if(Object.hasOwn(p,'expiry_date') || Object.hasOwn(p,'timezone')) {
   const date=Object.hasOwn(p,'expiry_date')?p.expiry_date:iso(row.expiry_date)?.slice(0,10);
   body.expiry={precision:date?'date':'unknown',date:date||null,instant:null,
    timezone:p.timezone||row.expiry_timezone,timezone_assumed:row.timezone_assumed};
  }
  if(Object.hasOwn(p,'amount_minor'))body.amount={amount_minor:p.amount_minor,currency:row.currency.trim()};
  if(Object.hasOwn(p,'reason'))body.terms={...row.terms,redemption_notes:p.reason};
  for(const field of ['status','muted','reminder_days','value_origin'])if(Object.hasOwn(p,field))body[field]=p[field];
  if(Object.keys(body).length===1)return null;
  state.walletId=id;
  const result=await env.request(p.actor||alias(env,row.owner_id),'PATCH','/wallet/@'+p.wallet,body,
   {'Idempotency-Key':p.idempotency_key||randomUUID()});
  state.last=result;
  return result;
 }
 if(action==='wallet_schedule'||action==='wallet_reminders') {
  const id=env.id(p.wallet),row=await walletRow(env,id);if(!row)throw new Error('Wallet fixture unavailable');
  state.walletId=id;
  const args={ownerId:row.owner_id,walletId:id,now:clock(state,p)};
  // Restrict each worker transaction, while the parent retains explicit alert membership.
  const db={transaction:fn=>worker(env,row.owner_id,fn)};
  if(action==='wallet_schedule')return scheduleWallet(db,args);
  const queued=await runWalletReminders(db,{...args,enqueue:enqueueEpisode});
  const deliveries=await dispatchAlerts(env.workerAdapter,state.provider,
   {now:args.now,quietHoursActive:state.quietHoursActive??state.quiet??false,
    revalidate:async(tx,outbox)=>{
     await tx.query("SELECT set_config('app.user_id',$1,true)",[outbox.owner_id]);
     return revalidateWalletReminder(tx,outbox,args.now);
    }});
  return {...queued,deliveries};
 }
 if(action==='inspect' && p.kind==='wallet_schedule') {
  const id=state.walletId;
  if(!id)return {jobs:[]};
  const row=await walletRow(env,id);
  const rows=(await env.pg.query(`SELECT window_days,reminder_at,state,catch_up FROM basket_v1.wallet_reminder
   WHERE wallet_item_id=$1 AND schedule_revision=$2 AND state<>'superseded' ORDER BY reminder_at`,[id,row.reminder_schedule_revision])).rows;
  const jobs=rows.map(r=>({window_days:r.window_days,at:new Date(r.reminder_at).toISOString(),state:r.state,catch_up:r.catch_up}));
  const result={jobs};for(const r of jobs)result['window_'+r.window_days]=r;
  return result;
 }
 if(action==='inspect' && p.kind==='wallet') {
  const rows=(await env.pg.query('SELECT * FROM basket_v1.wallet_item')).rows;
  const out={};
  for(const row of rows) {
   const snapshots=(await env.pg.query(`SELECT redacted_snapshot FROM basket_v1.wallet_revision
     WHERE wallet_item_id=$1 ORDER BY version`,[row.id])).rows;
   // Count persisted amount transitions. The first revision after a seeded record
   // is a real edit; normal API creates include an initial snapshot already.
   let count=0,prior=state.walletBaselines?.get(row.id);
   for(const {redacted_snapshot:snapshot} of snapshots) {
    const amount=snapshot.amount?.amount_minor??null;
    if(prior!==undefined && amount!==prior)count++;
    prior=amount;
   }
   out[alias(env,row.id)]={amount_minor:row.amount_minor===null?null:Number(row.amount_minor),status:row.status,
    version:Number(row.version),schedule_revision:Number(row.reminder_schedule_revision),value_origin:row.value_origin,adjustments_count:count};
  }
  return out;
 }
 if(action==='inspect' && p.kind==='savings') {
  // This Wallet worker has no savings mutation path. Corroborate against the
  // actual ledger rather than turning a requested answer into a driver constant.
  const rows=(await env.pg.query('SELECT * FROM basket_v1.savings_entry')).rows;
  return {automatic_new_savings_minor:rows.length===0?0:null};
 }
 return null;
}
