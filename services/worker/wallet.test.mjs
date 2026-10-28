import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { scheduleWallet,runWalletReminders,revalidateWalletReminder } from './wallet.mjs';
const require=createRequire(new URL('../core/package.json',import.meta.url));
const {PGlite}=require('@electric-sql/pglite');

async function fixture() {
 const pg=new PGlite(); await pg.waitReady;
 const original=await readFile(new URL('../../specification/db/v1/001_foundation.reference.sql',import.meta.url),'utf8');
 await pg.exec(original);
 for(const name of ['002_core_access.sql','003_wallet_capture_access.sql','004_deletion_requests.sql','009_wallet_worker.sql'])
  await pg.exec(await readFile(new URL('../../db/migrations/'+name,import.meta.url),'utf8'));
 await pg.exec('GRANT SELECT,INSERT,UPDATE ON basket_v1.alert_episode,basket_v1.notification_outbox TO basket_wallet_worker');
 const owner=randomUUID(),other=randomUUID(),retailer=randomUUID(),wallet=randomUUID();
 for(const id of [owner,other])await pg.query("INSERT INTO basket_v1.account(id,email_ciphertext,timezone,state,created_at) VALUES($1,'synthetic','America/Los_Angeles','active',now())",[id]);
 await pg.query("INSERT INTO basket_v1.retailer(id,name,candidate_domains,price_stock_status,sale_status,version) VALUES($1,'synthetic','[]','unassessed','unassessed',1)",[retailer]);
 await pg.query(`INSERT INTO basket_v1.wallet_item(id,owner_id,retailer_id,kind,primary_value,amount_minor,currency,has_code,expiry_precision,expiry_date,expiry_timezone,timezone_assumed,terms,status,source,value_origin,reminder_days,muted,version,created_at)
 VALUES($1,$2,$3,'promotional_credit','amount',4000,'USD',false,'date','2026-11-02','America/Los_Angeles',false,'{}','active','user_entered','existing_promotional_value','[14,7,3,1]',false,1,now())`,[wallet,owner,retailer]);
 const db={transaction:fn=>pg.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_wallet_worker');return fn(tx)})};
 const args={ownerId:owner,walletId:wallet,now:'2026-10-05T18:00:00Z'};
 const enqueue=async(tx,opts)=>{
   const episodeId=randomUUID(),outboxId=randomUUID();
   await tx.query(`INSERT INTO basket_v1.alert_episode(id,owner_id,type,event_key,evidence_ids,reasons,created_at) VALUES($1,$2,$3,$4,'[]',$5,$6)`,[episodeId,owner,opts.type,opts.eventKey,opts.reasons,opts.at]);
   await tx.query(`INSERT INTO basket_v1.notification_outbox(id,owner_id,episode_id,channel,delivery_key,state,redacted_payload) VALUES($1,$2,$3,'email',$4,'pending',$5)`,[outboxId,owner,episodeId,opts.eventKey,opts.payload]);
   return {episodeId,outboxId};
 };
 return {pg,db,args,owner,other,wallet,enqueue};
}
async function withFixture(fn){const f=await fixture();try{await fn(f)}finally{await f.pg.close()}}
test('FA-WALLET-03 calendar windows cross DST at 09:00 local',()=>withFixture(async f=>{
 const {jobs}=await scheduleWallet(f.db,f.args);
 assert.equal(jobs.find(r=>r.window_days===1).at,'2026-11-01T17:00:00.000Z');
 assert.equal(jobs.find(r=>r.window_days===3).at,'2026-10-30T16:00:00.000Z');
}));
test('FA-WALLET-01 metadata version changes never reissue a delivered window',()=>withFixture(async f=>{
 await runWalletReminders(f.db,{...f.args,now:'2026-10-19T16:00:00Z',enqueue:f.enqueue});
 await f.pg.query("UPDATE basket_v1.wallet_reminder SET state='delivered' WHERE state='pending'");
 await f.pg.query('UPDATE basket_v1.wallet_item SET version=version+1 WHERE id=$1',[f.wallet]);
 assert.equal((await runWalletReminders(f.db,{...f.args,now:'2026-10-19T16:00:00Z',enqueue:f.enqueue})).queued,0);
 assert.equal((await f.pg.query('SELECT count(*)::int n FROM basket_v1.notification_outbox')).rows[0].n,1);
}));
test('FA-WALLET-02 schedule changes supersede pending outbox and dispatch revalidates',()=>withFixture(async f=>{
 await runWalletReminders(f.db,{...f.args,now:'2026-10-19T16:00:00Z',enqueue:f.enqueue});
 const row=(await f.pg.query('SELECT * FROM basket_v1.notification_outbox')).rows[0];
 await f.pg.query("UPDATE basket_v1.wallet_item SET expiry_date='2026-12-01',reminder_schedule_revision=2 WHERE id=$1",[f.wallet]);
 const allowed=await f.db.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[f.owner]);return revalidateWalletReminder(tx,row,'2026-10-19T16:00:00Z')});
 assert.equal(allowed,false);
 assert.equal((await f.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');
}));
test('FA-WALLET-04 late scheduling produces one catch-up and cannot recreate omitted windows',()=>withFixture(async f=>{
 await f.pg.query("UPDATE basket_v1.wallet_item SET expiry_date='2026-10-06' WHERE id=$1",[f.wallet]);
 const options={...f.args,now:'2026-10-05T18:00:00Z',enqueue:f.enqueue};
 assert.equal((await runWalletReminders(f.db,options)).queued,1);
 assert.equal((await runWalletReminders(f.db,options)).queued,0);
 assert.equal((await f.pg.query("SELECT count(*)::int n FROM basket_v1.wallet_reminder WHERE state='pending'")).rows[0].n,1);
}));
test('FA-WALLET-05 used archived muted and expired items cannot enqueue',()=>withFixture(async f=>{
 for(const status of ['used','archived','expired']){
  await f.pg.query('UPDATE basket_v1.wallet_item SET status=$1 WHERE id=$2',[status,f.wallet]);
  assert.equal((await runWalletReminders(f.db,{...f.args,now:'2026-11-01T18:00:00Z',enqueue:f.enqueue})).queued,0);
 }
 await f.pg.query("UPDATE basket_v1.wallet_item SET status='active',muted=true WHERE id=$1",[f.wallet]);
 assert.deepEqual((await scheduleWallet(f.db,f.args)).jobs,[]);
}));
test('FA-WALLET-07 unknown expiry and expired local day produce no jobs',()=>withFixture(async f=>{
 assert.deepEqual((await scheduleWallet(f.db,{...f.args,now:'2026-11-03T08:00:00Z'})).jobs,[]);
 await f.pg.query("UPDATE basket_v1.wallet_item SET expiry_precision='unknown',expiry_date=NULL WHERE id=$1",[f.wallet]);
 assert.deepEqual((await scheduleWallet(f.db,f.args)).jobs,[]);
}));
test('Wallet worker preserves ownership and transactional episode rollback',()=>withFixture(async f=>{
 assert.deepEqual(await scheduleWallet(f.db,{...f.args,ownerId:f.other}),{jobs:[]});
 await assert.rejects(runWalletReminders(f.db,{...f.args,now:'2026-10-19T16:00:00Z',enqueue:async(tx,opts)=>{await f.enqueue(tx,opts);throw new Error('synthetic interruption')}}));
 assert.equal((await f.pg.query('SELECT count(*)::int n FROM basket_v1.notification_outbox')).rows[0].n,0);
 assert.equal((await f.pg.query('SELECT count(*)::int n FROM basket_v1.wallet_reminder')).rows[0].n,0);
}));
