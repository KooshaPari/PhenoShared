import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
import { validators } from '../src/contracts.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
// Executable Given/When/Then, using actual HTTP and persisted PostgreSQL rows.
// These additive cases do not replace the protected FA scenario expectations.
test('BDD: ownership, retry and stale editing journeys',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  await t.test('Given malformed pagination, when empty cursor or limit is submitted, then validation rejects it without a database error',async()=>{
    for(const query of ['cursor=','limit=']){
      const r=await env.request('alice','GET','/watches?'+query);
      assert.equal(r.status,400);assert.ok(validators.Error(r.body));
    }
  });
  await t.test('Given Alice saved an item, when Bob opens its identifier, then neither data nor a write is available',async()=>{
    const before=await env.request('alice','GET','/watches/@watch-a');
    assert.equal(before.status,200);
    const read=await env.request('bob','GET','/watches/@watch-a');
    const write=await env.request('bob','PATCH','/watches/@watch-a',{expected_version:1,notes:'intrusion'},{'Idempotency-Key':'bdd-cross-owner'});
    assert.equal(read.status,404);assert.equal(write.status,404);
    assert.ok(validators.Error(read.body));assert.ok(validators.Error(write.body));
    const after=await env.request('alice','GET','/watches/@watch-a');assert.deepEqual(after,before);
  });
  await t.test('Given a committed note, when a client retries after losing its reply, then the same response and one audit event remain',async()=>{
    const command={expected_version:1,notes:'BDD persisted note'},headers={'Idempotency-Key':'bdd-lost-reply'};
    const first=await env.request('alice','PATCH','/watches/@watch-a',command,headers);
    const retry=await env.request('alice','PATCH','/watches/@watch-a',command,headers);
    assert.equal(first.status,200);assert.deepEqual(retry,first);assert.ok(validators.Watch(first.body));
    const row=(await env.admin.query('SELECT notes,version FROM basket_v1.watch WHERE id=$1',[env.id('watch-a')])).rows[0];
    assert.equal(row.notes,command.notes);assert.equal(Number(row.version),2);
    assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.audit_event WHERE resource_ref=$1',[env.id('watch-a')])).rows[0].n),1);
  });
  await t.test('Given another edit already committed, when an old view submits, then it receives a conflict and preserves the committed note',async()=>{
    const stale=await env.request('alice','PATCH','/watches/@watch-a',{expected_version:1,notes:'old view'},{'Idempotency-Key':'bdd-stale'});
    assert.equal(stale.status,409);assert.ok(validators.Error(stale.body));
    assert.equal((await env.request('alice','GET','/watches/@watch-a')).body.notes,'BDD persisted note');
  });
});
