import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from './support.mjs';
import { bindWatchContext,ingestObservation,contextFingerprint,planChecks } from '../../worker/source.mjs';
import { projection } from '../src/domain/watch.mjs';
import { validators } from '../src/contracts.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const iso=offset=>new Date(Date.now()+offset).toISOString();
test('trusted source context projects qualified observations through actual owner-scoped HTTP',async t=>{
  const env=await testEnvironment(fixture,null,{workers:true});t.after(()=>env.close());
  const owner=env.id('alice'),watch=env.id('watch-a'),variant=env.id('variant-a-S');
  await env.admin.query('DELETE FROM basket_v1.watch_source_context WHERE watch_id=$1',[watch]);
  async function bind(context,audience='public'){
    const key=contextFingerprint({region:'US',audience,owner_id:audience==='private'?owner:null,context_fingerprint:context});
    await env.workerAdapter.transaction(async tx=>{
      await tx.query('SET LOCAL ROLE basket_source_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[owner]);
      await bindWatchContext(tx,{watchId:watch,ownerId:owner,local_variant_id:variant,context_fingerprint:key,audience,region:'US',currency:'USD'});
    });return key;
  }
  const observe=(key,patch={})=>ingestObservation(env.workerAdapter,{receipt_key:randomUUID(),local_variant_id:variant,policy_id:env.id('source-a'),variant:'variant-a-S',variant_specific:true,region:'US',context_fingerprint:key,currency:'USD',price_minor:11000,stock:'in_stock',observed_at:iso(-60000),...patch});
  const get=()=>env.request('alice','GET','/watches/@watch-a');
  await t.test('unbound legacy data remains unknown and ordinary callers cannot read source storage',async()=>{
    const r=await get();assert.equal(r.status,200);assert.equal(r.body.last_price,null);assert.equal(r.body.freshness,'unknown');
    await assert.rejects(env.adapter.transaction(tx=>tx.query('SELECT * FROM basket_v1.observation')),{code:'42501'});
    await assert.rejects(env.adapter.transaction(tx=>tx.query('SELECT * FROM basket_v1.watch_source_context')),{code:'42501'});
    const denied=await env.adapter.transaction(tx=>tx.query('SELECT * FROM basket_v1.read_owned_watch_source($1)',[watch]));assert.deepEqual(denied.rows,[]);
    assert.equal((await env.request('bob','GET','/watches/@watch-a')).status,404);
  });
  await t.test('explicit public binding selects exact region/currency/context accepted evidence and schedule',async()=>{
    const key=await bind('projection-public');const accepted=await observe(key);
    assert.equal(accepted.decision,'accepted');
    const next=iso(3600000);await planChecks(env.workerAdapter,[{local_variant_id:variant,policy_id:env.id('source-a'),context_fingerprint:key,audience:'public',due_at:next,deadline_at:next}]);
    const r=await get();assert.equal(r.status,200);assert.ok(validators.Watch(r.body));assert.equal(r.body.retailer_id,env.id('retailer-a'));
    assert.deepEqual(r.body.last_price,{amount_minor:11000,currency:'USD'});assert.equal(r.body.freshness,'fresh');
    assert.equal(r.body.last_observed_at,new Date(accepted.observed_at).toISOString());assert.equal(r.body.next_check_at,next);
    const list=await env.request('alice','GET','/watches');assert.deepEqual(list.body.items.find(w=>w.id===watch),r.body);
    await env.admin.query('UPDATE basket_v1.source_runtime SET enabled=false WHERE retailer_id=$1',[env.id('retailer-a')]);
    assert.equal((await get()).body.next_check_at,null);
    assert.deepEqual((await get()).body.last_price,r.body.last_price);
    await env.admin.query('UPDATE basket_v1.source_runtime SET enabled=true WHERE retailer_id=$1',[env.id('retailer-a')]);
    await observe('other-context',{price_minor:7000,observed_at:iso(-20000)});
    for(const patch of [{region:'CA'},{currency:'EUR'},{variant_specific:false},{price_minor:null},{conflict:true}])assert.equal((await observe(key,{...patch,observed_at:iso(-10000)})).decision,'rejected');
    assert.equal((await observe(key,{price_minor:100,observed_at:iso(-10000)})).decision,'quarantined');
    assert.deepEqual((await get()).body.last_price,{amount_minor:11000,currency:'USD'});
    await env.admin.query('UPDATE basket_v1.source_health SET consecutive_failures=2 WHERE local_variant_id=$1',[variant]);
    assert.equal((await get()).body.freshness,'stale');
  });
  await t.test('private binding never selects another owner or public price and does not reuse public failures',async()=>{
    const key=await bind('projection-personal','private');
    const accepted=await observe(key,{audience:'private',owner_id:owner,price_minor:8500});assert.equal(accepted.decision,'accepted');
    await observe('projection-personal',{audience:'private',owner_id:env.id('bob'),price_minor:100,observed_at:iso(-10000)});
    const r=await get();assert.deepEqual(r.body.last_price,{amount_minor:8500,currency:'USD'});assert.equal(r.body.freshness,'fresh');assert.equal(r.body.next_check_at,null);
    const foreign=await env.adapter.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);return tx.query('SELECT * FROM basket_v1.read_owned_watch_source($1)',[watch]);});
    assert.deepEqual(foreign.rows,[]);assert.ok(!JSON.stringify(r.body).includes(key));
  });
  await t.test('future and legacy unknown region cannot replace qualified current context; zero remains zero',async()=>{
    const key=await bind('projection-zero');const accepted=await observe(key,{price_minor:0});assert.equal(accepted.decision,'accepted');
    assert.deepEqual((await get()).body.last_price,{amount_minor:0,currency:'USD'});
    await observe(key,{price_minor:0,observed_at:iso(60000)});
    assert.equal((await get()).body.last_observed_at,new Date(accepted.observed_at).toISOString());
    // Migration fixture models an old accepted row with no observed region;
    // current ingestion above always carries explicitly validated region.
    await env.admin.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key)
      SELECT $1,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,'legacy-no-region',extractor_version,policy_id,audience,evidence_ref,$2
      FROM basket_v1.observation WHERE id=$3`,[randomUUID(),'legacy-'+randomUUID(),env.id('seed-watch-a')]);
    await bind('legacy-no-region');const legacy=await get();assert.equal(legacy.body.last_price,null);assert.equal(legacy.body.last_observed_at,null);
    await env.request('alice','PATCH','/watches/@watch-a',{expected_version:1,lifecycle:'paused'},{'Idempotency-Key':'projection-pause'});
    assert.equal((await get()).body.next_check_at,null);
  });
});
test('Watch freshness preserves protected 24h/72h, failure and future boundaries',()=>{
  const now='2026-10-08T12:00:00Z';
  const base={id:'x',version:1,capture_id:'c',local_variant_id:'v',display_title:'Synthetic',selected_variant:{quantity:1},rule:{},lifecycle:'active',tracking:'confirmed',notes:null,source_price_minor:'0',source_currency:'USD',source_projection_at:now};
  for(const [hours,failures,expected] of [[0,0,'fresh'],[24,0,'fresh'],[24.01,0,'recent'],[72,1,'recent'],[72.01,0,'stale'],[1,2,'stale'],[-1,0,'unknown']]){
    const row={...base,source_observed_at:new Date(Date.parse(now)-hours*3600000).toISOString(),source_failures:failures};assert.equal(projection(row).freshness,expected);
  }
  assert.equal(projection({...base,source_observed_at:null}).freshness,'unknown');
});
