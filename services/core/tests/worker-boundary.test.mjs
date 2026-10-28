// Additive private integration tests; not a native-login or live-source claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
import { assertWorkerRole } from '../../worker/database.mjs';
import { ingestObservation,bindWatchContext,contextFingerprint } from '../../worker/source.mjs';
import { evaluateObservation } from '../../worker/alerts.mjs';
import { bootstrap } from '../src/database.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const setup=()=>testEnvironment(fixture,null,{workers:true,walletVault:true});
function input(env,receipt,extra={}){return {receipt_key:receipt,local_variant_id:env.id('variant-a-S'),policy_id:env.id('source-a'),variant:'variant-a-S',variant_specific:true,region:'US',currency:'USD',price_minor:11000,stock:'in_stock',observed_at:'2026-10-05T17:00:00Z',context_fingerprint:'synthetic-context',evidence_ref:'synthetic-controlled-input',...extra};}
async function count(env,table){return Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.'+table)).rows[0].n);}
test('worker parent role remains distinct from shopper and privileged bootstrap',async t=>{
  const env=await setup();t.after(()=>env.close());
  await t.test('worker guard accepts only intended parent membership and restricted capabilities',async()=>{
    const caps=await env.workerAdapter.transaction(async tx=>{
      await assertWorkerRole(tx);
      return (await tx.query(`SELECT current_user AS role,pg_has_role(current_user,'basket_api','MEMBER') AS shopper,
        has_schema_privilege(current_user,'basket_v1','CREATE') AS schema_create,
        has_table_privilege(current_user,'basket_v1.wallet_secret','SELECT') AS secret_read,
        has_table_privilege(current_user,'basket_v1.app_session','SELECT') AS session_read,
        pg_has_role(current_user,'basket_source_worker','MEMBER') AS source,
        pg_has_role(current_user,'basket_alert_worker','MEMBER') AS alert,
        pg_has_role(current_user,'basket_wallet_worker','MEMBER') AS wallet`)).rows[0];
    });
    assert.deepEqual(caps,{role:'basket_worker',shopper:false,schema_create:false,secret_read:false,session_read:false,source:true,alert:true,wallet:true});
    await assert.rejects(env.admin.query('SELECT 1').then(()=>assertWorkerRole(env.admin)),/Unsafe worker database role/);
  });
  await t.test('worker SQL cannot read vault/session, mutate account authority or create schema objects',async()=>{
    for(const sql of ['SELECT * FROM basket_v1.wallet_secret','SELECT * FROM basket_v1.app_session',
      'SELECT basket_v1.read_owned_wallet_secret(NULL,NULL,1)',
      "SELECT basket_v1.authenticate_session('synthetic-no-session','shopping-home-core')",
      "UPDATE basket_v1.account SET state='deleted'",'CREATE TABLE basket_v1.forbidden_worker_table(id integer)']){
      await assert.rejects(env.workerAdapter.transaction(tx=>tx.query(sql)),{code:'42501'});
    }
    const states=(await env.admin.query('SELECT state FROM basket_v1.account')).rows;
    assert.ok(states.every(r=>r.state==='active'));
  });
  await t.test('shopper SQL denies worker state, source ingestion and worker role membership',async()=>{
    for(const sql of ['SELECT * FROM basket_v1.source_runtime','SELECT * FROM basket_v1.worker_operating_state','SELECT * FROM basket_v1.alert_evaluation_state',"UPDATE basket_v1.notification_outbox SET state='delivered'",'SELECT * FROM basket_v1.check_window']){
      await assert.rejects(env.adapter.transaction(tx=>tx.query(sql)),{code:'42501'});
    }
    const roles=await env.adapter.transaction(async tx=>(await tx.query("SELECT pg_has_role(current_user,'basket_worker','MEMBER') AS parent,pg_has_role(current_user,'basket_source_worker','MEMBER') AS source,pg_has_role(current_user,'basket_alert_worker','MEMBER') AS alert,pg_has_role(current_user,'basket_wallet_worker','MEMBER') AS wallet")).rows[0]);
    assert.deepEqual(roles,{parent:false,source:false,alert:false,wallet:false});
    // PGlite transactions originate from the bootstrap session_user. SET ROLE
    // denial cannot establish genuine login isolation here; membership/grants can.
  });
});
test('restricted combined source and alert transaction rolls back every effect before identical-receipt retry',async t=>{
  const env=await setup();t.after(()=>env.close());
  const baseline={observations:await count(env,'observation'),episodes:await count(env,'alert_episode'),outbox:await count(env,'notification_outbox')};
  const before=(await env.admin.query('SELECT alert_floor_minor FROM basket_v1.watch WHERE id=$1',[env.id('watch-a')])).rows[0];
  const observation=input(env,'combined-atomic-retry');
  await assert.rejects(ingestObservation(env.workerAdapter,observation,{onAccepted:async(tx,row,prior)=>{
    const effects=await evaluateObservation(tx,row,prior);assert.equal(effects.length,1);
    throw new Error('synthetic crash after episode and outbox');
  }}),/synthetic crash/);
  assert.equal(await count(env,'observation'),baseline.observations);
  assert.equal(await count(env,'alert_episode'),baseline.episodes);
  assert.equal(await count(env,'notification_outbox'),baseline.outbox);
  assert.deepEqual((await env.admin.query('SELECT alert_floor_minor FROM basket_v1.watch WHERE id=$1',[env.id('watch-a')])).rows[0],before);
  const result=await ingestObservation(env.workerAdapter,observation,{onAccepted:evaluateObservation});
  assert.equal(result.decision,'accepted');assert.equal(result.replayed,undefined);
  assert.equal(await count(env,'observation'),baseline.observations+1);
  assert.equal(await count(env,'alert_episode'),baseline.episodes+1);
  assert.equal(await count(env,'notification_outbox'),baseline.outbox+1);
  const retry=await ingestObservation(env.workerAdapter,observation,{onAccepted:()=>{throw new Error('Replay must not reevaluate');}});
  assert.equal(retry.replayed,true);assert.equal(retry.id,result.id);
  assert.equal(await count(env,'alert_episode'),baseline.episodes+1);
  assert.equal(await count(env,'notification_outbox'),baseline.outbox+1);
});
test('private observation stays owner scoped across source reads, alert reads and alert fanout',async t=>{
  const env=await setup();t.after(()=>env.close());
  // Test-only fixture seeds Bob's owned capture/watch for the same product variant.
  await env.admin.query('UPDATE basket_v1.capture SET local_variant_id=$1 WHERE id=$2',[env.id('variant-a-S'),env.id('capture-watch-b')]);
  await env.admin.query('UPDATE basket_v1.watch SET local_variant_id=$1,rule=$2 WHERE id=$3',[env.id('variant-a-S'),{events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false},env.id('watch-b')]);
  // Explicitly select each owned context; private baseline is separately ingested.
  const privateContext=contextFingerprint({context_fingerprint:'synthetic-context',region:'US',audience:'private',owner_id:env.id('alice')});
  for(const [actor,watchAlias,audience,context] of [['alice','watch-a','private',privateContext],['bob','watch-b','public','synthetic-context']]) {
    await env.workerAdapter.transaction(async tx=>{
      await tx.query('SET LOCAL ROLE basket_source_worker');
      await tx.query("SELECT set_config('app.user_id',$1,true)",[env.id(actor)]);
      await bindWatchContext(tx,{watchId:env.id(watchAlias),ownerId:env.id(actor),local_variant_id:env.id('variant-a-S'),
       context_fingerprint:context,audience,region:'US',currency:'USD'});
    });
  }
  await ingestObservation(env.workerAdapter,input(env,'private-alice-baseline',{audience:'private',owner_id:env.id('alice'),
    price_minor:12000,observed_at:'2026-10-05T16:00:00Z'}),{onAccepted:evaluateObservation});
  const healthBefore=(await env.admin.query('SELECT * FROM basket_v1.source_health WHERE local_variant_id=$1',[env.id('variant-a-S')])).rows[0];
  const result=await ingestObservation(env.workerAdapter,input(env,'private-alice',{audience:'private',owner_id:env.id('alice')}),{onAccepted:evaluateObservation});
  assert.equal(result.decision,'accepted');assert.equal(result.owner_id,env.id('alice'));
  for(const role of ['basket_source_worker','basket_alert_worker']){
    for(const actor of ['alice','bob',null]){
      const rows=await env.workerAdapter.transaction(async tx=>{
        await tx.query('SET LOCAL ROLE '+role);
        await tx.query("SELECT set_config('app.user_id',$1,true)",[actor?env.id(actor):'']);
        return (await tx.query('SELECT id FROM basket_v1.observation WHERE id=$1',[result.id])).rows;
      });
      assert.equal(rows.length,actor==='alice'?1:0,role+' '+actor);
    }
  }
  assert.deepEqual((await env.admin.query('SELECT * FROM basket_v1.source_health WHERE local_variant_id=$1',[env.id('variant-a-S')])).rows[0],healthBefore);
  const episodes=(await env.admin.query('SELECT owner_id,watch_id FROM basket_v1.alert_episode')).rows;
  assert.deepEqual(episodes,[{owner_id:env.id('alice'),watch_id:env.id('watch-a')}]);
  const bob=await env.request('bob','GET','/watches');assert.equal(bob.status,200);
  assert.ok(!JSON.stringify(bob.body).includes(result.id));
});
test('fresh schema bootstrap reuses only a safely restricted existing cluster API role',async t=>{
  const env=await setup();t.after(()=>env.close());
  const originalReceipt=(await env.admin.query('SELECT reference_sha256,access_sha256 FROM basket_v1.core_migration_receipt')).rows[0];
  await t.test('retaining the safe role across schema recreation installs the current migration',async()=>{
    await env.admin.query('DROP SCHEMA basket_v1 CASCADE');
    assert.equal((await env.admin.query("SELECT count(*) AS n FROM pg_roles WHERE rolname='basket_api'")).rows[0].n,1);
    await bootstrap(env.admin);
    assert.equal((await env.admin.query('SELECT version FROM basket_v1.core_migration_receipt')).rows[0].version,'core-access-0.8');
    assert.deepEqual((await env.admin.query('SELECT reference_sha256,access_sha256 FROM basket_v1.core_migration_receipt')).rows[0],originalReceipt);
    assert.equal((await env.adapter.transaction(tx=>tx.query('SELECT count(*) AS n FROM basket_v1.watch'))).rows[0].n,0);
    await assert.rejects(env.adapter.transaction(tx=>tx.query('SELECT * FROM basket_v1.wallet_secret')),{code:'42501'});
  });
  await t.test('unsafe existing LOGIN, BYPASSRLS or REPLICATION is rejected before creating any schema',async()=>{
    await env.admin.query('DROP SCHEMA basket_v1 CASCADE');
    for(const [enable,disable] of [['LOGIN','NOLOGIN'],['BYPASSRLS','NOBYPASSRLS'],['REPLICATION','NOREPLICATION']]){
      await env.admin.query('ALTER ROLE basket_api '+enable);
      await assert.rejects(bootstrap(env.admin),/Existing API role has unsafe/);
      assert.equal((await env.admin.query("SELECT to_regnamespace('basket_v1') AS namespace")).rows[0].namespace,null);
      await env.admin.query('ALTER ROLE basket_api '+disable);
    }
  });
  await t.test('NOINHERIT membership in a worker role is rejected rather than silently accepted',async()=>{
    await env.admin.query('GRANT basket_worker TO basket_api');
    assert.equal((await env.admin.query("SELECT pg_has_role('basket_api','basket_worker','MEMBER') AS member")).rows[0].member,true);
    await assert.rejects(bootstrap(env.admin),/Existing API role has unsafe/);
    assert.equal((await env.admin.query("SELECT to_regnamespace('basket_v1') AS namespace")).rows[0].namespace,null);
    await env.admin.query('REVOKE basket_worker FROM basket_api');
    await bootstrap(env.admin);
  });
});
