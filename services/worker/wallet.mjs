import { randomUUID } from 'node:crypto';

function instant(now) {
  const value = new Date(now);
  if (!Number.isFinite(value.getTime())) throw new TypeError('Valid reminder clock required');
  return value.toISOString();
}
async function principal(tx, ownerId) {
  await tx.query("SELECT set_config('app.user_id',$1,true)", [ownerId]);
}
async function item(tx, walletId) {
  return (await tx.query(`SELECT * FROM basket_v1.wallet_item WHERE id=$1
    AND deletion_requested_at IS NULL FOR UPDATE`, [walletId])).rows[0];
}
// Caller holds the item row lock. Metadata-only versions preserve all windows.
export async function synchronizeWalletSchedule(tx, wallet) {
  const changed = await tx.query(`UPDATE basket_v1.wallet_reminder SET state='superseded'
    WHERE wallet_item_id=$1 AND state IN ('queued','pending')
    AND (schedule_revision<>$2 OR $3<>'active' OR $4 OR $5='unknown') RETURNING episode_id`,
  [wallet.id, wallet.reminder_schedule_revision, wallet.status, wallet.muted, wallet.expiry_precision]);
  for (const row of changed.rows) if (row.episode_id) {
    await tx.query(`UPDATE basket_v1.notification_outbox SET state='superseded'
      WHERE episode_id=$1 AND state='pending'`, [row.episode_id]);
  }
}
async function calendar(tx, wallet, now) {
  if (wallet.status !== 'active' || wallet.muted || wallet.expiry_precision === 'unknown') return [];
  const days = wallet.reminder_days;
  if (!Array.isArray(days) || days.length > 16 || new Set(days).size !== days.length ||
    days.some(day => !Number.isInteger(day) || day < 0 || day > 365)) throw new TypeError('Invalid reminder windows');
  const zone = wallet.expiry_timezone || 'UTC';
  const expiryDate = wallet.expiry_date instanceof Date ? wallet.expiry_date.toISOString().slice(0,10) : wallet.expiry_date;
  const rows = (await tx.query(`WITH expiry AS (
    SELECT CASE WHEN $1='date' THEN $2::date ELSE ($3::timestamptz AT TIME ZONE $4)::date END AS day,
    CASE WHEN $1='date' THEN (($2::date+1)::timestamp AT TIME ZONE $4) ELSE $3::timestamptz END AS expires
  ) SELECT d AS window_days, ((day-d)::timestamp + interval '9 hours') AT TIME ZONE $4 AS reminder_at
    FROM expiry CROSS JOIN unnest($5::integer[]) d
    WHERE expires>$6::timestamptz AND (((day-d)::timestamp+interval '9 hours') AT TIME ZONE $4)<expires
    ORDER BY reminder_at`, [wallet.expiry_precision,expiryDate,wallet.expiry_instant,zone,days,now])).rows;
  return rows.map(row => ({window_days: row.window_days, at:new Date(row.reminder_at).toISOString()}));
}
async function schedule(tx, wallet, now, channel) {
  await synchronizeWalletSchedule(tx,wallet);
  const planned = await calendar(tx,wallet,now);
  const previous = (await tx.query(`SELECT * FROM basket_v1.wallet_reminder
    WHERE wallet_item_id=$1 AND schedule_revision=$2 AND channel=$3`,
  [wallet.id,wallet.reminder_schedule_revision,channel])).rows;
  const seen = new Set(previous.map(row=>row.window_days));
  const absent = planned.filter(row=>!seen.has(row.window_days));
  const overdue = absent.filter(row=>row.at<now);
  const current = absent.filter(row=>row.at>=now);
  if (overdue.length) current.unshift({...overdue.at(-1),at:now,catch_up:true});
  // Record omitted past windows as superseded too, so subsequent scheduling cannot resurrect them.
  for (const row of absent) {
    const selected=current.find(candidate=>candidate.window_days===row.window_days);
    await tx.query(`INSERT INTO basket_v1.wallet_reminder
      (id,wallet_item_id,owner_id,item_version,schedule_revision,window_days,channel,reminder_at,state,dedup_key,catch_up)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING`,
    [randomUUID(),wallet.id,wallet.owner_id,wallet.version,wallet.reminder_schedule_revision,row.window_days,
      channel,selected?.at||row.at,selected?'queued':'superseded',
      `wallet:${wallet.id}:${wallet.reminder_schedule_revision}:${row.window_days}:${channel}`,Boolean(selected?.catch_up)]);
  }
}
export async function scheduleWallet(db,{ownerId,walletId,now,channel='email'}) {
  now=instant(now);
  return db.transaction(async tx=>{
    await principal(tx,ownerId);
    const wallet=await item(tx,walletId); if(!wallet) return {jobs:[]};
    await schedule(tx,wallet,now,channel);
    return readWalletSchedule(tx,{walletId});
  });
}
export async function readWalletSchedule(tx,{walletId}) {
  const jobs=(await tx.query(`SELECT id,window_days,reminder_at,state,catch_up,schedule_revision
    FROM basket_v1.wallet_reminder WHERE wallet_item_id=$1 AND state<>'superseded' ORDER BY reminder_at`,[walletId])).rows;
  return {jobs:jobs.map(row=>({...row,at:new Date(row.reminder_at).toISOString(),schedule_revision:Number(row.schedule_revision)}))};
}
// Enqueue writes a real shared-transaction episode/outbox. No send is assumed here.
export async function runWalletReminders(db,{ownerId,walletId,now,channel='email',enqueue}) {
  now=instant(now);
  if(typeof enqueue!=='function') throw new TypeError('Transactional outbox adapter required');
  return db.transaction(async tx=>{
    await principal(tx,ownerId);
    const wallet=await item(tx,walletId); if(!wallet)return {queued:0};
    await schedule(tx,wallet,now,channel);
    if(!(await calendar(tx,wallet,now)).length) {
      await tx.query(`UPDATE basket_v1.wallet_reminder SET state='superseded' WHERE wallet_item_id=$1 AND state='queued'`,[walletId]);
      return {queued:0};
    }
    const due=(await tx.query(`SELECT * FROM basket_v1.wallet_reminder
      WHERE wallet_item_id=$1 AND schedule_revision=$2 AND channel=$3 AND state='queued'
      AND reminder_at<=$4 ORDER BY reminder_at DESC FOR UPDATE`,
    [walletId,wallet.reminder_schedule_revision,channel,now])).rows;
    if(!due.length)return {queued:0};
    // A worker waking late sends one catch-up, never all missed windows.
    for(const obsolete of due.slice(1))await tx.query("UPDATE basket_v1.wallet_reminder SET state='superseded' WHERE id=$1",[obsolete.id]);
    const row=due[0];
    const result=await enqueue(tx,{ownerId,type:'wallet_reminder',eventKey:row.dedup_key,
      evidenceIds:[],reasons:{window_days:row.window_days},
      payload:{walletId,reminderId:row.id,scheduleRevision:Number(row.schedule_revision)},at:now});
    await tx.query("UPDATE basket_v1.wallet_reminder SET state='pending',episode_id=$2 WHERE id=$1",[row.id,result.episodeId]);
    return {queued:1,reminderId:row.id};
  });
}
async function validateReminder(tx,outbox,now) {
  now=instant(now);
  const payload=outbox.redacted_payload;
  if(!payload?.reminderId || !payload?.walletId)return false;
  const wallet=await item(tx,payload.walletId); if(!wallet)return false;
  await synchronizeWalletSchedule(tx,wallet);
  const row=(await tx.query(`SELECT * FROM basket_v1.wallet_reminder WHERE id=$1 AND wallet_item_id=$2`,
    [payload.reminderId,wallet.id])).rows[0];
  return Boolean(row && row.state==='pending' && Number(row.schedule_revision)===Number(wallet.reminder_schedule_revision)
    && (await calendar(tx,wallet,now)).length && new Date(row.reminder_at).getTime()<=Date.parse(now));
}

// A restricted parent worker login holds both dedicated worker memberships.
// Restore the dispatcher's role even on failed validation; shoppers are not members.
export async function revalidateWalletReminder(tx,outbox,now) {
  const role=(await tx.query('SELECT current_user AS role')).rows[0].role;
  await tx.query('SET LOCAL ROLE basket_wallet_worker');
  try { return await validateReminder(tx,outbox,now); }
  finally { await tx.query('SET LOCAL ROLE "'+role.replaceAll('"','""')+'"'); }
}
