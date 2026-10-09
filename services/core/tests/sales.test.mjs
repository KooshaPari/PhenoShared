import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {testEnvironment} from './support.mjs';
import {ingestSale,runSaleDigest,revalidateSaleDigest} from '../../worker/sales.mjs';
import {salesRepository} from '../src/adapters/sales-repository.mjs';
import {dispatchAlerts} from '../../worker/alerts.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
async function setup(t){const e=await testEnvironment(fixture,null,{workers:true,walletVault:true});t.after(()=>e.close());
 const exists=(await e.admin.query("SELECT 1 FROM information_schema.columns WHERE table_schema='basket_v1' AND table_name='retailer_offer' AND column_name='verified'")).rows.length;
 if(!exists)await e.admin.query(await readFile(new URL('../../../db/migrations/014_sales_follow.sql',import.meta.url),'utf8'));
 await e.admin.query("INSERT INTO basket_v1.retailer_follow(owner_id,retailer_id,following,sale_delivery,membership_declared,version) VALUES($1,$2,true,'digest',false,1) ON CONFLICT(owner_id,retailer_id) DO UPDATE SET following=true,sale_delivery='digest'",[e.id('alice'),e.id('retailer-a')]);return e;}
function sale(e,extra={}){return {retailer_id:e.id('retailer-a'),policy_id:e.id('source-a'),logical_event_key:'synthetic-sale',title:'Synthetic sale',original_terms:'Terms unknown',start_at:null,end_at:'2026-10-06T00:00:00Z',verified:true,major:true,applicability:'unknown',region:'US',context_fingerprint:'synthetic-context',destination_ref:'synthetic-destination',source_id:'synthetic-source',source_offer_id:'synthetic-offer',source_revision:'1',method:'test_fixture',...extra};}
const now='2026-10-05T16:00:00Z';
const digest=(e,extra={})=>runSaleDigest(e.workerAdapter,{ownerId:e.id('alice'),now,region:'US',contextFingerprint:'synthetic-context',...extra});
const count=async(e,table)=>Number((await e.admin.query('SELECT count(*) n FROM basket_v1.'+table)).rows[0].n);

test('sales synthetic SQL: followed qualified major event queues once across repeated digest',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});
 await ingestSale(e.workerAdapter,sale(e,{retailer_id:e.id('retailer-b'),policy_id:e.id('source-b'),source_offer_id:'other',logical_event_key:'other'}),{now});
 assert.equal((await digest(e)).queued,1);assert.equal((await digest(e)).queued,0);
 assert.equal(await count(e,'alert_episode'),1);assert.equal(await count(e,'notification_outbox'),1);
});
test('sales synthetic SQL: headline/applicability never mutates watched item or savings',async t=>{
 const e=await setup(t),before=(await e.admin.query('SELECT id,price_minor FROM basket_v1.observation ORDER BY id')).rows;
 await ingestSale(e.workerAdapter,sale(e,{original_terms:'Up to 50% off',title:'Up to 50% off',applicability:'unknown'}),{now});
 assert.deepEqual((await e.admin.query('SELECT id,price_minor FROM basket_v1.observation ORDER BY id')).rows,before);assert.equal(await count(e,'savings_entry'),0);
});
test('sales synthetic SQL: receipt retry deduplicates and conflicting retry rolls back',async t=>{
 const e=await setup(t),first=await ingestSale(e.workerAdapter,sale(e),{now});
 assert.equal((await ingestSale(e.workerAdapter,sale(e),{now})).id,first.id);
 await assert.rejects(ingestSale(e.workerAdapter,sale(e,{original_terms:'Changed terms'}),{now}),/receipt conflict/);
 assert.equal(await count(e,'offer_source_assertion'),1);assert.equal(await count(e,'retailer_offer'),1);
});
test('sales synthetic SQL: unverified expired upcoming and minor events are excluded',async t=>{
 const e=await setup(t);for(const [key,extra]of Object.entries({unknown:{verified:false},expired:{end_at:now},future:{start_at:'2026-10-05T20:00:00Z'},minor:{major:false}}))await ingestSale(e.workerAdapter,sale(e,{logical_event_key:key,source_offer_id:key,...extra}),{now});
 assert.equal((await digest(e)).queued,0);assert.equal(await count(e,'alert_episode'),0);
});
test('sales synthetic SQL: expiry of source permission blocks ingestion and digest',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});await e.admin.query('UPDATE basket_v1.source_policy SET expires_at=$1 WHERE id=$2',[now,e.id('source-a')]);
 assert.equal((await digest(e)).queued,0);await assert.rejects(ingestSale(e.workerAdapter,sale(e,{source_revision:'2'}),{now}),/policy unavailable/);
});
test('sales synthetic SQL: unfollow muted or wrong region/context and other owner do not queue',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});
 assert.equal((await digest(e,{ownerId:e.id('bob')})).queued,0);assert.equal((await digest(e,{region:'CA'})).queued,0);assert.equal((await digest(e,{contextFingerprint:'other-context'})).queued,0);
 await e.admin.query("UPDATE basket_v1.retailer_follow SET sale_delivery='muted'");assert.equal((await digest(e)).queued,0);
 await e.admin.query("UPDATE basket_v1.retailer_follow SET sale_delivery='digest',following=false");assert.equal((await digest(e)).queued,0);
});
test('sales synthetic SQL: private source assertions and offer DTOs are owner scoped',async t=>{
 const e=await setup(t),row=await ingestSale(e.workerAdapter,sale(e,{audience:'private',owner_id:e.id('alice')}),{now});
 for(const actor of ['alice','bob']){
  const visible=await e.adapter.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[e.id(actor)]);return salesRepository(tx).offers(e.id(actor),e.id('retailer-a'),null,10);});
  assert.equal(visible.length,actor==='alice'?1:0);assert.ok(visible.every(v=>!Object.hasOwn(v,'payload')));
  const assertion=await e.workerAdapter.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_sales_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[e.id(actor)]);return (await tx.query('SELECT id FROM basket_v1.offer_source_assertion WHERE retailer_offer_id=$1',[row.id])).rows;});
  assert.equal(assertion.length,actor==='alice'?1:0);
 }
});
test('sales synthetic SQL: actual failed outbox insert rolls back receipt generation atomically',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});
 const failed={transaction:fn=>e.workerAdapter.transaction(tx=>fn({query:async(sql,params)=>{if(sql.includes('INSERT INTO basket_v1.notification_outbox'))throw Error('synthetic SQL boundary failure');return tx.query(sql,params);}}))};
 await assert.rejects(runSaleDigest(failed,{ownerId:e.id('alice'),now,region:'US',contextFingerprint:'synthetic-context'}),/boundary failure/);
 assert.equal(await count(e,'alert_episode'),0);assert.equal(await count(e,'notification_outbox'),0);assert.equal((await digest(e)).queued,1);
});

