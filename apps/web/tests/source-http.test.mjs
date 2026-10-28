import test from 'node:test';import assert from 'node:assert/strict';
import {sourceEnvironment} from './source-fixture.mjs';
import {createWebServer} from '../scripts/serve.mjs';
import {createClient} from '../src/client.mjs';
test('CLIENT-SOURCE-HTTP-01: trusted bound source price survives API reads/reconnect, unrelated private context and owner isolation',async()=>{
 const env=await sourceEnvironment();const web=createWebServer(env.origin);await new Promise(r=>web.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+web.address().port;
 const client=()=>createClient((path,options)=>fetch(origin+path,{...options,headers:{...options.headers,Origin:origin}}));
 try{let alice=client();alice.connect(env.tokens.get('alice'));const id=env.id('qualified-item');const read=await alice.request('GET','/watches/'+id);assert.deepEqual(read.last_price,{amount_minor:9000,currency:'USD'});assert.equal(read.freshness,'fresh');assert.equal(read.last_observed_at,env.observed_at);assert.equal(read.retailer_id,env.id('Synthetic Source Retailer'));assert.equal((await alice.request('GET','/retailers?limit=100')).items[0].name,'Synthetic Source Retailer');
 alice.forget();alice=client();alice.connect(env.tokens.get('alice'));assert.deepEqual((await alice.request('GET','/watches/'+id)).last_price,read.last_price);const bob=client();bob.connect(env.tokens.get('bob'));assert.equal((await bob.request('GET','/watches')).items.length,0);await assert.rejects(bob.request('GET','/watches/'+id),e=>e.status===404);
 }finally{await new Promise(r=>web.close(r));await env.close();}
});
