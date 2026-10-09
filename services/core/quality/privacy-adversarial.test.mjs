// Embedded cross-module counterexamples; native restore evidence is separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {testEnvironment} from '../tests/support.mjs';
import {bootstrapPrivacyLedger,createPostgresPrivacyLedger} from '../../worker/privacy-ledger.mjs';
import {processAccountDeletion,applyAccountTombstones,accountSubjectRef} from '../../worker/privacy.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url),'utf8'));
async function setup(){const env=await testEnvironment(fixture,undefined,{workers:true,walletVault:true});const pg=new PGlite();await pg.waitReady;await bootstrapPrivacyLedger({query:async(sql,args)=>args?.length?pg.query(sql,args):(await pg.exec(sql)).at(-1)});const ledger=createPostgresPrivacyLedger({transaction:fn=>pg.transaction(fn)},{integrityKey:randomBytes(32)});return {env,pg,ledger,async close(){await env.close();await pg.close();}};}
test('privacy worker and ledger fail closed without authority; purge removes private sales and secrets',async()=>{
 const {env,pg,ledger,close}=await setup();
 try{
  for(const role of ['basket_api','basket_worker'])await assert.rejects(env.pg.transaction(async tx=>{await tx.query('SET LOCAL ROLE '+role);await tx.query('SELECT * FROM basket_v1.privacy_restore_accounts()');}),e=>e.code==='42501');
  const offer=randomUUID(),assertion=randomUUID(),owner=env.id('alice');
  await env.pg.query(`INSERT INTO basket_v1.retailer_offer(id,retailer_id,logical_event_key,title,original_terms,regions,attribution_effect,destination_ref,last_verified_at,state,audience,owner_id,region,context_fingerprint) VALUES($1,$2,'private-qa','Private fixture','Private fixture terms','["US"]','unknown','fixture',now(),'active','private',$3,'US','private-qa')`,[offer,env.id('retailer-a'),owner]);
  await env.pg.query(`INSERT INTO basket_v1.offer_source_assertion(id,retailer_offer_id,source_id,source_offer_id,source_revision,policy_id,payload) VALUES($1,$2,'private-qa','fixture','1',$3,'{"synthetic_private":true}')`,[assertion,offer,env.id('source-a')]);
  const response=await env.request('alice','DELETE','/me',null,{'If-Match':'"1"','Idempotency-Key':'qa-account-delete'});assert.equal(response.status,202);
  const unavailable={append:async()=>{throw Error('ledger unavailable');},find:async()=>null};
  await assert.rejects(processAccountDeletion(env.pg,{operationId:response.body.id,ledger:unavailable}),/ledger unavailable/);
  assert.equal(Number((await env.pg.query('SELECT count(*) AS n FROM basket_v1.wallet_secret WHERE owner_id=$1',[owner])).rows[0].n)>0,true,'failure cannot silently claim purge');
  assert.equal((await env.request('alice','GET','/watches')).status,401,'delete intent revokes access before unavailable-ledger retry');
  assert.equal((await processAccountDeletion(env.pg,{operationId:response.body.id,ledger})).state,'purged');
  for(const [table,key,id]of [['wallet_secret','owner_id',owner],['watch','owner_id',owner],['retailer_offer','owner_id',owner],['offer_source_assertion','id',assertion],['command_receipt','owner_id',owner],['app_session','owner_id',owner]])assert.equal(Number((await env.pg.query('SELECT count(*) AS n FROM basket_v1.'+table+' WHERE '+key+'=$1',[id])).rows[0].n),0,table);
  assert.equal((await env.request('bob','GET','/watches')).status,200);
  assert.equal((await processAccountDeletion(env.pg,{operationId:response.body.id,ledger})).state,'purged','worker replay is idempotent');
  for(const sql of ['DELETE FROM basket_privacy.account_exclusion','UPDATE basket_privacy.account_exclusion SET auth_tag=repeat(\'0\',64)','TRUNCATE basket_privacy.account_exclusion'])await assert.rejects(pg.transaction(async tx=>{await tx.query('SET LOCAL ROLE basket_privacy_ledger');await tx.query(sql);}),e=>e.code==='42501');
  const rows=await ledger.list();assert.equal(rows.length,1);assert.equal(rows[0].subject_ref,accountSubjectRef(owner));
  await assert.rejects(ledger.append({...rows[0],operation_id:randomUUID()}),/identity conflict/);
  const wrongKey=createPostgresPrivacyLedger({transaction:fn=>pg.transaction(fn)},{integrityKey:randomBytes(32)});
  await assert.rejects(wrongKey.list(),/integrity failure/);
  await assert.rejects(applyAccountTombstones({transaction:async()=>{throw Error('must not reach restored database');}},{ledger:wrongKey}),/integrity failure/);
  await env.pg.query('ALTER ROLE basket_privacy_worker CREATEROLE');
  try{await assert.rejects(processAccountDeletion(env.pg,{operationId:response.body.id,ledger}),/Unsafe privacy worker role/);}
  finally{await env.pg.query('ALTER ROLE basket_privacy_worker NOCREATEROLE');}
  let touched=false;await assert.rejects(applyAccountTombstones({transaction:async()=>{touched=true;}},{ledger:{list:async()=>{throw Error('ledger unavailable');}}}),/ledger unavailable/);assert.equal(touched,false,'restore cannot expose DB before complete ledger verification');
 }finally{await close();}
});

test('ledger bootstrap refuses an unsafe preexisting privileged role',async()=>{
 const db=new PGlite();await db.waitReady;
 const admin={query:async(sql,args)=>args?.length?db.query(sql,args):(await db.exec(sql)).at(-1)};
 try{await db.exec('CREATE ROLE basket_privacy_ledger NOLOGIN SUPERUSER');await assert.rejects(bootstrapPrivacyLedger(admin),/Unsafe existing privacy ledger role/);}
 finally{await db.close();}
});
