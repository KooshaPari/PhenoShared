import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCapture,canonicalCaptureURL} from '../src/domain/capture-resolution.mjs';
const body={source_url:'https://creator.test/link/42',source_type:'unknown_wrapper',channel:'paste',selection:{quantity:1,retailer_variant_key:'42'}};
const policy={allowedHosts:['creator.test','merchant.test'],permittedUse:'capture_resolution',context:{region:'US',audience:'public'}};
const now='2026-10-05T16:00:00Z';
test('FA-SOURCE-02 creator redirect retains exact selection and canonical provenance without observations',async()=>{
 const calls=[];const result=await resolveCapture(body,{policy,now,acquire:async request=>{calls.push(request);return request.url.includes('creator.test')?{status:302,location:'https://merchant.test/item?variant=42&utm_source=creator'}:{status:200}}});
 assert.equal(result.canonical_url,'https://merchant.test/item?variant=42');assert.deepEqual(result.selection,body.selection);
 assert.equal(calls.length,2);assert.ok(calls.every(r=>r.redirect==='manual'));assert.equal(result.sanitized_hops[0].url,body.source_url);
 assert.equal(result.tracking_verified,false);assert.equal(result.local_variant_id,null);assert.equal(Object.hasOwn(result,'price_minor'),false);
});
test('FA-SOURCE-01 403 leaves manual save metadata and no accepted price',async()=>{
 const result=await resolveCapture({...body,source_url:'https://merchant.test/blocked'},{policy,now,acquire:async()=>({status:403})});
 assert.equal(result.status,'manual_only');assert.equal(result.failure_code,'source_http_403');assert.equal(result.canonical_url,null);assert.deepEqual(result.selection,body.selection);
});
test('Default production resolution never fetches',async()=>{const result=await resolveCapture(body);assert.equal(result.failure_code,'resolution_disabled')});
test('Canonicalization preserves unknown variant query and fragment; credentials are excluded',()=>{
 assert.equal(canonicalCaptureURL('http://merchant.test/item?variant=42&custom=XS&utm_source=creator#color-blue'),'https://merchant.test/item?custom=XS&variant=42#color-blue');
 assert.throws(()=>canonicalCaptureURL('https://merchant.test/item?access_token=synthetic-secret'));
 for(const url of ['https://127.0.0.1/item','https://0x7f000001/item','https://[::1]/item','https://localhost/item','https://name:password@merchant.test/item'])assert.throws(()=>canonicalCaptureURL(url));
});
test('Redirect to unauthorized/private host never reaches acquisition port',async()=>{
 for(const target of ['https://127.0.0.1/item','https://unapproved.test/item','http://merchant.test/item']){
 let calls=0;const result=await resolveCapture(body,{policy,now,acquire:async()=>{calls++;return {status:302,location:target}}});
 assert.equal(calls,1);assert.equal(result.canonical_url,null);
 }
});
test('Loops, missing location and excessive redirects terminate with manual fallback',async()=>{
 let calls=0;const loop=await resolveCapture(body,{policy,now,acquire:async()=>{calls++;return {status:302,location:body.source_url}}});assert.equal(calls,1);assert.equal(loop.failure_code,'capture_redirect_loop');
 const missing=await resolveCapture(body,{policy,now,acquire:async()=>({status:302})});assert.equal(missing.failure_code,'capture_redirect_missing');
 let n=0;const capped=await resolveCapture(body,{policy:{...policy,maxHops:2},now,acquire:async()=>({status:302,location:'/link/'+(++n)})});assert.equal(n,3);assert.equal(capped.failure_code,'capture_redirect_limit');
});
test('Canonical hints cannot erase or change selected variant',async()=>{
 for(const canonical of ['https://merchant.test/item','https://merchant.test/item?variant=99']){
 const result=await resolveCapture({...body,source_url:'https://merchant.test/item?variant=42'},{policy,now,acquire:async()=>({status:200,canonical_url:canonical})});
 assert.equal(result.failure_code,'capture_variant_conflict');assert.equal(result.canonical_url,null);
 }
});
test('Expired policy makes no call and slow acquisition aborts at bounded deadline',async()=>{
 let calls=0;const expired=await resolveCapture(body,{policy:{...policy,expiresAt:now},now,acquire:async()=>{calls++;return {status:200}}});assert.equal(calls,0);assert.equal(expired.failure_code,'capture_policy_expired');
 let signal;const timed=await resolveCapture(body,{policy:{...policy,timeoutMs:10},now,acquire:request=>{signal=request.signal;return new Promise(()=>{})}});assert.equal(timed.failure_code,'capture_timeout');assert.equal(signal.aborted,true);
});
test('Transport exception is sanitized and does not leak credentials into metadata',async()=>{
 const result=await resolveCapture(body,{policy,now,acquire:()=>{throw Error('synthetic-private-token')}});
 assert.equal(result.failure_code,'capture_acquisition_failed');assert.equal(JSON.stringify(result).includes('synthetic-private-token'),false);
});
test('Actual API/SQL capture service preserves blocked saves and creator resolution provenance',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {testEnvironment}=await import('./support.mjs');
 const {captureAction}=await import('./driver-capture.mjs');
 const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
 const env=await testEnvironment(fixture,null,{captureResolution:true}),state={now:fixture.clock};
 try {
  const countBefore=Number((await env.pg.query('SELECT count(*) n FROM basket_v1.capture')).rows[0].n);
  let response=await captureAction(env,state,'capture',{actor:'alice',url:'https://blocked.test/real-reference',title:'My desired item',source_response:'403'});
  assert.equal(response.status,202);
  let capture=(await captureAction(env,state,'inspect',{kind:'captures'})).latest;
  assert.equal(capture.preserved,true);assert.equal(capture.tracking,'manual_only');assert.equal(capture.accepted_price,null);
  response=await captureAction(env,state,'capture',{actor:'alice',url:'https://creator.test/link/42',resolved_url:'https://merchant.test/item?variant=42&utm_source=creator',selected_variant:'42'});
  assert.equal(response.status,202);
  capture=(await captureAction(env,state,'inspect',{kind:'captures'})).latest;
  assert.equal(capture.original_url,'https://creator.test/link/42');assert.equal(capture.canonical_url,'https://merchant.test/item?variant=42');
  assert.equal(capture.selection.retailer_variant_key,'42');assert.equal(capture.accepted_price,null);
  assert.equal(Number((await env.pg.query('SELECT count(*) n FROM basket_v1.capture')).rows[0].n)-countBefore,2);
  const stored=(await env.pg.query('SELECT original_url_ciphertext,sanitized_hops FROM basket_v1.capture WHERE id=$1',[state.captureId])).rows[0];
  assert.equal(Buffer.from(stored.original_url_ciphertext).includes(Buffer.from('creator.test')),false);
  assert.equal(stored.sanitized_hops.length,2);assert.equal(env.captureAcquisition.calls.length,3);
 }finally{await env.close()}
});
