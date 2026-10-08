import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('retailer catalogue with owned declarations and bounded stable pages',async t=>{
 const env=await testEnvironment(fixture);t.after(()=>env.close());
 const retailer=env.id(fixture.sources[0].retailer);
 await env.admin.query('INSERT INTO basket_v1.retailer_follow(owner_id,retailer_id,following,sale_delivery,membership_declared,card_type_declared,version) VALUES($1,$2,true,\'muted\',true,\'synthetic-card-type-A\',4)',[env.id('alice'),retailer]);
 await t.test('public catalogue joins only the authenticated account declarations',async()=>{
  const a=await env.request('alice','GET','/retailers');assert.equal(a.status,200);
  const owned=a.body.items.find(x=>x.id===retailer);assert.equal(owned.following,true);assert.equal(owned.membership_declared,true);assert.equal(owned.card_type_declared,'synthetic-card-type-A');assert.deepEqual(owned.cohorts,[]);
  const b=await env.request('bob','GET','/retailers');assert.equal(b.status,200);
  const other=b.body.items.find(x=>x.id===retailer);assert.equal(other.following,false);assert.equal(other.membership_declared,false);assert.equal(other.card_type_declared,null);
  assert.ok(!JSON.stringify(b).includes('synthetic-card-type-A'));assert.equal((await env.request('anonymous','GET','/retailers')).status,401);
  for(const row of a.body.items)assert.deepEqual(Object.keys(row).sort(),['card_type_declared','cohorts','following','id','membership_declared','name','price_stock_status','sale_status']);
 });
 await t.test('cursor pages are complete, stable and do not repeat the boundary retailer',async()=>{
  const all=(await env.request('alice','GET','/retailers')).body.items.map(x=>x.id);
  assert.ok(all.length>=2);
  const collected=[];let cursor=null;
  do{const result=await env.request('alice','GET','/retailers?limit=1'+(cursor?'&cursor='+cursor:''));assert.equal(result.status,200);collected.push(...result.body.items.map(x=>x.id));cursor=result.body.next_cursor;}while(cursor&&collected.length<=all.length+1);
  assert.deepEqual(collected,all);
  for(const query of ['cursor=','limit=','limit=0','limit=101','owner_id='+env.id('bob')])assert.equal((await env.request('alice','GET','/retailers?'+query)).status,400);
 });
 await t.test('reads never claim qualification, create sends or enable the unresolved follow write',async()=>{
  const rows=(await env.admin.query('SELECT * FROM basket_v1.retailer')).rows;
  const result=await env.request('alice','GET','/retailers');
  for(const row of rows){const item=result.body.items.find(x=>x.id===row.id);assert.equal(item.price_stock_status,row.price_stock_status);assert.equal(item.sale_status,row.sale_status);}
  assert.equal((await env.request('alice','PUT','/retailers/'+retailer+'/follow',{following:false,sale_delivery:'muted',expected_version:4},{'Idempotency-Key':'held-follow'})).status,503);
  assert.equal(Number((await env.admin.query('SELECT count(*) n FROM basket_v1.notification_outbox')).rows[0].n),0);
  assert.equal(Number((await env.admin.query('SELECT count(*) n FROM basket_v1.audit_event')).rows[0].n),0);
 });
});
