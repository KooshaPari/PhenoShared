import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {encryptionAdapter} from '../src/adapters/encryption.mjs';
import {prepareOutboundRoute,OutboundError} from '../src/domain/outbound-route.mjs';
function fixture(original='https://creator.test/link/42?creator=synthetic&utm_source=creator') {
 const owner=randomUUID(),watch=randomUUID(),capture=randomUUID(),encryption=encryptionAdapter(randomBytes(32),'synthetic-outbound-key');
 const target={id:watch,owner_id:owner,capture_id:capture,version:3,lifecycle:'active',deletion_requested_at:null,
  original_url_ciphertext:encryption.seal(original,'capture:'+owner+':'+capture),selected_variant:{quantity:1,retailer_variant_key:'42'},canonical_url:'https://merchant.test/item?variant=42'};
 const body={watch_id:watch,offer_id:null,alert_id:null,expected_version:3,disclosure_version:'direct-v1',user_gesture_id:randomUUID(),chosen_route:'source_creator',current_benefit_ref:null};
 const ports={ownerId:owner,encryption,id:randomUUID(),now:'2026-10-05T16:00:00Z',policy:{permittedUse:'outbound_handoff',allowedHosts:['creator.test','portal.test','merchant.test'],disclosureVersion:'direct-v1',authorityRef:'synthetic-isolated-route-policy',ttlSeconds:60}};
 ports.policyFingerprint=createHash('sha256').update(JSON.stringify(ports.policy)).digest('hex');
 return {original,owner,target,body,ports};
}
test('FA-ROUTE-01 preserves exact creator provenance, disclosed navigation and no Basket attribution',()=>{
 const f=fixture(),result=prepareOutboundRoute(f.body,f.target,f.ports);
 assert.equal(result.response.url,f.original);assert.equal(result.response.affiliate_applied,false);assert.equal(result.response.requires_user_navigation,true);
 assert.equal(result.record.original_route_preserved,true);assert.equal(result.record.route_kind,'source_creator');
 assert.equal(result.record.benefit_ref,null);assert.equal(result.record.agreement_ref,null);
 assert.equal(f.ports.encryption.open(result.record.destination_url_ciphertext,'outbound:'+f.owner+':'+result.response.id),f.original);
 assert.equal(result.response.expires_at,'2026-10-05T16:01:00.000Z');assert.equal(result.record.policy_fingerprint.length,64);
 assert.equal(Object.hasOwn(result.response,'savings_minor'),false);assert.equal(Object.hasOwn(result.response,'commission'),false);
});
test('A saved portal wrapper is preserved without asserting portal eligibility or stacking',()=>{
 const f=fixture('https://portal.test/go?merchant=synthetic&variant=42#selected');
 const result=prepareOutboundRoute(f.body,f.target,f.ports);assert.equal(result.response.url,f.original);assert.equal(result.record.original_route_preserved,true);
});
test('Only explicit retailer choice selects canonical destination and discloses attribution loss',()=>{
 const f=fixture(),result=prepareOutboundRoute({...f.body,chosen_route:'retailer'},f.target,f.ports);
 assert.equal(result.response.url,f.target.canonical_url);assert.equal(result.record.original_route_preserved,false);
 assert.match(result.response.disclosure,/may not carry over/);assert.equal(result.response.affiliate_applied,false);
 assert.throws(()=>prepareOutboundRoute({...f.body,chosen_route:'retailer'},{...f.target,canonical_url:'https://merchant.test/item?variant=99'},f.ports),e=>e.status===409);
});
test('Unqualified Basket affiliate route remains disabled even with a declared benefit reference',()=>{
 const f=fixture();assert.throws(()=>prepareOutboundRoute({...f.body,chosen_route:'basket_affiliate',current_benefit_ref:'synthetic-unqualified-benefit'},f.target,f.ports),e=>e.status===503&&e.code==='release_disabled');
});
test('Owner, lifecycle, version, disclosure and user gesture are enforced',()=>{
 const f=fixture();
 for(const [target,body,ports,status] of [[{...f.target,owner_id:randomUUID()},f.body,f.ports,404],[{...f.target,lifecycle:'deleted'},f.body,f.ports,404],[f.target,{...f.body,expected_version:2},f.ports,409],[f.target,{...f.body,user_gesture_id:''},f.ports,400],[f.target,{...f.body,disclosure_version:'undisclosed'},f.ports,503],[f.target,f.body,{...f.ports,policy:null},503]])
  assert.throws(()=>prepareOutboundRoute(body,target,ports),e=>e instanceof OutboundError&&e.status===status);
});
test('Unsafe, unauthorized, credential-bearing and insecure destinations fail without rewriting provenance',()=>{
 for(const url of ['http://creator.test/link','https://localhost/link','https://127.0.0.1/link','https://0x7f000001/link','https://[::1]/link','https://unapproved.test/link','https://user:secret@creator.test/link','https://creator.test/link?access_token=synthetic-secret']){
  const f=fixture(url);assert.throws(()=>prepareOutboundRoute(f.body,f.target,f.ports),e=>e.status===503);
 }
});
test('Expired policy, unrecoverable ciphertext and route ambiguity are rejected',()=>{
 const f=fixture();assert.throws(()=>prepareOutboundRoute(f.body,f.target,{...f.ports,policy:{...f.ports.policy,expiresAt:f.ports.now}}),e=>e.status===503);
 assert.throws(()=>prepareOutboundRoute(f.body,{...f.target,original_url_ciphertext:Buffer.from('not-encrypted')},f.ports),e=>e.status===503);
 assert.throws(()=>prepareOutboundRoute({...f.body,offer_id:'synthetic-offer'},f.target,f.ports),e=>e.status===400);
});