test('sales synthetic SQL: quiet-hour queue is revalidated after unfollow or expiry',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});await digest(e);
 await e.admin.query('UPDATE basket_v1.retailer_follow SET following=false');let submissions=0;
 const provider={submit:async()=>{submissions++;return {state:'accepted'};}};
 await dispatchAlerts(e.workerAdapter,provider,{now,revalidate:(tx,row)=>revalidateSaleDigest(tx,row,now)});
 assert.equal(submissions,0);assert.equal((await e.admin.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');
});
test('sales API: follow mutation remains review blocked with no persisted effect',async t=>{
 const e=await setup(t),before=(await e.admin.query('SELECT * FROM basket_v1.retailer_follow ORDER BY owner_id,retailer_id')).rows;
 const result=await e.request('alice','PUT','/retailers/@retailer-a/follow',{following:false,sale_delivery:'muted',expected_version:1},{'Idempotency-Key':'synthetic-blocked-follow'});
 assert.equal(result.status,503);assert.equal(result.body.code,'release_disabled');
 assert.deepEqual((await e.admin.query('SELECT * FROM basket_v1.retailer_follow ORDER BY owner_id,retailer_id')).rows,before);
 assert.equal((await e.request('anonymous','PUT','/retailers/@retailer-a/follow',{following:false,sale_delivery:'muted',expected_version:1},{'Idempotency-Key':'synthetic-anonymous-follow'})).status,401);
});
test('sales synthetic SQL: internal follow persistence honors owner scope and optimistic version',async t=>{
 const e=await setup(t);
 const follow=(actor,body)=>e.adapter.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[e.id(actor)]);return salesRepository(tx).follow({owner:e.id(actor),retailer:e.id('retailer-a'),body});});
 assert.equal((await follow('alice',{following:false,sale_delivery:'muted',expected_version:1})).following,false);
 assert.equal(await follow('alice',{following:true,sale_delivery:'digest',expected_version:1}),null);
 assert.equal((await follow('bob',{following:true,sale_delivery:'digest',expected_version:0})).following,true);
 const rows=(await e.admin.query('SELECT owner_id,following,version FROM basket_v1.retailer_follow WHERE retailer_id=$1',[e.id('retailer-a')])).rows;
 assert.equal(rows.find(r=>r.owner_id===e.id('alice')).following,false);assert.equal(Number(rows.find(r=>r.owner_id===e.id('alice')).version),2);
});
test('sales API: offer DTO exposes original unknown terms without private assertion data',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e,{title:'Up to 50% off',original_terms:'Up to 50% off',applicability:'unknown'}),{now:new Date().toISOString()});
 const response=await e.request('alice','GET','/retailers/@retailer-a/offers');assert.equal(response.status,200);
 assert.equal(response.body.items.length,1);assert.equal(response.body.items[0].terms,'Up to 50% off');
 assert.ok(!Object.hasOwn(response.body.items[0],'payload'));assert.ok(!Object.hasOwn(response.body.items[0],'price_minor'));
 assert.equal((await e.request('anonymous','GET','/retailers/@retailer-a/offers')).status,401);
 assert.equal((await e.request('alice','GET','/retailers/@retailer-a/offers?limit=0')).status,400);
});

