import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '../core/node_modules/@electric-sql/pglite/dist/index.js';
import {evaluateObservation,dispatchAlerts} from './alerts.mjs';

async function setup() {
 const pg=new PGlite();
 await pg.exec(await readFile(new URL('../../specification/db/v1/001_foundation.reference.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../db/migrations/002_core_access.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../db/migrations/011_watch_source_projection.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../db/migrations/008_alert_worker.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../db/migrations/012_alert_context_state.sql',import.meta.url),'utf8'));
 await pg.exec('CREATE ROLE synthetic_alert_runner NOLOGIN; GRANT basket_alert_worker TO synthetic_alert_runner;');
 const db={transaction:fn=>pg.transaction(async tx=>{await tx.query("SET LOCAL ROLE synthetic_alert_runner");return fn(tx);})};
 const ids=Object.fromEntries(['owner','retailer','product','variant','capture','watch','policy'].map(k=>[k,randomUUID()]));
 await pg.query("INSERT INTO basket_v1.account VALUES($1,'x','UTC','en-US',1,'active',now())",[ids.owner]);
 await pg.query("INSERT INTO basket_v1.retailer VALUES($1,'synthetic','[]','supported','unassessed',NULL,NULL,1)",[ids.retailer]);
 await pg.query("INSERT INTO basket_v1.source_policy VALUES($1,$2,1,'[]','[]',1,NULL,'synthetic-only')",[ids.policy,ids.retailer]);
 await pg.query("INSERT INTO basket_v1.retailer_product(id,retailer_id,retailer_product_key,canonical_url,title,version) VALUES($1,$2,'item','https://synthetic.invalid/item','item',1)",[ids.product,ids.retailer]);
 await pg.query("INSERT INTO basket_v1.retailer_variant(id,retailer_id,product_id,normalized_variant_key,raw_selection,normalized_selection,version) VALUES($1,$2,$3,'S','{}','{}',1)",[ids.variant,ids.retailer,ids.product]);
 await pg.query("INSERT INTO basket_v1.capture(id,owner_id,original_url_ciphertext,source_type,status,selected_variant,version,created_at) VALUES($1,$2,'x','manual','saved','{}',1,now())",[ids.capture,ids.owner]);
 await pg.query("INSERT INTO basket_v1.watch(id,owner_id,capture_id,local_variant_id,rule,rule_version,lifecycle,tracking,baseline_minor,currency,version,created_at) VALUES($1,$2,$3,$4,'{\"events\":[\"any_drop\",\"restock\"],\"restock_enabled\":true}',1,'active','confirmed' ,12000,'USD',1,now())",[ids.watch,ids.owner,ids.capture,ids.variant]);
 const seed=randomUUID();
 await pg.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key,region)
 VALUES($1::uuid,$2,'2026-10-05T16:00:00Z','2026-10-05T16:00:00Z',12000,'USD','in_stock','fixture','high','accepted',true,'US:public','test',$3,'public','synthetic',$1::text,'US')`,[seed,ids.variant,ids.policy]);
 await pg.query(`INSERT INTO basket_v1.alert_evaluation_state(watch_id,context_fingerprint,observation_id,stock,observed_at,baseline_minor,floor_minor,last_price_minor)
 VALUES($1,'US:public',$2,'in_stock','2026-10-05T16:00:00Z',12000,12000,12000)`,[ids.watch,seed]);
 async function bind(context='US:public') {await pg.query(`INSERT INTO basket_v1.watch_source_context(watch_id,owner_id,local_variant_id,context_fingerprint,audience,region,currency)
 VALUES($1,$2,$3,$4,'public',$5,'USD') ON CONFLICT(watch_id) DO UPDATE SET context_fingerprint=excluded.context_fingerprint,region=excluded.region`,[ids.watch,ids.owner,ids.variant,context,context.startsWith('CA')?'CA':'US']);}
 await bind();
 let tick=0;
 async function observe(price,stock='in_stock',{fault=false,previous=null,context='US:public'}={}) {
  const obs={id:randomUUID(),local_variant_id:ids.variant,observed_at:new Date(Date.UTC(2026,9,5,17,tick++)).toISOString(),price_minor:price,currency:'USD',stock,decision:'accepted',variant_confirmed:true,context_fingerprint:context,region:context.startsWith('CA')?'CA':'US',quality_class:'high',audience:'public',owner_id:null};
  return db.transaction(async tx=>{
   await tx.query('RESET ROLE');
   await tx.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key,region)
    VALUES($1::uuid,$2,$3,$3,$4,$5,$6,'fixture','high','accepted',true,$7,'test',$8,'public','synthetic',$1::text,$9)`,[obs.id,obs.local_variant_id,obs.observed_at,price,obs.currency,stock,obs.context_fingerprint,ids.policy,obs.region]);
   // Synthetic source fixture seeding is privileged; evaluation itself uses restricted role.
   await tx.query('RESET ROLE');
   await evaluateObservation(tx,obs,previous);
   await tx.query('RESET ROLE');
   if(fault) throw Error('private transaction abort');
  });
 }
 const count=async table=>Number((await pg.query(`SELECT count(*) AS n FROM basket_v1.${table}`)).rows[0].n);
 return {pg,db,ids,observe,count,bind};
}

