import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {testEnvironment} from './support.mjs';
import {ingestObservation,updateSourceState,setOperatingState,planChecks,claimDueChecks,startSourceAttempt,completeSourceAttempt,SourceLeaseError} from '../../worker/source.mjs';
import {processAccountDeletion} from '../../worker/privacy.mjs';
import {bootstrapPrivacyLedger,createPostgresPrivacyLedger} from '../../worker/privacy-ledger.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
async function setup(t){
 const env=await testEnvironment(fixture,null,{workers:true,walletVault:true});t.after(()=>env.close());
 const store=new PGlite();await store.waitReady;t.after(()=>store.close());
 await bootstrapPrivacyLedger({query:async(sql,args)=>args?.length?store.query(sql,args):(await store.exec(sql)).at(-1)});
 const ledger=createPostgresPrivacyLedger({transaction:fn=>store.transaction(fn)},{integrityKey:randomBytes(32)});
 const now=new Date().toISOString();
 const base={local_variant_id:env.id('variant-a-S'),policy_id:env.id('source-a'),variant_specific:true,region:'US',currency:'USD',price_minor:11000,stock:'in_stock',observed_at:now,audience:'private'};
 return {env,ledger,now,base,privacyDB:{transaction:fn=>env.pg.transaction(fn)}};
}
async function remove(env){const result=await env.request('alice','DELETE','/me',null,{'Idempotency-Key':'source-boundary-delete','If-Match':'"1"'});assert.equal(result.status,202);return result.body.id;}

test('private source receipts cannot attach another owner and cannot recreate deleted data',async t=>{
 const {env,ledger,base,privacyDB}=await setup(t),alice=env.id('alice'),bob=env.id('bob');
 const seed=await ingestObservation(env.workerAdapter,{...base,id:'alice-private-source-seed',owner_id:alice});assert.equal(seed.decision,'accepted');
 await assert.rejects(ingestObservation(env.workerAdapter,{...base,id:'bob-private-invalid-chain',owner_id:bob,supersedes:seed.id}));
 assert.equal(Number((await env.admin.query("SELECT count(*) AS n FROM basket_v1.observation WHERE receipt_key='bob-private-invalid-chain'")).rows[0].n),0);
 const [aliceWindow]=await planChecks(env.workerAdapter,[{local_variant_id:base.local_variant_id,policy_id:base.policy_id,audience:'private',owner_id:alice,context_fingerprint:seed.context_fingerprint,due_at:base.observed_at,deadline_at:new Date(Date.parse(base.observed_at)+3600000).toISOString()}]);
 await assert.rejects(ingestObservation(env.workerAdapter,{...base,id:'bob-private-invalid-window',owner_id:bob,window_id:aliceWindow.id}),/Source window identity mismatch/);
 assert.equal(Number((await env.admin.query("SELECT count(*) AS n FROM basket_v1.observation WHERE receipt_key='bob-private-invalid-window'")).rows[0].n),0);
 const bobRow=await ingestObservation(env.workerAdapter,{...base,id:'bob-private-valid',owner_id:bob});assert.equal(bobRow.decision,'accepted');
 const operationId=await remove(env);
 await assert.rejects(ingestObservation(env.workerAdapter,{...base,id:'alice-after-delete-request',owner_id:alice}));
 assert.equal((await processAccountDeletion(privacyDB,{operationId,ledger})).state,'purged');
 await assert.rejects(ingestObservation(env.workerAdapter,{...base,id:'alice-after-purge',owner_id:alice}));
 assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.observation WHERE owner_id=$1',[alice])).rows[0].n),0);
 assert.equal((await env.admin.query('SELECT id FROM basket_v1.observation WHERE owner_id=$1',[bob])).rows[0].id,bobRow.id);
});

test('operator deletion fences an already started public acquisition acknowledgement',async t=>{
 const {env,ledger,now,base,privacyDB}=await setup(t);
 await updateSourceState(env.workerAdapter,{retailerId:env.id('retailer-a'),enabled:true,access:'allowed_test_only',remainingRequests:10});
 await setOperatingState(env.workerAdapter,{state:'running',owner:env.id('alice')});
 await planChecks(env.workerAdapter,[{local_variant_id:base.local_variant_id,policy_id:base.policy_id,due_at:now,deadline_at:new Date(Date.parse(now)+3600000).toISOString()}]);
 const [lease]=await claimDueChecks(env.workerAdapter,{now});assert.ok(lease);
 assert.equal(await startSourceAttempt(env.workerAdapter,lease,{now}),true);
 const operationId=await remove(env);
 await assert.rejects(completeSourceAttempt(env.workerAdapter,lease,{...base,audience:'public'},{now}),SourceLeaseError);
 assert.equal((await processAccountDeletion(privacyDB,{operationId,ledger})).state,'purged');
 assert.deepEqual((await env.admin.query('SELECT state,owner_id FROM basket_v1.worker_operating_state')).rows[0],{state:'stopped',owner_id:null});
 await assert.rejects(completeSourceAttempt(env.workerAdapter,lease,{...base,audience:'public'},{now}),SourceLeaseError);
 assert.equal(Number((await env.admin.query('SELECT count(*) AS n FROM basket_v1.observation WHERE attempt_id=$1',[lease.attempt_id])).rows[0].n),0);
});
