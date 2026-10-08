import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCoreServer } from '../src/service.mjs';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('candidate explicit Wallet reveal: authenticated HTTP, narrow SQL and redacted persistence',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  const present=await env.admin.query("SELECT to_regprocedure('basket_v1.read_owned_wallet_secret(uuid,uuid,bigint)') AS name");
  if(!present.rows[0].name)await env.admin.query(await readFile(new URL('../../../db/migrations/010_wallet_vault.sql',import.meta.url),'utf8'));
  const server=createCoreServer(env.adapter,{encryption:env.encryption,walletVault:true});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const origin='http://127.0.0.1:'+server.address().port;
  async function reveal(actor,id=env.id('wallet-code'),key='explicit-reveal',body={expected_version:1,action:'reveal'}){
    const headers={'Content-Type':'application/json','Idempotency-Key':key};
    if(actor!=='anonymous')headers.Authorization='Bearer '+env.tokens.get(actor);
    const r=await fetch(origin+'/wallet/'+id+'/reveal',{method:'POST',headers,body:JSON.stringify(body)});
    return {status:r.status,body:await r.json(),cache:r.headers.get('cache-control')};
  }
  await t.test('anonymous and nonowner cannot reveal; omitted explicit action and stale version rejected',async()=>{
    assert.equal((await reveal('anonymous')).status,401);
    assert.equal((await reveal('bob')).status,404);
    assert.equal((await reveal('alice',undefined,'invalid',{expected_version:1})).status,400);
    assert.equal((await reveal('alice',undefined,'stale',{expected_version:2,action:'copy'})).status,409);
    assert.equal((await reveal('alice',env.id('wallet-a'),'no-code')).status,404);
  });
  await t.test('concurrent repeats share one redacted audit receipt and no-store explicit response',async()=>{
    const responses=await Promise.all(Array.from({length:4},()=>reveal('alice')));
    for(const r of responses){assert.equal(r.status,200);assert.equal(r.body.code,'TEST-ONLY-NOT-REDEEMABLE');assert.equal(r.cache,'no-store');assert.deepEqual(r,responses[0]);}
    const audits=(await env.admin.query("SELECT * FROM basket_v1.audit_event WHERE action='wallet.secret.reveal'")).rows;
    assert.equal(audits.length,1);
    const receipts=(await env.admin.query("SELECT * FROM basket_v1.command_receipt WHERE operation LIKE '%/reveal'")).rows;
    assert.equal(receipts.length,1);
    assert.ok(!JSON.stringify([...audits,...receipts]).includes('TEST-ONLY-NOT-REDEEMABLE'));
    assert.equal(Object.hasOwn(receipts[0].response,'code'),false);
    assert.equal((await reveal('alice',undefined,'explicit-reveal',{expected_version:1,action:'copy'})).status,409);
  });
  await t.test('narrow vault function rejects missing tenant and foreign owner; direct table access remains denied',async()=>{
    const r=await env.adapter.transaction(db=>db.query('SELECT basket_v1.read_owned_wallet_secret($1,$2,1) AS ciphertext',[env.id('wallet-code'),env.id('alice')]));
    assert.equal(r.rows[0].ciphertext,null);
    await assert.rejects(env.adapter.transaction(db=>db.query('SELECT ciphertext FROM basket_v1.wallet_secret')),/permission denied/);
    const foreign=await env.adapter.transaction(async db=>{await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);return db.query('SELECT basket_v1.read_owned_wallet_secret($1,$2,1) AS ciphertext',[env.id('wallet-code'),env.id('alice')]);});
    assert.equal(foreign.rows[0].ciphertext,null);
  });
  await t.test('encrypted owner substitution fails closed without plaintext or success audit',async()=>{
    const wrong=env.encryption.seal('synthetic-other-code','wallet:'+env.id('bob')+':'+env.id('wallet-code'));
    await env.admin.query('UPDATE basket_v1.wallet_secret SET ciphertext=$1 WHERE wallet_item_id=$2',[wrong,env.id('wallet-code')]);
    const response=await reveal('alice',undefined,'tampered');assert.equal(response.status,503);
    assert.ok(!JSON.stringify(response).includes('synthetic-other-code'));
    assert.equal(Number((await env.admin.query("SELECT count(*) AS n FROM basket_v1.audit_event WHERE action LIKE 'wallet.secret.%'")).rows[0].n),1);
  });
  await t.test('deletion hiding prevents replay from disclosing the previous secret',async()=>{
    const deleted=await env.request('alice','DELETE','/wallet/@wallet-code',null,{'Idempotency-Key':'delete-code','If-Match':'"1"'});
    assert.equal(deleted.status,202);
    assert.equal((await reveal('alice')).status,404);
    assert.equal((await env.request('alice','GET','/wallet')).body.items.some(w=>w.id===env.id('wallet-code')),false);
  });
});
test('partial Wallet use keeps declared value origin and one transactional adjustment snapshot',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  const patch={expected_version:1,amount:{amount_minor:2300,currency:'USD'}},headers={'Idempotency-Key':'partial-use'};
  const first=await env.request('alice','PATCH','/wallet/@wallet-a',patch,headers);
  assert.equal(first.status,200);assert.equal(first.body.value_origin,'existing_promotional_value');
  assert.equal(first.body.balance_verified,false);assert.equal(first.body.reminder_schedule_revision,1);
  assert.deepEqual(await env.request('alice','PATCH','/wallet/@wallet-a',patch,headers),first);
  const revisions=(await env.admin.query('SELECT version,redacted_snapshot FROM basket_v1.wallet_revision WHERE wallet_item_id=$1',[env.id('wallet-a')])).rows;
  assert.equal(revisions.length,1);assert.equal(revisions[0].redacted_snapshot.amount.amount_minor,2300);
  assert.equal(revisions[0].redacted_snapshot.value_origin,'existing_promotional_value');
  assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.savings_entry')).rows[0].n),0);
  assert.equal((await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:2,amount:{amount_minor:2200,currency:'USD'},reason:'Used 1.00'},{'Idempotency-Key':'unreviewed-reason'})).status,400);
});
