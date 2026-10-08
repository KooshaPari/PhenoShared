import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
test('operation status reports stored state without inventing deletion or leaking internal references',async t=>{
  const env=await testEnvironment(fixture);t.after(()=>env.close());
  for(const [type,state] of [['export','blocked'],['delete_watch','running'],['delete_wallet','succeeded'],['export','outcome_unknown']]){
    await t.test(type+' '+state,async()=>{
      const id=randomUUID();
      await env.admin.query(`INSERT INTO basket_v1.operation(id,owner_id,type,state,request_hash,idempotency_key,result_ref,created_at)
        VALUES($1,$2,$3,$4,'synthetic-private-hash',$5,'synthetic-private-result',now())`,[id,env.id('alice'),type,state,id]);
      const result=await env.request('alice','GET','/operations/'+id);
      assert.equal(result.status,200);assert.equal(result.body.status,state);
      assert.equal(result.body.reason,null,'no unverified resource-containment or purge assertion');
      assert.deepEqual(Object.keys(result.body).sort(),['created_at','id','reason','status']);
      assert.ok(!JSON.stringify(result).includes('synthetic-private'));
      assert.equal((await env.request('bob','GET','/operations/'+id)).status,404);
      assert.equal((await env.request('anonymous','GET','/operations/'+id)).status,401);
    });
  }
});
