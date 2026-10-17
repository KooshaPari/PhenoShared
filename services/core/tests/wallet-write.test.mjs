import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {testEnvironment} from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const secret='SYNTHETIC-WRITE-NOT-REDEEMABLE';
function input(env){return {retailer_id:env.id('retailer-a'),kind:'dollar_coupon',primary_value:'code',amount:null,percent_bps:null,code:secret,
 expiry:{precision:'unknown',instant:null,date:null,timezone:null,timezone_assumed:false},
 terms:{original_text:'',minimum_spend:null,exclusions:[],stackability:'unknown',channel:'unknown',redemption_notes:''},
 status:'active',source:'user_entered',value_origin:'existing_promotional_value',reminder_days:[],muted:false};}
const h=key=>({'Idempotency-Key':key});
test('Wallet encrypted writes complete the actual HTTP/SQL lifecycle without leaking codes',async t=>{
 const env=await testEnvironment(fixture,undefined,{walletVault:true});t.after(()=>env.close());
 const body=input(env);
 const create=()=>env.request('alice','POST','/wallet',body,h('write-create'));
 const concurrent=await Promise.all(Array.from({length:4},create));
 const created=concurrent[0];for(const response of concurrent)assert.deepEqual(response,created);assert.equal(created.status,201);const id=created.body.id;
 assert.equal(created.body.has_code,true);assert.equal(created.body.masked_code,null);
 assert.deepEqual(await create(),created);
 const {code,...metadata}=body;
 const {tokenHash}=await import('../src/result.mjs');const {canonical}=await import('../src/domain/watch.mjs');
 const command=(await env.admin.query("SELECT request_hash FROM basket_v1.command_receipt WHERE operation='POST /wallet' AND idempotency_key='write-create'")).rows[0];
 assert.equal(command.request_hash.trim(),tokenHash(canonical({...metadata,secret_command:{key_id:env.encryption.keyId,fingerprint:env.encryption.fingerprint(code,env.id('alice')+':POST /wallet')}})));
 assert.notEqual(command.request_hash.trim(),tokenHash(canonical(body)));
 assert.notEqual(env.encryption.fingerprint(code,env.id('alice')+':POST /wallet'),env.encryption.fingerprint(code,env.id('bob')+':POST /wallet'));
 assert.equal((await env.request('alice','POST','/wallet',{...body,code:secret+'-DIFFERENT'},h('write-create'))).status,409);
 assert.equal((await env.request('anonymous','POST','/wallet',body,h('anon'))).status,401);
 const reveal=(actor,version,key)=>env.request(actor,'POST',`/wallet/${id}/reveal`,{expected_version:version,action:'reveal'},h(key));
 const first=await reveal('alice',1,'read-first');assert.equal(first.body.code,secret);
 assert.equal((await reveal('bob',1,'foreign')).status,404);
 const stored=(await env.admin.query('SELECT * FROM basket_v1.wallet_secret WHERE wallet_item_id=$1',[id])).rows[0];
 assert.equal(env.encryption.open(stored.ciphertext,`wallet:${env.id('alice')}:${id}`),secret);
 assert.equal(stored.kms_key_version,env.encryption.keyId);
 assert.ok(!Buffer.from(stored.ciphertext).toString().includes(secret));
 assert.throws(()=>env.encryption.open(stored.ciphertext,`wallet:${env.id('bob')}:${id}`));
 const patch={expected_version:1,code:secret+'-NEW'};
 assert.equal((await env.request('bob','PATCH',`/wallet/${id}`,patch,h('foreign-patch'))).status,404);
 const replaced=await env.request('alice','PATCH',`/wallet/${id}`,patch,h('replace'));
 assert.equal(replaced.status,200);assert.equal(replaced.body.version,2);assert.equal(replaced.body.reminder_schedule_revision,1);
 assert.deepEqual(await env.request('alice','PATCH',`/wallet/${id}`,patch,h('replace')),replaced);
 assert.equal((await reveal('alice',1,'read-first')).status,409);
 assert.equal((await reveal('alice',2,'read-new')).body.code,secret+'-NEW');
 assert.equal((await env.request('alice','PATCH',`/wallet/${id}`,{expected_version:1,code:'STALE-SYNTHETIC'},h('stale'))).status,409);
 assert.equal((await env.request('alice','PATCH',`/wallet/${id}`,{expected_version:2,code:null},h('invalid-clear'))).status,400);
 const cleared=await env.request('alice','PATCH',`/wallet/${id}`,{expected_version:2,code:null,primary_value:'amount',amount:{amount_minor:100,currency:'USD'}},h('clear'));
 assert.equal(cleared.status,200);assert.equal(cleared.body.has_code,false);
 assert.equal((await reveal('alice',3,'cleared')).status,404);
 assert.equal((await env.admin.query('SELECT * FROM basket_v1.wallet_secret WHERE wallet_item_id=$1',[id])).rows.length,0);
 const deleted=await env.request('alice','DELETE',`/wallet/${id}`,null,{...h('delete'),'If-Match':'"3"'});
 assert.equal(deleted.status,202);assert.equal((await reveal('alice',3,'cleared')).status,404);
 const persisted=await env.admin.query('SELECT response::text AS data FROM basket_v1.command_receipt UNION ALL SELECT redacted_snapshot::text FROM basket_v1.wallet_revision UNION ALL SELECT redacted_metadata::text FROM basket_v1.audit_event');
 for(const marker of [secret,'STALE-SYNTHETIC','ciphertext','nonce'])assert.ok(!JSON.stringify(persisted.rows).includes(marker),marker);
 assert.ok(!JSON.stringify((await env.request('alice','GET','/wallet')).body).includes(secret));
});
test('SQL secret write rejects missing/foreign tenant, stale/deleted resources and direct table mutations',async t=>{
 const env=await testEnvironment(fixture,undefined,{walletVault:true});t.after(()=>env.close());
 const id=env.id('wallet-code'),owner=env.id('alice'),cipher=env.encryption.seal(secret,`wallet:${owner}:${id}`);
 async function write(tenant,pOwner=owner,version=1){return env.adapter.transaction(async db=>{
  if(tenant)await db.query("SELECT set_config('app.user_id',$1,true)",[env.id(tenant)]);
  return (await db.query('SELECT basket_v1.write_owned_wallet_secret($1,$2,$3,$4,$5) AS ok',[id,pOwner,version,cipher,env.encryption.keyId])).rows[0].ok;
 });}
 assert.equal(await write(null),false);assert.equal(await write('bob'),false);assert.equal(await write('alice',env.id('bob')),false);assert.equal(await write('alice',owner,9),false);
 for(const sql of ['SELECT * FROM basket_v1.wallet_secret','UPDATE basket_v1.wallet_secret SET version=9','DELETE FROM basket_v1.wallet_secret'])await assert.rejects(env.adapter.transaction(db=>db.query(sql)),/permission denied/);
 assert.equal(await write('alice'),true);
 await env.request('alice','DELETE','/wallet/@wallet-code',null,{...h('delete'),'If-Match':'"1"'});
 assert.equal(await write('alice'),false);
});
test('a failure after secret mutation rolls metadata, ciphertext, revisions and receipts back together',async t=>{
 const env=await testEnvironment(fixture,undefined,{walletVault:true});t.after(()=>env.close());
 await env.admin.query(`CREATE FUNCTION basket_v1.synthetic_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action IN ('wallet.create','wallet.update') THEN RAISE EXCEPTION 'synthetic failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER synthetic_audit_failure BEFORE INSERT ON basket_v1.audit_event FOR EACH ROW EXECUTE FUNCTION basket_v1.synthetic_audit_failure()`);
 const created=await env.request('alice','POST','/wallet',input(env),h('rollback-create'));assert.equal(created.status,503);
 assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.wallet_item')).rows[0].n),2);
 const patched=await env.request('alice','PATCH','/wallet/@wallet-code',{expected_version:1,code:secret},h('rollback-patch'));assert.equal(patched.status,503);
 const s=(await env.admin.query('SELECT * FROM basket_v1.wallet_secret WHERE wallet_item_id=$1',[env.id('wallet-code')])).rows[0];
 assert.equal(env.encryption.open(s.ciphertext,`wallet:${env.id('alice')}:${env.id('wallet-code')}`),'TEST-ONLY-NOT-REDEEMABLE');
 assert.equal(Number((await env.admin.query('SELECT version FROM basket_v1.wallet_item WHERE id=$1',[env.id('wallet-code')])).rows[0].version),1);
 for(const table of ['command_receipt','wallet_revision'])assert.equal(Number((await env.admin.query(`SELECT count(*) AS n FROM basket_v1.${table}`)).rows[0].n),0);
 await env.admin.query('DROP TRIGGER synthetic_audit_failure ON basket_v1.audit_event');
 assert.equal((await env.request('alice','POST','/wallet',input(env),h('rollback-create'))).status,201);
});
