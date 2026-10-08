import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {testEnvironment} from './support.mjs';

test('HTTP Date may change while the replayable command result remains identical',async t=>{
  const corpus=JSON.parse(await readFile(new URL('../../../agent/alpha_scenarios.json',import.meta.url)));
  const fixture=JSON.parse(await readFile(new URL('../../../'+corpus.fixture,import.meta.url)));
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  const args=['alice','PATCH','/wallet/@wallet-a',{expected_version:1,amount:{amount_minor:3500,currency:'USD'}},
    {'Idempotency-Key':'transport-clock-boundary'}];
  const first=await env.request(...args);assert.equal(first.status,200);
  assert.equal(Object.hasOwn(first,'headers'),false);
  const transportBefore=await env.request(...args,{responseHeaders:true});
  await delay(1100);
  const transportAfter=await env.request(...args,{responseHeaders:true});
  assert.notEqual(transportBefore.headers.date,transportAfter.headers.date);
  assert.equal(transportBefore.headers['cache-control'],'no-store');
  assert.equal(transportAfter.headers['cache-control'],'no-store');
  assert.deepEqual(transportAfter.body,first.body);
  assert.deepEqual(await env.request(...args),first);
  const revisions=(await env.admin.query('SELECT count(*) n FROM basket_v1.wallet_revision WHERE wallet_item_id=$1',
    [env.id('wallet-a')])).rows[0];
  assert.equal(Number(revisions.n),1);
});