test('Unbound retailer destination and conflicting original variant cannot lose saved selection silently',()=>{
 const f=fixture();
 assert.throws(()=>prepareOutboundRoute({...f.body,chosen_route:'retailer'},{...f.target,canonical_url:'https://merchant.test/item'},f.ports),e=>e.status===409);
 const conflicting=fixture('https://creator.test/item?variant=99');
 assert.throws(()=>prepareOutboundRoute(conflicting.body,conflicting.target,conflicting.ports),e=>e.status===409);
 const original=prepareOutboundRoute(f.body,f.target,f.ports);
 assert.equal(original.record.original_route_preserved,true);assert.match(original.response.disclosure,/Confirm the saved variant/);
});
test('Actual HTTP outbound uses one scoped receipt, encrypted provenance and owner-isolated SQL',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {testEnvironment}=await import('./support.mjs');
 const {syntheticOutboundPolicy,outboundAction}=await import('./driver-outbound.mjs');
 const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
 const env=await testEnvironment(fixture,null,{ports:{outboundPolicy:syntheticOutboundPolicy(),now:()=>Date.parse(fixture.clock)}});
 try {
  const body={watch_id:env.id('watch-a'),offer_id:null,alert_id:null,expected_version:1,disclosure_version:'direct-v1',user_gesture_id:randomUUID(),chosen_route:'source_creator',current_benefit_ref:null};
  const key=randomUUID(),before=Number((await env.pg.query('SELECT count(*) n FROM basket_v1.outbound_action')).rows[0].n);
  const results=await Promise.all(Array.from({length:8},()=>env.request('alice','POST','/outbound-links',body,{'Idempotency-Key':key})));
  for(const result of results){assert.equal(result.status,201);assert.deepEqual(result,results[0]);}
  assert.equal(results[0].body.url,'https://merchant.test/synthetic');assert.equal(results[0].body.affiliate_applied,false);
  assert.equal(results[0].body.requires_user_navigation,true);
  const replayHeaders=await env.request('alice','POST','/outbound-links',body,{'Idempotency-Key':key},{responseHeaders:true});
  assert.equal(replayHeaders.status,201);assert.equal(replayHeaders.headers['cache-control'],'no-store');
  const watchHeaders=await env.request('alice','GET','/watches/@watch-a',null,{}, {responseHeaders:true});
  assert.equal(watchHeaders.status,200);assert.equal(watchHeaders.headers['cache-control'],'no-store');
  assert.equal(Number((await env.pg.query('SELECT count(*) n FROM basket_v1.outbound_action')).rows[0].n)-before,1);
  const row=(await env.pg.query('SELECT * FROM basket_v1.outbound_action WHERE id=$1',[results[0].body.id])).rows[0];
  assert.equal(row.route_kind,'source_creator');assert.equal(row.original_route_preserved,true);assert.equal(row.benefit_ref,null);
  assert.equal(Buffer.from(row.destination_url_ciphertext).includes(Buffer.from('merchant.test')),false);
  assert.equal(row.policy_fingerprint.trim().length,64);
  const receipt=(await env.pg.query('SELECT response FROM basket_v1.command_receipt WHERE owner_id=$1 AND idempotency_key=$2',[env.id('alice'),key])).rows[0];
  assert.ok(receipt);assert.equal(Object.hasOwn(receipt.response,'url'),false);
  assert.equal(JSON.stringify(receipt.response).includes(results[0].body.url),false);
  const audits=(await env.pg.query('SELECT * FROM basket_v1.audit_event WHERE resource_ref=$1',[row.id])).rows;
  assert.ok(audits.length>0);assert.equal(JSON.stringify(audits).includes(results[0].body.url),false);
  assert.equal(JSON.stringify(audits).includes('merchant.test'),false);
  assert.equal((await env.request('bob','POST','/outbound-links',{...body,user_gesture_id:randomUUID()},{'Idempotency-Key':randomUUID()})).status,404);
  assert.equal((await env.request('anonymous','POST','/outbound-links',body,{'Idempotency-Key':randomUUID()})).status,401);
  assert.equal((await env.request('alice','POST','/outbound-links',{...body,expected_version:2,user_gesture_id:randomUUID()},{'Idempotency-Key':randomUUID()})).status,409);
  assert.equal((await env.request('alice','POST','/outbound-links',body,{'Idempotency-Key':randomUUID()})).status,409);
  assert.equal((await env.request('alice','POST','/outbound-links',{...body,chosen_route:'basket_affiliate',user_gesture_id:randomUUID()},{'Idempotency-Key':randomUUID()})).status,503);
  assert.equal((await env.request('alice','POST','/outbound-links',{...body,current_benefit_ref:'synthetic-unqualified',user_gesture_id:randomUUID()},{'Idempotency-Key':randomUUID()})).status,503);
  await env.adapter.transaction(async tx=>{await tx.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);assert.equal((await tx.query('SELECT id FROM basket_v1.outbound_action')).rows.length,0)});
  assert.equal(Number((await env.pg.query('SELECT count(*) n FROM basket_v1.savings_entry')).rows[0].n),0);
  const projection=await outboundAction(env,{outboundId:row.id},'inspect',{kind:'outbound'});
  assert.equal(projection.basket_attribution_added,false);assert.equal(projection.original_route_preserved,true);
 }finally{await env.close()}
});

