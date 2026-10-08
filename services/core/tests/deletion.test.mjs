import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from './support.mjs';
import { validators } from '../src/contracts.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('versioned deletion intent, containment and truthful blocked purge',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  const headers={'Idempotency-Key':'delete','If-Match':'"1"'};
  await t.test('foreign owner, missing version and stale version cannot create a tombstone or job',async()=>{
    assert.equal((await env.request('bob','DELETE','/watches/@watch-a',null,headers)).status,404);
    assert.equal((await env.request('alice','DELETE','/watches/@watch-a',null,{'Idempotency-Key':'no-version'})).status,400);
    assert.equal((await env.request('alice','DELETE','/watches/@watch-a',null,{...headers,'Idempotency-Key':'stale-delete','If-Match':'"2"'})).status,409);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.deletion_tombstone')).rows[0].n),0);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.job')).rows[0].n),0);
  });
  await t.test('watch delete immediately hides/stops the watch and cancels pending sends without inventing recall of accepted or unknown delivery',async()=>{
    const episode=randomUUID();
    await env.admin.query("INSERT INTO basket_v1.alert_episode(id,owner_id,watch_id,rule_version,type,event_key,evidence_ids,reasons,created_at) VALUES($1,$2,$3,1,'test','synthetic-delete-test','[]','[]',now())",[episode,env.id('alice'),env.id('watch-a')]);
    for(const state of ['pending','accepted','unknown'])await env.admin.query('INSERT INTO basket_v1.notification_outbox(id,owner_id,episode_id,channel,delivery_key,state,redacted_payload) VALUES($1,$2,$3,\'test\',$4,$5,\'{}\')',[randomUUID(),env.id('alice'),episode,'synthetic-'+state,state]);
    const result=await env.request('alice','DELETE','/watches/@watch-a',null,headers);
    assert.equal(result.status,202);assert.ok(validators.Operation(result.body));assert.equal(result.body.status,'blocked');
    assert.deepEqual(await env.request('alice','DELETE','/watches/@watch-a',null,headers),result);
    assert.equal((await env.request('alice','GET','/watches/@watch-a')).status,404);
    assert.equal((await env.request('alice','GET','/watches')).body.items.length,0);
    assert.equal((await env.request('alice','PATCH','/watches/@watch-a',{expected_version:2,lifecycle:'active'},{'Idempotency-Key':'reactivate'})).status,404);
    const row=(await env.admin.query('SELECT * FROM basket_v1.watch WHERE id=$1',[env.id('watch-a')])).rows[0];
    assert.equal(row.lifecycle,'deleted');assert.equal(row.tracking,'removed');assert.equal(row.notes,'original','request must not pretend purge happened');
    const states=(await env.admin.query('SELECT state FROM basket_v1.notification_outbox')).rows.map(x=>x.state).sort();assert.deepEqual(states,['accepted','superseded','unknown']);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.deletion_tombstone')).rows[0].n),1);
    const job=(await env.admin.query('SELECT * FROM basket_v1.job')).rows[0];assert.equal(job.state,'blocked');assert.equal(job.release_manifest_hash,'unqualified');
    const operation=await env.request('alice','GET','/operations/'+result.body.id);assert.deepEqual(operation.body,result.body);
    assert.equal((await env.request('bob','GET','/operations/'+result.body.id)).status,404);
    assert.equal((await env.request('alice','DELETE','/watches/@watch-a',null,{...headers,'Idempotency-Key':'other-key'})).status,404);
  });
  await t.test('Wallet delete hides/mutes metadata while retaining encrypted code until the purge worker is qualified',async()=>{
    const result=await env.request('alice','DELETE','/wallet/@wallet-code',null,headers);
    assert.equal(result.status,202);assert.equal(result.body.status,'blocked');
    assert.deepEqual(await env.request('alice','DELETE','/wallet/@wallet-code',null,headers),result);
    assert.equal((await env.request('alice','GET','/wallet')).body.items.length,1);
    assert.equal((await env.request('alice','PATCH','/wallet/@wallet-code',{expected_version:2,status:'active'},{'Idempotency-Key':'revive-wallet'})).status,404);
    const row=(await env.admin.query('SELECT * FROM basket_v1.wallet_item WHERE id=$1',[env.id('wallet-code')])).rows[0];assert.equal(row.status,'archived');assert.equal(row.muted,true);assert.ok(row.deletion_requested_at);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.wallet_secret')).rows[0].n),1);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.job')).rows[0].n),2);
  });
  await t.test('the same user key on a different watch has an independent operation namespace',async()=>{
    const rule={events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false};
    const created=await env.request('alice','POST','/watches',{capture_id:env.id('capture-watch-a'),local_variant_id:null,manual_title:'Second manual item',rule},{'Idempotency-Key':'create-second'});
    assert.equal(created.status,201);
    assert.equal((await env.request('alice','DELETE','/watches/'+created.body.id,null,headers)).status,202);
  });
  await t.test('function cannot spoof another owner; no direct job/tombstone/deletion grants exist',async()=>{
    await env.adapter.transaction(async db=>{
      await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);
      const r=await db.query('SELECT * FROM basket_v1.request_resource_deletion($1,\'wallet\',$2,1,$3,\'test\',\'test\',\'test\',$4,$5,$6)',[env.id('alice'),env.id('wallet-a'),randomUUID(),randomUUID(),randomUUID(),randomUUID()]);
      assert.equal(r.rows[0].result_code,'not_found');
    });
    for(const table of ['job','deletion_tombstone','wallet_secret'])await assert.rejects(env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.'+table)),/permission denied/);
    await assert.rejects(env.adapter.transaction(db=>db.query('DELETE FROM basket_v1.wallet_item')),/permission denied/);
  });
  await t.test('later SQL error rolls back containment, operation, job and tombstone together',async()=>{
    const before=Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.deletion_tombstone')).rows[0].n);
    await assert.rejects(env.adapter.transaction(async db=>{
      await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('alice')]);
      await db.query('SELECT * FROM basket_v1.request_resource_deletion($1,\'wallet\',$2,1,$3,\'rollback\',\'rollback\',\'synthetic\',$4,$5,$6)',[env.id('alice'),env.id('wallet-a'),randomUUID(),randomUUID(),randomUUID(),randomUUID()]);
      await db.query('SELECT 1/0');
    }),/division by zero/);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.deletion_tombstone')).rows[0].n),before);
    assert.equal((await env.request('alice','GET','/wallet')).body.items.length,1);
  });
});
