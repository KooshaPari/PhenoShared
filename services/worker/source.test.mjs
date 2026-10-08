import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '../core/node_modules/@electric-sql/pglite/dist/index.js';
import {ingestObservation,correctObservation,planChecks,runDueChecks,updateSourceState,setOperatingState,contextFingerprint} from './source.mjs';
async function setup(){
 const pg=new PGlite();await pg.waitReady;
 const foundation=await readFile(new URL('../../specification/db/v1/001_foundation.reference.sql',import.meta.url),'utf8');await pg.exec(foundation);
 const migration=await readFile(new URL('../../db/migrations/007_source_worker.sql',import.meta.url),'utf8');await pg.exec(migration);
 const owner=randomUUID(),retailer=randomUUID(),variant=randomUUID(),policy=randomUUID(),product=randomUUID();
 await pg.query("INSERT INTO basket_v1.account VALUES($1,'synthetic','UTC','en-US',1,'active',$2)",[owner,'2026-10-05T16:00Z']);
 await pg.query("INSERT INTO basket_v1.retailer VALUES($1,'Synthetic','[]','supported','unassessed',NULL,NULL,1)",[retailer]);
 await pg.query("INSERT INTO basket_v1.retailer_product(id,retailer_id,retailer_product_key,canonical_url,title,version) VALUES($1,$2,'synthetic','https://merchant.test/a','Synthetic',1)",[product,retailer]);
 await pg.query("INSERT INTO basket_v1.retailer_variant VALUES($1,$2,$3,'S','{}','{}',NULL,1)",[variant,retailer,product]);
 await pg.query("INSERT INTO basket_v1.source_policy VALUES($1,$2,1,'[\"test_fixture\"]','[\"isolated_test\"]',1,NULL,'synthetic')",[policy,retailer]);
 await pg.query("INSERT INTO basket_v1.operator_grant VALUES($1,'operator',NULL,$1)",[owner]);
 const db={transaction:fn=>pg.transaction(fn)},base={local_variant_id:variant,policy_id:policy,variant:'S',variant_specific:true,region:'US',price_minor:12000,currency:'USD',stock:'in_stock',observed_at:'2026-10-05T16:00Z',evidence_ref:'synthetic'};
 await updateSourceState(db,{retailerId:retailer,enabled:true,access:'allowed_test_only',remainingRequests:100});await setOperatingState(db,{state:'running',owner});
 return {pg,db,base,owner,retailer,variant,policy};
}
test('SQL ingestion guards, immutable correction, ordering, replay and same-transaction rollback',async()=>{
 const e=await setup();try{
 const seed=await ingestObservation(e.db,{...e.base,id:'seed'});assert.equal(seed.decision,'accepted');
 for(const patch of [{variant:'M'},{variant_specific:false},{currency:null},{price_minor:null},{region:'CA'},{currency:'EUR'}])assert.equal((await ingestObservation(e.db,{...e.base,...patch,id:randomUUID()})).decision,'rejected');
 const anomaly=await ingestObservation(e.db,{...e.base,id:'anomaly',price_minor:1000,observed_at:'2026-10-05T17:00Z'});assert.equal(anomaly.decision,'quarantined');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.operator_review_case')).rows[0].n,1);
 const correction=await correctObservation(e.db,{observationId:anomaly.id,actorId:e.owner,price_minor:11000,reason:'synthetic independent corroboration'},{now:'2026-10-05T17:00Z'});assert.equal(correction.supersedes,anomaly.id);assert.equal(correction.decision,'accepted');
 await assert.rejects(e.pg.query('UPDATE basket_v1.observation SET price_minor=2 WHERE id=$1',[anomaly.id]),/updates forbidden/);
 assert.equal((await e.pg.query('SELECT price_minor FROM basket_v1.observation WHERE id=$1',[anomaly.id])).rows[0].price_minor,1000);
 let calls=0;const old=await ingestObservation(e.db,{...e.base,id:'old',price_minor:9000,observed_at:'2026-10-05T16:30Z'},{onAccepted:()=>calls++});assert.equal(old.advances,false);assert.equal(calls,0);
 const unchanged=await ingestObservation(e.db,{...e.base,id:'fresh',price_minor:11000,observed_at:'2026-10-05T18:00Z'},{onAccepted:()=>calls++});assert.equal(unchanged.advances,true);assert.equal(calls,1);
 const replay=await ingestObservation(e.db,{...e.base,id:'fresh',price_minor:11000,observed_at:'2026-10-05T18:00Z'},{onAccepted:()=>calls++});assert.equal(replay.replayed,true);assert.equal(calls,1);
 await assert.rejects(ingestObservation(e.db,{...e.base,id:'fresh',price_minor:10000,observed_at:'2026-10-05T18:00Z'}),/receipt conflict/);
 await assert.rejects(ingestObservation(e.db,{...e.base,id:'atomic',observed_at:'2026-10-05T19:00Z'},{onAccepted:()=>{throw Error('crash')}}),/crash/);
 assert.equal((await e.pg.query("SELECT count(*)::int n FROM basket_v1.observation WHERE receipt_key='atomic'")).rows[0].n,0);
 }finally{await e.pg.close()}
});
test('SQL scheduler coalesces public, separates private and retains undispatched denominator',async()=>{
 const e=await setup();try{
 const base={local_variant_id:e.variant,policy_id:e.policy,due_at:'2026-10-05T17:00Z',deadline_at:'2026-10-05T17:00Z'};
 await planChecks(e.db,[{...base},{...base},{...base,audience:'private',owner_id:e.owner},{...base,audience:'private',owner_id:randomUUID()}]).catch(async err=>{if(!String(err).includes('foreign key'))throw err});
 // Add valid second account; failed prior transaction inserted no partial windows.
 const second=randomUUID();await e.pg.query("INSERT INTO basket_v1.account VALUES($1,'synthetic','UTC','en-US',1,'active',$2)",[second,'2026-10-05T16:00Z']);
 await planChecks(e.db,[base,base,{...base,audience:'private',owner_id:e.owner},{...base,audience:'private',owner_id:second},{...base,context_fingerprint:'fourth-public-context'}]);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.check_window')).rows[0].n,4);
 let requests=0;await runDueChecks(e.db,{now:base.due_at,dispatchLimit:3,fetch:async()=>{requests++;return {...e.base,observed_at:base.due_at,id:randomUUID()}}});assert.equal(requests,3);
 assert.equal((await e.pg.query("SELECT count(*)::int n FROM basket_v1.check_window WHERE status='missed'")).rows[0].n,1);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.check_attempt')).rows[0].n,3);
 }finally{await e.pg.close()}
});
test('SQL control and budget stop source requests and operating loss prevents all dispatch',async()=>{
 for(const change of [{access:'denied'},{enabled:false},{remainingRequests:0},{stop:true}]){
 const e=await setup();try{await planChecks(e.db,[{local_variant_id:e.variant,policy_id:e.policy,due_at:e.base.observed_at,deadline_at:e.base.observed_at}]);if(change.stop)await setOperatingState(e.db,{owner:null});else await updateSourceState(e.db,{retailerId:e.retailer,...change});let requests=0;await runDueChecks(e.db,{now:e.base.observed_at,fetch:async()=>{requests++;return e.base}});assert.equal(requests,0);assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.check_attempt')).rows[0].n,0);
 }finally{await e.pg.close()}}
 assert.notEqual(contextFingerprint({audience:'private',owner_id:'a',context_fingerprint:'same'}),contextFingerprint({audience:'private',owner_id:'b',context_fingerprint:'same'}));
 const privateKey=contextFingerprint({audience:'private',owner_id:'a',context_fingerprint:'same'});assert.equal(contextFingerprint({audience:'private',owner_id:'a',context_fingerprint:privateKey}),privateKey);
});
test('SQL receipt identity rejects changed evidence and correction authority without repeating effects',async()=>{
 const e=await setup();try{
 const input={...e.base,id:'semantic-receipt'},seed=await ingestObservation(e.db,input);
 for(const patch of [{stock:'out_of_stock'},{method:'manual'},{supersedes:seed.id},{evidence_ref:'changed evidence'},{extractor_version:'changed extractor'},{variant:'M'},{variant_specific:false},{region:'CA'},{conflict:true},{expected_currency:'EUR'},{expected_region:'CA'},{quality_class:'low'},{confidence:'low'},{policy_id:randomUUID()},{scope:'private',owner_id:e.owner},{window_id:randomUUID()},{attempt_id:randomUUID()}]){
 await assert.rejects(ingestObservation(e.db,{...input,...patch}),/receipt conflict/);
 }
 await e.pg.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key) SELECT $2,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,'legacy-no-fingerprint' FROM basket_v1.observation WHERE id=$1`,[seed.id,randomUUID()]);
 await assert.rejects(ingestObservation(e.db,{...input,id:'legacy-no-fingerprint'}),/receipt conflict/);
 const replay=await ingestObservation(e.db,input,{now:'2026-10-05T17:00Z'});assert.equal(replay.id,seed.id);assert.equal(replay.replayed,true);
 const anomaly=await ingestObservation(e.db,{...e.base,id:'review-me',price_minor:1000,observed_at:'2026-10-05T17:00Z'});
 const correctionInput={observationId:anomaly.id,actorId:e.owner,price_minor:11000,reason:'independent synthetic corroboration',receipt_key:'correction-receipt'};
 const correction=await correctObservation(e.db,correctionInput,{now:'2026-10-05T17:00Z'});
 const second=await correctObservation(e.db,correctionInput,{now:'2026-10-05T18:00Z'});assert.equal(second.id,correction.id);assert.equal(second.replayed,true);
 await assert.rejects(correctObservation(e.db,{...correctionInput,reason:'different purported corroboration'},{now:'2026-10-05T18:00Z'}),/receipt conflict/);
 await assert.rejects(correctObservation(e.db,{...correctionInput,observationId:seed.id},{now:'2026-10-05T18:00Z'}),/Only qualified/);
 const otherOperator=randomUUID();await e.pg.query("INSERT INTO basket_v1.account VALUES($1,'synthetic','UTC','en-US',1,'active',$2)",[otherOperator,e.base.observed_at]);await e.pg.query("INSERT INTO basket_v1.operator_grant VALUES($1,'operator',NULL,$1)",[otherOperator]);
 await assert.rejects(correctObservation(e.db,{...correctionInput,actorId:otherOperator},{now:'2026-10-05T18:00Z'}),/receipt conflict/);
 await e.pg.query('DELETE FROM basket_v1.operator_grant WHERE actor_id=$1',[e.owner]);await assert.rejects(correctObservation(e.db,correctionInput,{now:'2026-10-05T18:00Z'}),/Operator authority/);
 assert.equal((await e.pg.query("SELECT count(*)::int n FROM basket_v1.audit_event WHERE action='observation.corrected'")).rows[0].n,1);
 assert.equal((await e.pg.query("SELECT count(*)::int n FROM basket_v1.observation WHERE supersedes=$1",[anomaly.id])).rows[0].n,1);
 }finally{await e.pg.close()}
});
