import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
import { tokenHash } from '../src/service.mjs';
import { assertRuntimeRole } from '../src/database.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('P05 adversarial HTTP and database boundaries',async t=>{
  const env=await testEnvironment(fixture);
  t.after(()=>env.close());
  await t.test('service refuses a privileged database connection',async()=>{
    await assert.rejects(assertRuntimeRole(env.pg),/Unsafe runtime database role/);
  });
  await t.test('runtime role cannot read sessions or operator tables; absent tenant sees no watches',async()=>{
    await assert.rejects(env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.app_session')),/permission denied/);
    await assert.rejects(env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.operator_grant')),/permission denied/);
    assert.equal((await env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.watch'))).rows.length,0);
  });
  await t.test('RLS rejects forged ownership, raw cross-owner UPDATE and TRUNCATE',async()=>{
    await env.adapter.transaction(async db=>{
      await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);
      assert.equal((await db.query('UPDATE basket_v1.watch SET notes=$1 WHERE id=$2 RETURNING id',['attack',env.id('watch-a')])).rows.length,0);
    });
    await assert.rejects(env.adapter.transaction(async db=>{
      await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);
      await db.query('UPDATE basket_v1.watch SET owner_id=$1 WHERE id=$2',[env.id('alice'),env.id('watch-b')]);
    }),/row-level security/);
    await assert.rejects(env.adapter.transaction(db=>db.query('TRUNCATE basket_v1.watch CASCADE')),/permission denied/);
  });
  await t.test('revoked and expired tokens fail; cookies alone do not authenticate',async()=>{
    const cookie=await fetch(env.origin+'/watches',{headers:{Cookie:'session='+env.tokens.get('alice')}});
    assert.equal(cookie.status,401);
    await env.pg.query("UPDATE basket_v1.app_session SET expires_at=now()-interval '1 second' WHERE token_hash=$1",[tokenHash(env.tokens.get('bob'))]);
    assert.equal((await env.request('bob','GET','/watches')).status,401);
    assert.equal((await env.request('alice','DELETE','/session')).status,204);
    assert.equal((await env.request('alice','GET','/watches')).status,401);
    await env.pg.query("UPDATE basket_v1.app_session SET revoked_at=NULL, expires_at=now()+interval '1 day'");
  });
  await t.test('same-key simultaneous requests have one audited write; reordered JSON replays',async()=>{
    const body={notes:'one',expected_version:1}, headers={'Idempotency-Key':'concurrent'};
    const results=await Promise.all(Array.from({length:8},()=>env.request('alice','PATCH','/watches/@watch-a',body,headers)));
    assert.ok(results.every(r=>r.status===200));
    assert.ok(results.every(r=>r.body.version===2));
    const replay=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:1,notes:'one'},headers);
    assert.equal(replay.status,200);assert.equal(replay.body.version,2);
    const conflict=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:2,notes:'different'},headers);
    assert.equal(conflict.status,409);
    assert.equal(Number((await env.pg.query("SELECT count(*) AS n FROM basket_v1.audit_event WHERE action='watch.note'")).rows[0].n),1);
  });
  await t.test('key namespaces cannot replay another owner; stale writes cannot overwrite',async()=>{
    const b=await env.request('bob','PATCH','/watches/@watch-b',{expected_version:1,notes:'bob-owned'},{'Idempotency-Key':'concurrent'});
    assert.equal(b.status,200);assert.equal(b.body.notes,'bob-owned');
    const stale=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:1,notes:'stale'},{'Idempotency-Key':'stale'});
    assert.equal(stale.status,409);
    assert.equal((await env.request('alice','GET','/watches/@watch-a')).body.notes,'one');
  });
  await t.test('Unicode long-note boundary is held without truncation or mutation',async()=>{
    const accepted=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:2,notes:'😀'.repeat(2048)},{'Idempotency-Key':'unicode-limit'});
    assert.equal(accepted.status,200);assert.equal([...accepted.body.notes].length,2048);
    const held=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:3,notes:'😀'.repeat(2049)},{'Idempotency-Key':'unicode-held'});
    assert.equal(held.status,503);assert.equal(held.body.details.decision,'CD-001');
    assert.equal((await env.request('alice','GET','/watches/@watch-a')).body.version,3);
  });
  await t.test('partial transactional write and receipt roll back on SQL error',async()=>{
    await assert.rejects(env.adapter.transaction(async db=>{
      await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('alice')]);
      await db.query("UPDATE basket_v1.watch SET notes='partial',version=version+1 WHERE id=$1",[env.id('watch-a')]);
      await db.query('SELECT 1/0');
    }),/division by zero/);
    const w=await env.request('alice','GET','/watches/@watch-a');
    assert.equal(w.body.version,3);assert.equal([...w.body.notes].length,2048);
  });
  await t.test('watch creation uses owned captures and never trusts a supplied variant',async()=>{
    const rule={events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false};
    const body={capture_id:env.id('capture-watch-a'),local_variant_id:null,manual_title:'Independent manual watch',rule,notes:'kept'};
    const wrongOwner=await env.request('bob','POST','/watches',body,{'Idempotency-Key':'cross-create'});
    assert.equal(wrongOwner.status,404);
    const wrongVariant=await env.request('alice','POST','/watches',{...body,local_variant_id:env.id('variant-b-S')},{'Idempotency-Key':'wrong-variant'});
    assert.equal(wrongVariant.status,409);
    const headers={'Idempotency-Key':'create-manual'};
    const created=await env.request('alice','POST','/watches',body,headers);
    assert.equal(created.status,201);assert.equal(created.body.tracking,'manual_only');
    assert.equal(created.body.title,body.manual_title);assert.equal(created.body.notes,'kept');
    assert.equal(created.body.last_price,null);
    const replay=await env.request('alice','POST','/watches',body,headers);
    assert.equal(replay.status,201);assert.equal(replay.body.id,created.body.id);
    const held=await env.request('alice','POST','/watches',{...body,manual_title:'😀'.repeat(257)},{'Idempotency-Key':'held-title'});
    assert.equal(held.status,503);assert.equal(held.body.details.decision,'CD-002');
  });
  await t.test('bounded pagination is owner-scoped and refuses malformed cursors',async()=>{
    const first=await env.request('alice','GET','/watches?limit=1');
    assert.equal(first.status,200);assert.equal(first.body.items.length,1);assert.ok(first.body.next_cursor);
    const second=await env.request('alice','GET','/watches?limit=1&cursor='+first.body.next_cursor);
    assert.equal(second.body.items.length,1);assert.equal(second.body.next_cursor,null);
    assert.notEqual(first.body.items[0].id,second.body.items[0].id);
    assert.equal((await env.request('alice','GET','/watches?limit=0')).status,400);
    assert.equal((await env.request('alice','GET','/watches?cursor=not-a-uuid')).status,400);
  });
  await t.test('oversized and malformed requests fail with no private diagnostics or test routes',async()=>{
    for(const body of ['{broken','"'+'x'.repeat(66000)+'"']) {
      const r=await fetch(env.origin+'/watches/'+env.id('watch-a'),{method:'PATCH',headers:{Authorization:'Bearer '+env.tokens.get('alice'),'Content-Type':'application/json','Idempotency-Key':'malformed'},body});
      assert.equal(r.status,400);
      assert.equal(r.headers.get('cache-control'),'no-store');
      assert.ok(!(await r.text()).includes('basket_v1'));
    }
    assert.equal((await env.request('alice','POST','/__test__/reset',{})).status,503);
  });
});
