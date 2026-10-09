import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '../core/node_modules/@electric-sql/pglite/dist/index.js';
import {planChecks,claimDueChecks,startSourceAttempt,completeSourceAttempt,failSourceAttempt,recoverExpiredSourceLeases,runDueChecks,updateSourceState,setOperatingState,SourceLeaseError} from './source.mjs';
async function setup(){
 const pg=new PGlite();await pg.waitReady;
 const foundation=await readFile(new URL('../../specification/db/v1/001_foundation.reference.sql',import.meta.url),'utf8');await pg.exec(foundation);
 const migration=await readFile(new URL('../../db/migrations/007_source_worker.sql',import.meta.url),'utf8');await pg.exec(migration);
 await pg.exec('CREATE ROLE basket_api NOLOGIN NOSUPERUSER NOBYPASSRLS');
 await pg.exec(await readFile(new URL('../../db/migrations/011_watch_source_projection.sql',import.meta.url),'utf8'));
 await pg.exec('GRANT SELECT,INSERT,UPDATE ON basket_v1.watch_source_context TO basket_source_worker');
 await pg.exec(await readFile(new URL('../../db/migrations/016_source_leases.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../db/migrations/018_source_privacy_fence.sql',import.meta.url),'utf8'));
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
const at=ms=>new Date(Date.parse('2026-10-05T16:00Z')+ms).toISOString();
async function window(e,extra={}){return (await planChecks(e.db,[{local_variant_id:e.variant,policy_id:e.policy,due_at:at(0),deadline_at:at(3600000),...extra}]))[0]}
const claim=e=>claimDueChecks(e.db,{now:at(0),workerId:'isolated-source-process',leaseMs:1000});
test('SQL claims reserve once and fence a second worker without duplicate transport',async()=>{
 const e=await setup();try{await window(e);
 const results=await Promise.all([claim(e),claimDueChecks(e.db,{now:at(0),workerId:'second-worker',leaseMs:1000})]);assert.equal(results.flat().length,1);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.check_attempt')).rows[0].n,1);assert.equal((await e.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime')).rows[0].remaining_requests,99);
 assert.equal((await e.pg.query('SELECT phase,dispatched_at FROM basket_v1.check_attempt')).rows[0].phase,'reserved');
 }finally{await e.pg.close()}
});
test('Reserved process loss safely reclaims, refunds once and fences the old generation',async()=>{
 const e=await setup();try{await window(e);const [old]=await claim(e);
 assert.equal((await recoverExpiredSourceLeases(e.db,{now:at(1001)}))[0].state,'due');assert.equal((await recoverExpiredSourceLeases(e.db,{now:at(1002)})).length,0);
 assert.equal((await e.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime')).rows[0].remaining_requests,100);
 const [current]=await claimDueChecks(e.db,{now:at(1002),workerId:'replacement-worker',leaseMs:1000});assert.notEqual(current.lease_token,old.lease_token);
 await assert.rejects(startSourceAttempt(e.db,old,{now:at(1003)}),SourceLeaseError);assert.equal(await startSourceAttempt(e.db,current,{now:at(1003)}),true);
 const observation=await completeSourceAttempt(e.db,current,{...e.base,observed_at:at(1003)},{now:at(1003)});assert.equal(observation.decision,'accepted');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,1);
 }finally{await e.pg.close()}
});
test('Started process loss is durable unknown and cannot submit or complete again',async()=>{
 const e=await setup();try{await window(e);const [lease]=await claim(e);await startSourceAttempt(e.db,lease,{now:at(1)});
 assert.equal((await recoverExpiredSourceLeases(e.db,{now:at(1001)}))[0].state,'unknown');assert.equal((await claimDueChecks(e.db,{now:at(1002),workerId:'replacement',leaseMs:1000})).length,0);
 await assert.rejects(completeSourceAttempt(e.db,lease,e.base,{now:at(1002)}),SourceLeaseError);
 const a=(await e.pg.query('SELECT phase,result FROM basket_v1.check_attempt')).rows[0];assert.equal(a.phase,'unknown');assert.equal(a.result,'unknown');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}
});
test('Current policy, funding, source and budget loss cancel reserved dispatch',async()=>{
 for(const stop of ['source','policy','budget','funding','owner']){const e=await setup();try{await window(e);const [lease]=await claim(e);
 if(stop==='source')await updateSourceState(e.db,{retailerId:e.retailer,enabled:false});if(stop==='policy')await updateSourceState(e.db,{retailerId:e.retailer,access:'denied'});if(stop==='budget')await updateSourceState(e.db,{retailerId:e.retailer,remainingRequests:0});if(stop==='funding')await setOperatingState(e.db,{state:'funding_stopped'});if(stop==='owner')await e.pg.query("UPDATE basket_v1.account SET state='deleted' WHERE id=$1",[e.owner]);
 assert.equal(await startSourceAttempt(e.db,lease,{now:at(1)}),false);assert.equal((await e.pg.query('SELECT dispatched_at FROM basket_v1.check_attempt')).rows[0].dispatched_at,null);
 if(stop==='budget')assert.equal((await e.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime')).rows[0].remaining_requests,0);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}}
});
test('Atomic acquisition completion rolls back effects then acknowledgement replay writes once',async()=>{
 const e=await setup();try{await window(e);const [lease]=await claim(e);await startSourceAttempt(e.db,lease,{now:at(1)});
 const input={...e.base,observed_at:at(2)};
 await assert.rejects(completeSourceAttempt(e.db,lease,input,{now:at(2),onAccepted:()=>{throw Error('crash before shared commit')}}),/shared commit/);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);assert.equal((await e.pg.query('SELECT phase FROM basket_v1.check_attempt')).rows[0].phase,'started');
 let effects=0;const first=await completeSourceAttempt(e.db,lease,input,{now:at(3),onAccepted:()=>effects++});const second=await completeSourceAttempt(e.db,lease,input,{now:at(4),onAccepted:()=>effects++});assert.equal(second.id,first.id);assert.equal(second.replayed,true);assert.equal(effects,1);
 await assert.rejects(completeSourceAttempt(e.db,lease,{...input,stock:'out_of_stock'},{now:at(4)}),/receipt conflict/);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,1);
 }finally{await e.pg.close()}
});
test('Explicit safe retries obey backoff, attempt cap and preserve unknown receipts',async()=>{
 const e=await setup();try{await window(e,{retry_safe:true,max_attempts:2});let calls=0;
 const fetch=async()=>{calls++;throw Error('lost source reply')};await runDueChecks(e.db,{now:at(0),fetch});assert.equal(calls,1);
 await runDueChecks(e.db,{now:at(999),fetch});assert.equal(calls,1);await runDueChecks(e.db,{now:at(1000),fetch});assert.equal(calls,2);await runDueChecks(e.db,{now:at(99999),fetch});assert.equal(calls,2);
 assert.equal((await e.pg.query("SELECT count(*)::int n FROM basket_v1.check_attempt WHERE result='unknown'")).rows[0].n,2);assert.equal((await e.pg.query('SELECT blocked_reason FROM basket_v1.check_window')).rows[0].blocked_reason,'retry_exhausted');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}
});
test('Hanging transport times out with unknown outcome and cannot create a late observation',async()=>{
 const e=await setup();try{await window(e);let resolveLate,aborted=false;
 await runDueChecks(e.db,{now:at(0),leaseMs:1000,fetchTimeoutMs:5,fetch:async(lease,{signal})=>{signal.addEventListener('abort',()=>aborted=true);return new Promise(resolve=>resolveLate=resolve)}});assert.equal(aborted,true);
 resolveLate(e.base);await Promise.resolve();assert.equal((await e.pg.query('SELECT result FROM basket_v1.check_attempt')).rows[0].result,'unknown');assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}
});
test('Revoked authority after dispatch fences completion without manufacturing evidence',async()=>{
 for(const stop of ['method','budget','funding']){const e=await setup();try{
 await window(e);const [lease]=await claim(e);await startSourceAttempt(e.db,lease,{now:at(1)});
 if(stop==='method')await e.pg.query("UPDATE basket_v1.source_policy SET methods='[\"other_controlled_method\"]' WHERE id=$1",[e.policy]);
 if(stop==='budget')await updateSourceState(e.db,{retailerId:e.retailer,remainingRequests:0});
 if(stop==='funding')await setOperatingState(e.db,{state:'funding_stopped'});
 await assert.rejects(completeSourceAttempt(e.db,lease,e.base,{now:at(2)}),SourceLeaseError);
 await failSourceAttempt(e.db,lease,{now:at(2)});
 assert.equal((await e.pg.query('SELECT result FROM basket_v1.check_attempt')).rows[0].result,'unknown');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}}
});
test('Known failure acknowledgement cannot be turned into acquired source evidence',async()=>{
 const e=await setup();try{await window(e);const [lease]=await claim(e);await startSourceAttempt(e.db,lease,{now:at(1)});
 await failSourceAttempt(e.db,lease,{now:at(2),knownFailure:true});
 await assert.rejects(completeSourceAttempt(e.db,lease,e.base,{now:at(3)}),SourceLeaseError);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 assert.equal((await e.pg.query('SELECT status FROM basket_v1.check_window')).rows[0].status,'failed');
 }finally{await e.pg.close()}
});
test('Recovery retains missed denominator and quarantines unqualified legacy leases',async()=>{
 const e=await setup();try{await window(e,{deadline_at:at(500)});await claim(e);
 assert.equal((await recoverExpiredSourceLeases(e.db,{now:at(1001)}))[0].state,'missed');
 const [legacy]=await planChecks(e.db,[{local_variant_id:e.variant,policy_id:e.policy,context_fingerprint:'legacy-context',due_at:at(0),deadline_at:at(3600000)}]);
 await e.pg.query("UPDATE basket_v1.check_window SET status='leased' WHERE id=$1",[legacy.id]);
 assert.equal((await recoverExpiredSourceLeases(e.db,{now:at(1002)}))[0].state,'blocked');
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.check_window')).rows[0].n,2);
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}
});
test('Window deadline fences reserved dispatch and started completion before lease expiry',async()=>{
 for(const phase of ['reserved','started']){const e=await setup();try{
 await window(e,{deadline_at:at(500)});const [lease]=await claim(e);
 if(phase==='started'){await startSourceAttempt(e.db,lease,{now:at(1)});await assert.rejects(completeSourceAttempt(e.db,lease,{...e.base,observed_at:at(600)},{now:at(600)}),SourceLeaseError);}
 else {assert.equal(await startSourceAttempt(e.db,lease,{now:at(600)}),false);assert.equal((await e.pg.query('SELECT status FROM basket_v1.check_window')).rows[0].status,'missed');assert.equal((await e.pg.query('SELECT remaining_requests FROM basket_v1.source_runtime')).rows[0].remaining_requests,100);}
 assert.equal((await e.pg.query('SELECT count(*)::int n FROM basket_v1.observation')).rows[0].n,0);
 }finally{await e.pg.close()}}
});
