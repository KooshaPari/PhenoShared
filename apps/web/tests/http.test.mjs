import test from 'node:test';import assert from 'node:assert/strict';
import {testEnvironment} from '../../../services/core/tests/support.mjs';
import {createWebServer} from '../scripts/serve.mjs';
import {createClient,publicCapture} from '../src/client.mjs';
const rule={events:['any_drop'],currency:'USD',target_minor:null,delivery:'immediate',restock_enabled:false};
test('CLIENT-HTTP-01: review/save/edit/conflict/ownership/revocation via gateway and actual isolated SQL',async()=>{
 const env=await testEnvironment({actors:['alice','bob','anonymous'],clock:new Date().toISOString(),sources:[],watches:[],wallet:[]});const web=createWebServer(env.origin);await new Promise(r=>web.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+web.address().port;
 const client=createClient((path,options)=>fetch(origin+path,{...options,headers:{...options.headers,Origin:origin}}));
 try{client.connect(env.tokens.get('alice'));assert.equal((await client.request('GET','/watches')).items.length,0);
 const capture=await client.request('POST','/captures/resolve',publicCapture('https://merchant.test/item?size=M&creator=synthetic','Synthetic item','M','Green','retailer'));
 assert.equal(capture.status,'manual_only');assert.equal((await env.admin.query('SELECT count(*) AS n FROM basket_v1.watch')).rows[0].n,0);
 const body={capture_id:capture.id,local_variant_id:null,manual_title:'Synthetic item',rule};const watch=await client.request('POST','/watches',body);assert.deepEqual(await client.request('POST','/watches',body),watch);assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.watch')).rows[0].n),1);assert.equal(watch.last_price,null);
 const patch={expected_version:watch.version,notes:'Persisted synthetic notes'};const edited=await client.request('PATCH','/watches/'+watch.id,patch);assert.equal(edited.version,2);
 await assert.rejects(client.request('PATCH','/watches/'+watch.id,{expected_version:1,notes:'stale draft'}),e=>e.status===409);
 assert.equal((await env.admin.query('SELECT notes FROM basket_v1.watch WHERE id=$1',[watch.id])).rows[0].notes,'Persisted synthetic notes');
 client.connect(env.tokens.get('bob'));assert.equal((await client.request('GET','/watches')).items.length,0);await assert.rejects(client.request('GET','/watches/'+watch.id),e=>e.status===404);
 client.connect(env.tokens.get('alice'));await client.request('DELETE','/session');await assert.rejects(client.request('GET','/watches'),e=>e.status===401);
 }finally{await new Promise(r=>web.close(r));await env.close();}
});
