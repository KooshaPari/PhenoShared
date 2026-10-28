import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes,randomUUID,createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { testEnvironment } from './support.mjs';
import { accountSubjectRef,processAccountDeletion,applyAccountTombstones,requestAccountDeletion } from '../../worker/privacy.mjs';
import { bootstrapPrivacyLedger,createPostgresPrivacyLedger } from '../../worker/privacy-ledger.mjs';
import { ingestObservation } from '../../worker/source.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
async function setup(t){
 const env=await testEnvironment(fixture,null,{workers:true,walletVault:true});t.after(()=>env.close());
 const store=new PGlite();await store.waitReady;t.after(()=>store.close());
 const ledgerAdmin={query:async(sql,args)=>args?.length?store.query(sql,args):(await store.exec(sql)).at(-1)};
 await bootstrapPrivacyLedger(ledgerAdmin);
 const ledgerDB={transaction:fn=>store.transaction(fn)},key=randomBytes(32),ledger=createPostgresPrivacyLedger(ledgerDB,{integrityKey:key});
 return {env,store,ledgerDB,ledger,key,privacyDB:{transaction:fn=>env.pg.transaction(fn)}};
}
async function requestDelete(env,key='delete-account',version='1'){
 return env.request('alice','DELETE','/me',null,{'Idempotency-Key':key,'If-Match':'"'+version+'"'});
}
test('actual account deletion intent revokes authority before separate-ledger-gated purge',async t=>{
 const {env,ledger,privacyDB}=await setup(t);
 const alice=env.id('alice'),bob=env.id('bob');
 await t.test('missing/stale versions and spoofed SQL owner cause no deletion',async()=>{
  assert.equal((await env.request('alice','DELETE','/me',null,{'Idempotency-Key':'missing'})).status,400);
  assert.equal((await requestDelete(env,'stale','2')).status,409);
  const spoof=await env.adapter.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[bob]);return requestAccountDeletion(tx,{ownerId:alice,expectedVersion:1,idempotencyKey:'spoof',requestHash:'a'.repeat(64)});});
  assert.equal(spoof.result_code,'not_found');
  assert.equal((await env.admin.query('SELECT state FROM basket_v1.account WHERE id=$1',[alice])).rows[0].state,'active');
 });
 const privateObs=await ingestObservation(env.workerAdapter,{id:'privacy-fixture-observation',local_variant_id:env.id('variant-a-S'),policy_id:env.id('source-a'),variant_specific:true,region:'US',currency:'USD',price_minor:11000,stock:'in_stock',observed_at:new Date().toISOString(),audience:'private',owner_id:alice});
 assert.equal(privateObs.decision,'accepted');
 const episode=randomUUID(),outbox=randomUUID();
 const deliveryKey=alice+':watch:'+env.id('watch-a')+':'+privateObs.id+':'+privateObs.context_fingerprint;
 const providerMessage='synthetic-provider:'+alice;
 await env.admin.query("INSERT INTO basket_v1.alert_episode(id,owner_id,watch_id,rule_version,type,event_key,evidence_ids,reasons,created_at) VALUES($1::uuid,$2,$3,1,'synthetic',$1::text,'[]','{}',statement_timestamp())",[episode,alice,env.id('watch-a')]);
 await env.admin.query("INSERT INTO basket_v1.notification_outbox(id,owner_id,episode_id,channel,delivery_key,state,attempts,redacted_payload,provider_message_id) VALUES($1,$2,$3,'email',$4,'unknown',1,$5,$6)",[outbox,alice,episode,deliveryKey,{code:'TEST-ONLY-NOT-REDEEMABLE',price_minor:11000},providerMessage]);
 const deleted=await requestDelete(env);assert.equal(deleted.status,202);assert.equal(deleted.body.status,'accepted');
 assert.equal((await env.request('alice','GET','/watches')).status,401);
 assert.equal((await env.request('bob','GET','/watches')).status,200);
 await t.test('unavailable external ledger blocks permanent purge and retains pending intent',async()=>{
  await assert.rejects(processAccountDeletion(privacyDB,{operationId:deleted.body.id,ledger:{append:async()=>{throw Error('ledger unavailable');},find:async()=>null}}),/ledger unavailable/);
  assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.wallet_secret WHERE owner_id=$1',[alice])).rows[0].n),1);
  assert.equal((await env.admin.query('SELECT state FROM basket_v1.account_deletion_intent WHERE owner_id=$1',[alice])).rows[0].state,'pending');
 });
 await t.test('verified separate SQL ledger permits actual atomic purge and preserves other account',async()=>{
  const result=await processAccountDeletion(privacyDB,{operationId:deleted.body.id,ledger});assert.equal(result.state,'purged');
  for(const table of ['capture','watch','wallet_item','wallet_secret','wallet_revision','wallet_reminder','observation','app_session','command_receipt','user_preferences','retailer_follow','notification_outbox','alert_episode']){
   assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.'+table+' WHERE owner_id=$1',[alice])).rows[0].n),0,table);
  }
  const account=(await env.admin.query('SELECT state,email_ciphertext FROM basket_v1.account WHERE id=$1',[alice])).rows[0];assert.equal(account.state,'deleted');assert.equal(Buffer.from(account.email_ciphertext).length,0);
  assert.equal((await env.request('bob','GET','/watches')).body.items.length,1);
  const retained=(await env.admin.query('SELECT * FROM basket_v1.privacy_delivery_receipt WHERE id=$1',[outbox])).rows[0];assert.equal(retained.state,'unknown');assert.ok(!JSON.stringify(retained).includes('TEST-ONLY-NOT-REDEEMABLE'));
  for(const privateValue of [alice,env.id('watch-a'),privateObs.id,privateObs.context_fingerprint,providerMessage])assert.ok(!JSON.stringify(retained).includes(privateValue));
  assert.equal(retained.delivery_key,createHash('sha256').update(deliveryKey).digest('hex'));
  assert.equal(retained.provider_message_id,createHash('sha256').update(providerMessage).digest('hex'));
  assert.equal((await env.admin.query('SELECT state FROM basket_v1.operation WHERE id=$1',[deleted.body.id])).rows[0].state,'succeeded');
  assert.equal((await ledger.list()).length,1);assert.equal((await ledger.list())[0].subject_ref,accountSubjectRef(alice));
  assert.deepEqual(await processAccountDeletion(privacyDB,{operationId:deleted.body.id,ledger}),result);
 });
 await t.test('ordinary and purpose workers lack direct privacy/vault/session and destructive purge grants',async()=>{
  await assert.rejects(env.adapter.transaction(tx=>tx.query('SELECT * FROM basket_v1.account_deletion_intent')),{code:'42501'});
  await assert.rejects(env.adapter.transaction(tx=>tx.query('SELECT basket_v1.privacy_purge_subject($1,$2)',[bob,accountSubjectRef(bob)])),{code:'42501'});
  await assert.rejects(env.pg.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_privacy_worker');return tx.query('SELECT * FROM basket_v1.wallet_secret');}),{code:'42501'});
  await assert.rejects(env.pg.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_privacy_worker');return tx.query('SELECT * FROM basket_v1.app_session');}),{code:'42501'});
 });
});
test('independent ledger is append-only, integrity checked and unavailable restore is blocked',async t=>{
 const {env,ledger,ledgerDB,key,privacyDB}=await setup(t);
 const record={version:1,subject_ref:accountSubjectRef(env.id('alice')),scope:'account',effective_at:new Date().toISOString(),operation_id:randomUUID()};
 const stored=await ledger.append(record);assert.deepEqual(await ledger.find(record.subject_ref),stored);
 await assert.rejects(ledger.append({...record,operation_id:randomUUID()}),/identity conflict/);
 for(const sql of ["DELETE FROM basket_privacy.account_exclusion","UPDATE basket_privacy.account_exclusion SET auth_tag='bad'",'TRUNCATE basket_privacy.account_exclusion'])await assert.rejects(ledgerDB.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_privacy_ledger');return tx.query(sql);}),{code:'42501'});
 const wrong=createPostgresPrivacyLedger(ledgerDB,{integrityKey:randomBytes(32)});await assert.rejects(wrong.list(),/integrity failure/);
 assert.throws(()=>createPostgresPrivacyLedger(ledgerDB,{integrityKey:Buffer.alloc(31)}),/integrity key/);
 await assert.rejects(applyAccountTombstones(privacyDB,{ledger:{list:async()=>{throw Error('ledger unavailable');}}}),/ledger unavailable/);
 await assert.rejects(applyAccountTombstones(privacyDB,{ledger:{list:async()=>[{...record,auth_tag:'invalid'}]}}),/Invalid restore privacy fence/);
 assert.equal((await env.request('alice','GET','/watches')).status,200);
 const applied=await applyAccountTombstones(privacyDB,{ledger:createPostgresPrivacyLedger(ledgerDB,{integrityKey:key})});
 assert.deepEqual(applied,{state:'reconciled',excluded_accounts:1,fence_count:1});
 assert.equal((await env.request('alice','GET','/watches')).status,401);assert.equal((await env.request('bob','GET','/watches')).status,200);
 assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.wallet_secret WHERE owner_id=$1',[env.id('alice')])).rows[0].n),0);
});

test('privacy purpose roles reject inherited authority and unsafe cluster reuse',async t=>{
 const {env,store,ledger,privacyDB}=await setup(t);
 await env.admin.query('ALTER ROLE basket_privacy_worker INHERIT');
 await assert.rejects(applyAccountTombstones(privacyDB,{ledger:{list:async()=>[]}}),/Unsafe privacy worker role/);
 await env.admin.query('ALTER ROLE basket_privacy_worker NOINHERIT');
 await env.admin.query('GRANT basket_api TO basket_privacy_worker');
 await assert.rejects(applyAccountTombstones(privacyDB,{ledger:{list:async()=>[]}}),/Unsafe privacy worker role/);
 await env.admin.query('REVOKE basket_api FROM basket_privacy_worker');
 await store.exec('ALTER ROLE basket_privacy_ledger INHERIT');
 await assert.rejects(ledger.list(),/Unsafe privacy ledger role/);
 await store.exec('ALTER ROLE basket_privacy_ledger NOINHERIT');
 assert.deepEqual(await ledger.list(),[]);
 const unsafe=new PGlite();await unsafe.waitReady;t.after(()=>unsafe.close());
 await unsafe.exec('CREATE ROLE basket_privacy_ledger NOLOGIN BYPASSRLS');
 await assert.rejects(bootstrapPrivacyLedger({query:async sql=>(await unsafe.exec(sql)).at(-1)}),/Unsafe existing privacy ledger role/);
 assert.equal((await unsafe.query("SELECT count(*)::integer AS n FROM pg_namespace WHERE nspname='basket_privacy'")).rows[0].n,0);
});