test('Actual HTTP outbound remains unavailable when no authorized route policy is configured',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {testEnvironment}=await import('./support.mjs');
 const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
 const env=await testEnvironment(fixture);
 try{
  const response=await env.request('alice','POST','/outbound-links',{watch_id:env.id('watch-a'),offer_id:null,alert_id:null,expected_version:1,disclosure_version:'direct-v1',user_gesture_id:randomUUID(),chosen_route:'source_creator',current_benefit_ref:null},{'Idempotency-Key':randomUUID()});
  assert.equal(response.status,503);assert.equal(response.body.code,'route_unavailable');
  assert.equal(Number((await env.pg.query('SELECT count(*) n FROM basket_v1.outbound_action')).rows[0].n),0);
 }finally{await env.close()}
});

test('Actual HTTP replay revalidates policy, current watch version, deletion and handoff expiry',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {testEnvironment}=await import('./support.mjs');
 const {syntheticOutboundPolicy}=await import('./driver-outbound.mjs');
 const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
 let clock=Date.parse(fixture.clock);
 const policy=syntheticOutboundPolicy();
 const env=await testEnvironment(fixture,null,{ports:{outboundPolicy:policy,now:()=>clock}});
 try{
  const body={watch_id:env.id('watch-a'),offer_id:null,alert_id:null,expected_version:1,disclosure_version:'direct-v1',user_gesture_id:randomUUID(),chosen_route:'source_creator',current_benefit_ref:null};
  const key=randomUUID(),send=()=>env.request('alice','POST','/outbound-links',body,{'Idempotency-Key':key});
  assert.equal((await send()).status,201);
  async function denies(status){const result=await send();assert.equal(result.status,status);assert.equal(Object.hasOwn(result.body,'url'),false);}
  const hosts=policy.allowedHosts;
  policy.allowedHosts=[];await denies(503);policy.allowedHosts=hosts;
  policy.permittedUse='revoked';await denies(503);policy.permittedUse='outbound_handoff';
  const authority=policy.authorityRef;
  policy.authorityRef='synthetic-replaced-policy';await denies(503);policy.authorityRef=authority;
  assert.equal((await send()).status,201);
  clock+=61000;await denies(409);clock-=61000;
  assert.equal((await env.request('alice','PATCH','/watches/@watch-a',{expected_version:1,notes:'synthetic changed saved item'},{'Idempotency-Key':randomUUID()})).status,200);
  await denies(409);
  assert.equal((await env.request('alice','DELETE','/watches/@watch-a',null,{'Idempotency-Key':randomUUID(),'If-Match':'"2"'})).status,202);
  await denies(404);
  assert.equal(Number((await env.pg.query('SELECT count(*) n FROM basket_v1.outbound_action')).rows[0].n),1);
  const receipt=(await env.pg.query('SELECT response FROM basket_v1.command_receipt WHERE idempotency_key=$1',[key])).rows[0];
  assert.equal(Object.hasOwn(receipt.response,'url'),false);assert.equal(JSON.stringify(receipt.response).includes('https://merchant.test/synthetic'),false);
 }finally{await env.close()}
});