test('sales synthetic SQL: unrelated policy use cannot authorize sale ingestion or delayed digest',async t=>{
 const e=await setup(t);await ingestSale(e.workerAdapter,sale(e),{now});
 await e.admin.query("UPDATE basket_v1.source_policy SET permitted_uses='[\"price_observation_only\"]' WHERE id=$1",[e.id('source-a')]);
 assert.equal((await digest(e)).queued,0);await assert.rejects(ingestSale(e.workerAdapter,sale(e,{source_revision:'2'}),{now}),/policy unavailable/);
});

test('sales synthetic SQL: current terms require their own current assertion permission',async t=>{
 const e=await setup(t);
 await e.admin.query('UPDATE basket_v1.source_policy SET retailer_id=$1,version=2 WHERE id=$2',[e.id('retailer-a'),e.id('source-b')]);
 await ingestSale(e.workerAdapter,sale(e,{source_id:'old-source'}),{now});
 const current=await ingestSale(e.workerAdapter,sale(e,{policy_id:e.id('source-b'),source_id:'current-source',source_revision:'2',original_terms:'Current terms'}),{now});
 await e.admin.query('UPDATE basket_v1.source_policy SET expires_at=$1 WHERE id=$2',[now,e.id('source-b')]);
 assert.equal((await digest(e)).queued,0,'historical allowed assertion cannot authorize current withdrawn terms');
 const response=await e.request('alice','GET','/retailers/'+e.id('retailer-a')+'/offers');
 assert.equal(response.status,200);
 assert.equal(response.body.items.find(x=>x.id===current.id).source_ref,'current-source');
 assert.equal(response.body.items.find(x=>x.id===current.id).state,'uncertain');
});

test('sales synthetic SQL: delayed digest cannot use older permission after current source withdrawal',async t=>{
 const e=await setup(t);
 await e.admin.query('UPDATE basket_v1.source_policy SET retailer_id=$1,version=2 WHERE id=$2',[e.id('retailer-a'),e.id('source-b')]);
 await ingestSale(e.workerAdapter,sale(e),{now});assert.equal((await digest(e)).queued,1);
 await ingestSale(e.workerAdapter,sale(e,{policy_id:e.id('source-b'),source_id:'current-source',source_revision:'2',original_terms:'Changed current terms'}),{now});
 await e.admin.query('UPDATE basket_v1.source_policy SET expires_at=$1 WHERE id=$2',[now,e.id('source-b')]);
 let submissions=0;
 await dispatchAlerts(e.workerAdapter,{submit:async()=>{submissions++;return {state:'accepted'};}},{now,revalidate:(tx,row)=>revalidateSaleDigest(tx,row,now)});
 assert.equal(submissions,0);
 assert.equal((await e.admin.query('SELECT state FROM basket_v1.notification_outbox')).rows[0].state,'superseded');
});

test('sales synthetic SQL: region-conflicting revision cannot rewrite another market offer',async t=>{
 const e=await setup(t);const original=await ingestSale(e.workerAdapter,sale(e),{now});
 await assert.rejects(ingestSale(e.workerAdapter,sale(e,{region:'CA',source_revision:'2',original_terms:'Canada only terms'}),{now}),/Sale context region conflict/);
 const stored=(await e.admin.query('SELECT region,original_terms,version FROM basket_v1.retailer_offer WHERE id=$1',[original.id])).rows[0];
 assert.equal(stored.region,'US');assert.equal(stored.original_terms,'Terms unknown');assert.equal(Number(stored.version),1);
 assert.equal(await count(e,'offer_source_assertion'),1);
 assert.equal((await digest(e)).queued,1);
 assert.equal((await digest(e,{region:'CA'})).queued,0);
});
