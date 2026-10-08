import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { testEnvironment } from './support.mjs';
import { validators } from '../src/contracts.mjs';
import { encryptionAdapter } from '../src/adapters/encryption.mjs';
import { createCoreServer } from '../src/service.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('capture encryption and private Wallet metadata through actual HTTP',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  await t.test('Wallet DTOs validate and never contain plaintext, ciphertext, envelope or another account data',async()=>{
    const alice=await env.request('alice','GET','/wallet'),bob=await env.request('bob','GET','/wallet');
    assert.equal(alice.status,200);assert.ok(validators.WalletPage(alice.body));assert.equal(alice.body.items.length,2);
    assert.deepEqual(bob.body,{items:[],next_cursor:null});
    const text=JSON.stringify(alice.body);
    for(const marker of ['TEST-ONLY-NOT-REDEEMABLE','ciphertext','synthetic-fixture-key','nonce','owner_id'])assert.ok(!text.includes(marker));
    const coded=alice.body.items.find(w=>w.has_code);assert.ok(coded);assert.equal(coded.masked_code,null);assert.equal(coded.balance_verified,false);
    assert.equal((await env.request('bob','PATCH','/wallet/@wallet-a',{expected_version:1,status:'used'},{'Idempotency-Key':'foreign-edit'})).status,404);
    assert.equal((await env.request('bob','DELETE','/wallet/@wallet-a',null,{'Idempotency-Key':'attack','If-Match':'"1"'})).status,404);
    assert.equal(Number((await env.admin.query('SELECT amount_minor FROM basket_v1.wallet_item WHERE id=$1',[env.id('wallet-a')])).rows[0].amount_minor),4000);
  });
  await t.test('runtime cannot read vault, mutate metadata without a tenant or list another tenant',async()=>{
    await assert.rejects(env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.wallet_secret')),/permission denied/);
    assert.equal((await env.adapter.transaction(db=>db.query("UPDATE basket_v1.wallet_item SET status='used' RETURNING id"))).rows.length,0);
    assert.equal((await env.adapter.transaction(db=>db.query('SELECT * FROM basket_v1.wallet_item'))).rows.length,0);
    const page=await env.request('alice','GET','/wallet?limit=1');assert.equal(page.body.items.length,1);assert.ok(page.body.next_cursor);
    const next=await env.request('alice','GET','/wallet?limit=1&cursor='+page.body.next_cursor);assert.equal(next.body.items.length,1);assert.equal(next.body.next_cursor,null);
    for(const q of ['cursor=','limit=','limit=101','owner_id=alice'])assert.equal((await env.request('alice','GET','/wallet?'+q)).status,400);
  });
  await t.test('Wallet metadata writes validate the merged record, replay atomically, preserve schedule on value edits and reject stale versions',async()=>{
    const first=await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:1,amount:{amount_minor:3500,currency:'USD'}},{'Idempotency-Key':'wallet-update'});
    assert.equal(first.status,200);assert.equal(first.body.amount.amount_minor,3500);assert.equal(first.body.reminder_schedule_revision,1);
    const replay=await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:1,amount:{amount_minor:3500,currency:'USD'}},{'Idempotency-Key':'wallet-update'});assert.deepEqual(replay,first);
    assert.equal((await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:1,amount:null},{'Idempotency-Key':'invalid-merged'})).status,400);
    assert.equal((await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:1,status:'used'},{'Idempotency-Key':'stale-wallet'})).status,409);
    const expiry={precision:'date',instant:null,date:'2026-12-01',timezone:'America/Los_Angeles',timezone_assumed:false};
    const changed=await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:2,expiry},{'Idempotency-Key':'wallet-schedule'});
    assert.equal(changed.status,200);assert.equal(changed.body.reminder_schedule_revision,2);
    const reorder=await env.request('alice','PATCH','/wallet/@wallet-a',{expected_version:3,reminder_days:[1,3,7,14]},{'Idempotency-Key':'wallet-order'});
    assert.equal(reorder.status,200);assert.equal(reorder.body.reminder_schedule_revision,2);
    assert.equal((await env.request('bob','PATCH','/wallet/@wallet-a',{expected_version:4,status:'used'},{'Idempotency-Key':'foreign-wallet'})).status,404);
    assert.equal((await env.request('alice','PATCH','/wallet/@wallet-code',{expected_version:1,code:null},{'Idempotency-Key':'vault-change'})).status,503);
    const rows=(await env.admin.query('SELECT redacted_snapshot FROM basket_v1.wallet_revision')).rows;
    assert.equal(rows.length,3);assert.ok(!JSON.stringify(rows).includes('TEST-ONLY-NOT-REDEEMABLE'));
  });
  await t.test('Wallet creation persists declared value with unverified balance; code creation stays disabled',async()=>{
    const body={retailer_id:env.id('retailer-a'),kind:'gift_card',primary_value:'amount',amount:{amount_minor:2500,currency:'USD'},percent_bps:null,code:null,
      expiry:{precision:'unknown',instant:null,date:null,timezone:null,timezone_assumed:false},terms:{original_text:'',minimum_spend:null,exclusions:[],stackability:'unknown',channel:'unknown',redemption_notes:''},
      status:'active',source:'user_entered',value_origin:'purchased_value',reminder_days:[],muted:false};
    const headers={'Idempotency-Key':'wallet-create'},created=await env.request('alice','POST','/wallet',body,headers);
    assert.equal(created.status,201);assert.ok(validators.Wallet(created.body));assert.equal(created.body.balance_verified,false);
    assert.deepEqual(await env.request('alice','POST','/wallet',body,headers),created);
    assert.equal((await env.request('alice','POST','/wallet',{...body,code:'synthetic-code'},{'Idempotency-Key':'vault-new'})).status,503);
    assert.equal((await env.request('alice','POST','/wallet',{...body,owner_id:env.id('bob')},{'Idempotency-Key':'forge-wallet'})).status,400);
  });
  let capture;
  await t.test('manual capture encrypts original provenance and atomically replays without fetching or inventing a variant/price',async()=>{
    const body={source_url:'https://creator.test/link/42?private_ref=synthetic',source_type:'shopmy',channel:'extension',selection:{quantity:1,size:'S',color:'Black'},manual_title:'My item'};
    const headers={'Idempotency-Key':'capture-save'};
    const first=await env.request('alice','POST','/captures/resolve',body,headers),retry=await env.request('alice','POST','/captures/resolve',body,headers);
    assert.equal(first.status,202);assert.deepEqual(retry,first);assert.ok(validators.Capture(first.body));capture=first.body;
    assert.equal(capture.status,'manual_only');assert.equal(capture.tracking_verified,false);assert.equal(capture.local_variant_id,null);assert.equal(capture.canonical_url,null);
    const row=(await env.admin.query('SELECT * FROM basket_v1.capture WHERE id=$1',[capture.id])).rows[0];
    assert.equal(row.capture_channel,'extension');assert.equal(row.owner_id,env.id('alice'));
    const bytes=Buffer.from(row.original_url_ciphertext);assert.ok(!bytes.toString().includes(body.source_url));
    assert.equal(env.encryption.open(bytes,'capture:'+env.id('alice')+':'+capture.id),body.source_url);
    assert.throws(()=>env.encryption.open(bytes,'capture:'+env.id('bob')+':'+capture.id));
    assert.equal((await env.request('alice','POST','/captures/resolve',{...body,manual_title:'changed'},headers)).status,409);
  });
  await t.test('encrypted capture can create only an owned manual watch; forged ownership and unsafe URLs are rejected',async()=>{
    const rule={events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false};
    const body={capture_id:capture.id,local_variant_id:null,manual_title:null,rule};
    assert.equal((await env.request('bob','POST','/watches',body,{'Idempotency-Key':'foreign'})).status,404);
    const saved=await env.request('alice','POST','/watches',body,{'Idempotency-Key':'owned'});
    assert.equal(saved.status,201);assert.equal(saved.body.tracking,'manual_only');assert.equal(saved.body.last_price,null);assert.equal(saved.body.title,'My item');
    for(const source_url of ['javascript:alert(1)','https://user:pass@merchant.test/item'])assert.equal((await env.request('alice','POST','/captures/resolve',{source_url,source_type:'retailer',channel:'paste',selection:{quantity:1}},{'Idempotency-Key':source_url})).status,400);
    assert.equal((await env.request('alice','POST','/captures/resolve',{source_url:'https://merchant.test/item',source_type:'retailer',channel:'paste',selection:{quantity:1},owner_id:env.id('bob')},{'Idempotency-Key':'forge'})).status,400);
  });
  await t.test('missing key keeps capture disabled rather than storing plaintext',async()=>{
    const server=createCoreServer(env.adapter);await new Promise(r=>server.listen(0,'127.0.0.1',r));
    try{
      const response=await fetch('http://127.0.0.1:'+server.address().port+'/captures/resolve',{method:'POST',headers:{Authorization:'Bearer '+env.tokens.get('alice'),'Content-Type':'application/json','Idempotency-Key':'no-key'},body:JSON.stringify({source_url:'https://merchant.test/item',source_type:'retailer',channel:'paste',selection:{quantity:1}})});
      assert.equal(response.status,503);
    }finally{await new Promise(r=>server.close(r));}
  });
});
test('AES-GCM rejects altered data, wrong keys and resource substitution; nonce varies',()=>{
  const key=randomBytes(32),adapter=encryptionAdapter(key),context='capture:synthetic-owner:synthetic-id';
  const a=adapter.seal('synthetic sensitive URL',context),b=adapter.seal('synthetic sensitive URL',context);
  assert.notDeepEqual(a,b);assert.equal(adapter.open(a,context),'synthetic sensitive URL');
  const tampered=JSON.parse(a.toString());tampered.ciphertext=Buffer.from('altered').toString('base64');
  assert.throws(()=>adapter.open(Buffer.from(JSON.stringify(tampered)),context));
  const shortTag=JSON.parse(a.toString());shortTag.tag=Buffer.from(shortTag.tag,'base64').subarray(0,12).toString('base64');
  assert.throws(()=>adapter.open(Buffer.from(JSON.stringify(shortTag)),context));
  assert.throws(()=>encryptionAdapter(randomBytes(32)).open(a,context));assert.throws(()=>adapter.open(a,'capture:other-owner:synthetic-id'));
  assert.throws(()=>encryptionAdapter(Buffer.alloc(31)));
});