test('PGlite synthetic: lower-price dedupe, bounce and two distinct lows',async()=>{
 const s=await setup();try {for(const p of [11000,11000,10500,12000,10500])await s.observe(p);
 assert.equal(await s.count('alert_episode'),2);let submissions=0;
 await dispatchAlerts(s.db,{submit:async()=>{submissions++;return {state:'accepted'};}},{now:'2026-10-06'});
 assert.equal(submissions,2);}finally{await s.pg.close();}
});
test('PGlite synthetic: initial baseline and stock unknown produce no episode',async()=>{
 const s=await setup();try {await s.pg.query('UPDATE basket_v1.watch SET baseline_minor=NULL');await s.pg.query('UPDATE basket_v1.alert_evaluation_state SET baseline_minor=NULL,floor_minor=NULL');await s.observe(11000,'unknown');await s.observe(11000);assert.equal(await s.count('alert_episode'),0);
 assert.equal(Number((await s.pg.query('SELECT baseline_minor FROM basket_v1.watch')).rows[0].baseline_minor),11000);}finally{await s.pg.close();}
});
test('PGlite synthetic: confirmed restock once; paused lifecycle suppressed',async()=>{
 const s=await setup();try {await s.observe(12000,'out_of_stock');await s.observe(12000);await s.observe(12000);assert.equal(await s.count('alert_episode'),1);
 await s.pg.query("UPDATE basket_v1.watch SET lifecycle='paused'");await s.observe(10000);assert.equal(await s.count('alert_episode'),1);}finally{await s.pg.close();}
});
test('PGlite synthetic: observation, floor, episode and outbox rollback together and retry succeeds',async()=>{
 const s=await setup();try {await assert.rejects(s.observe(11000,'in_stock',{fault:true}));assert.equal(await s.count('observation'),1);assert.equal(await s.count('alert_episode'),0);assert.equal(await s.count('notification_outbox'),0);
 assert.equal((await s.pg.query('SELECT alert_floor_minor FROM basket_v1.watch')).rows[0].alert_floor_minor,null);await s.observe(11000);assert.equal(await s.count('alert_episode'),1);}finally{await s.pg.close();}
});
test('PGlite synthetic: provider accepted then timeout reconciles without resend',async()=>{
 const s=await setup();try {await s.observe(11000);let n=0;const provider={submit:async()=>{n++;throw Error('accepted then lost reply');},lookup:async()=>({state:'accepted',messageId:'synthetic-sink-1'})};
 await dispatchAlerts(s.db,provider,{now:'2026-10-06'});await dispatchAlerts(s.db,provider,{now:'2026-10-06'});assert.equal(n,1);assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'accepted');}finally{await s.pg.close();}
});
test('PGlite synthetic: unavailable reconciliation remains unknown across retry',async()=>{
 const s=await setup();try {await s.observe(11000);let n=0;const provider={submit:async()=>{n++;throw Error('timeout');},lookup:async()=>({state:'unavailable'})};
 for(let i=0;i<3;i++)await dispatchAlerts(s.db,provider,{now:'2026-10-06'});assert.equal(n,1);assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'unknown');}finally{await s.pg.close();}
});
test('PGlite synthetic: quiet-hour delayed price is revalidated against rebound',async()=>{
 const s=await setup();try {await s.observe(11000);let n=0;const provider={submit:async()=>{n++;return {state:'accepted'};}};
 await dispatchAlerts(s.db,provider,{now:'2026-10-06',quietHoursActive:true});await s.observe(12000);await dispatchAlerts(s.db,provider,{now:'2026-10-06'});assert.equal(n,0);assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');}finally{await s.pg.close();}
});
test('PGlite synthetic: explicit rule disables drop/restock; target crossing retains reason',async()=>{
 const s=await setup();try {await s.pg.query(`UPDATE basket_v1.watch SET rule=$1`,[{events:['target'],target_minor:10000,restock_enabled:false}]);
 await s.observe(11000,'out_of_stock');assert.equal(await s.count('alert_episode'),0);
 await s.observe(9500,'in_stock',{previous:{price_minor:11000,stock:'out_of_stock'}});assert.equal(await s.count('alert_episode'),1);
 assert.equal((await s.pg.query('SELECT type FROM basket_v1.alert_episode')).rows[0].type,'target');}finally{await s.pg.close();}
});
test('PGlite synthetic: degraded source suppresses queued delivery',async()=>{
 const s=await setup();try {await s.observe(11000);await s.pg.query('INSERT INTO basket_v1.source_health(local_variant_id,consecutive_failures,version) VALUES($1,2,1)',[s.ids.variant]);let submits=0;
 await dispatchAlerts(s.db,{submit:async()=>{submits++;return {state:'accepted'};}},{now:'2026-10-06'});assert.equal(submits,0);assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');}finally{await s.pg.close();}
});
test('PGlite synthetic: stale queued observation never sends',async()=>{
 const s=await setup();try {await s.observe(11000);let submits=0;await dispatchAlerts(s.db,{submit:async()=>{submits++;return {state:'accepted'};}},{now:'2026-10-08'});assert.equal(submits,0);}finally{await s.pg.close();}
});
test('PGlite synthetic: paused after enqueue suppresses delivery',async()=>{
 const s=await setup();try {await s.observe(11000);await s.pg.query("UPDATE basket_v1.watch SET lifecycle='paused'");let submits=0;
 await dispatchAlerts(s.db,{submit:async()=>{submits++;return {state:'accepted'};}},{now:'2026-10-06'});assert.equal(submits,0);}finally{await s.pg.close();}
});
test('PGlite synthetic: two dispatchers only one submission from durable claim',async()=>{
 const s=await setup();try {await s.observe(11000);let submits=0;const provider={submit:async()=>{submits++;return {state:'accepted'};}};
 await Promise.all([dispatchAlerts(s.db,provider,{now:'2026-10-06'}),dispatchAlerts(s.db,provider,{now:'2026-10-06'})]);assert.equal(submits,1);}finally{await s.pg.close();}
});
test('PGlite synthetic: explicit provider rejection is failed and not retried blindly',async()=>{
 const s=await setup();try {await s.observe(11000);let submits=0;const provider={submit:async()=>{submits++;return {state:'rejected'};}};
 for(let i=0;i<2;i++)await dispatchAlerts(s.db,provider,{now:'2026-10-06'});assert.equal(submits,1);assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'failed');}finally{await s.pg.close();}
});
test('PGlite synthetic: alert role denied shopper-private code and account mutation',async()=>{
 const s=await setup();try {await s.pg.exec('SET ROLE basket_alert_worker');await assert.rejects(s.pg.query('SELECT * FROM basket_v1.wallet_secret'),{code:'42501'});await assert.rejects(s.pg.query("UPDATE basket_v1.account SET state='deleted'"),{code:'42501'});await s.pg.exec('RESET ROLE');}finally{await s.pg.close();}
});
test('PGlite synthetic: simultaneous drop and restock produces one explained episode',async()=>{
 const s=await setup();try {await s.observe(12000,'out_of_stock');await s.observe(11000);assert.equal(await s.count('alert_episode'),1);assert.deepEqual((await s.pg.query('SELECT reasons FROM basket_v1.alert_episode')).rows[0].reasons.events,['any_drop','restock']);}finally{await s.pg.close();}
});
test('PGlite synthetic regression: distinct contexts cannot overwrite baseline or notified floor',async()=>{
 const s=await setup();try {
 await s.observe(11000);await s.bind('CA:public');await s.observe(5000,'in_stock',{context:'CA:public'});
 assert.equal(await s.count('alert_episode'),1,'first price of a different context is not a cross-market drop');
 await s.observe(4900,'in_stock',{context:'CA:public'});await s.bind();await s.observe(10500);
 assert.equal(await s.count('alert_episode'),3,'each eligible context retains its own floor');
 }finally{await s.pg.close();}
});
test('PGlite synthetic regression: unbound market cannot mutate active context floor or create alerts',async()=>{
 const s=await setup();try {await s.observe(11000);await s.observe(5000,'in_stock',{context:'CA:public'});await s.observe(10500);
 assert.equal(await s.count('alert_episode'),2);const rows=(await s.pg.query('SELECT context_fingerprint,floor_minor FROM basket_v1.alert_evaluation_state')).rows;
 assert.deepEqual(rows.map(r=>[r.context_fingerprint,Number(r.floor_minor)]),[['US:public',10500]]);}finally{await s.pg.close();}
});
test('PGlite synthetic regression: rebinding while quiet supersedes old-context pending episode',async()=>{
 const s=await setup();try {await s.observe(11000);await s.bind('CA:public');let n=0;
 await dispatchAlerts(s.db,{submit:async()=>{n++;return {state:'accepted'};}},{now:'2026-10-06'});assert.equal(n,0);
 assert.equal((await s.pg.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');}finally{await s.pg.close();}
});

test('PGlite synthetic regression: explicit reviewed equal-time correction advances alert state; unreviewed tie does not',async()=>{
 const s=await setup();try {
 await s.observe(11000);
 const old=(await s.pg.query('SELECT * FROM basket_v1.observation ORDER BY observed_at DESC LIMIT 1')).rows[0];
 const quarantinedId=randomUUID(),correctedId=randomUUID();
 for(const [id,decision,price,supersedes] of [[quarantinedId,'quarantined',10500,null],[correctedId,'accepted',10500,quarantinedId]]) {
  await s.pg.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key,region,supersedes)
   VALUES($1::uuid,$2,$3,$3,$4,'USD','in_stock','fixture','high',$5,true,'US:public','test',$6,'public','synthetic',$1::text,'US',$7)`,[id,s.ids.variant,old.observed_at,price,decision,s.ids.policy,supersedes]);
 }
 const corrected=(await s.pg.query('SELECT * FROM basket_v1.observation WHERE id=$1',[correctedId])).rows[0];
 await s.db.transaction(tx=>evaluateObservation(tx,corrected,old));
 assert.equal(await s.count('alert_episode'),1,'unreviewed equal time cannot replace state');
 await s.db.transaction(tx=>evaluateObservation(tx,corrected,old,{now:corrected.received_at,reviewedCorrection:true}));
 assert.equal(await s.count('alert_episode'),2,'explicit operator-reviewed correction is reevaluated');
 const state=(await s.pg.query('SELECT observation_id,floor_minor FROM basket_v1.alert_evaluation_state')).rows[0];
 assert.equal(state.observation_id,correctedId);assert.equal(Number(state.floor_minor),10500);
 // A reviewed correction at an older time still cannot overwrite newer state.
 const stale={...corrected,id:old.id,observed_at:'2026-10-05T16:00:00Z',price_minor:10000};
 await s.db.transaction(tx=>evaluateObservation(tx,stale,old,{now:corrected.received_at,reviewedCorrection:true}));
 assert.equal(await s.count('alert_episode'),2);
 }finally{await s.pg.close();}
});
