// Private test harness. Never imported by src/main.mjs or deployed with Drop.
import { PGlite } from '@electric-sql/pglite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encryptionAdapter } from '../src/adapters/encryption.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { bootstrap, assertRuntimeRole } from '../src/database.mjs';
import { bootstrapWorkers, assertWorkerRole } from '../../worker/database.mjs';
import { createCoreServer, tokenHash } from '../src/service.mjs';
import { createControlledCaptureAcquisition } from './driver-capture.mjs';
export async function testEnvironment(fixture,reuse,options={}) {
  const external=Boolean(options.database);
  const directory=external?null:(reuse?.directory||await mkdtemp(join(tmpdir(),'shopping-home-synthetic-')));
  const pg=options.database||reuse?.pg||new PGlite(directory);
  await pg.waitReady;
  // The driver owns this fresh temporary database. Reusing the WASM engine
  // avoids a cold start per scenario; all persisted synthetic state is removed.
  if(reuse)await pg.exec('DROP SCHEMA basket_v1 CASCADE; DROP ROLE basket_api;');
  const admin={query:async(sql,args)=>args?.length ? pg.query(sql,args) : (await pg.exec(sql)).at(-1)};
  await bootstrap(admin);
  if(options.workers)await bootstrapWorkers(admin);
  const ids=new Map(), tokens=new Map();
  const encryption=encryptionAdapter(randomBytes(32),'synthetic-fixture-key');
  const id=alias=>{if(!ids.has(alias))ids.set(alias,randomUUID());return ids.get(alias)};
  for (const actor of fixture.actors.filter(x=>x!=='anonymous')) {
    const token=randomBytes(32).toString('base64url'); tokens.set(actor,token);
    await pg.query(`INSERT INTO basket_v1.account(id,email_ciphertext,timezone,state,created_at)
      VALUES($1,$2,'America/Los_Angeles','active',$3)`,[id(actor),Buffer.from('SYNTHETIC-NO-EMAIL'),fixture.clock]);
    await pg.query(`INSERT INTO basket_v1.app_session(token_hash,owner_id,audience,expires_at)
      VALUES($1,$2,'shopping-home-core',statement_timestamp()+interval '1 day')`,[tokenHash(token),id(actor)]);
  }
  if(options.workers && fixture.actors.includes('operator'))await pg.query("INSERT INTO basket_v1.operator_grant(actor_id,role,granted_by) VALUES($1,'operator',$1)",[id('operator')]);
  for (const source of fixture.sources) {
    await pg.query(`INSERT INTO basket_v1.retailer(id,name,candidate_domains,price_stock_status,sale_status,version)
      VALUES($1,$2,'[]','supported','unassessed',1)`,[id(source.retailer),source.retailer]);
    await pg.query(`INSERT INTO basket_v1.source_policy(id,retailer_id,version,methods,permitted_uses,retention_days,authority_ref)
      VALUES($1,$2,1,'["test_fixture"]','["isolated_test"]',1,'FA-0.1.0 synthetic fixture')`,[id(source.id),id(source.retailer)]);
  }
  if(options.workers){
    await pg.query("INSERT INTO basket_v1.source_runtime(retailer_id) SELECT id FROM basket_v1.retailer");
    await pg.query("UPDATE basket_v1.source_runtime SET enabled=true,access='allowed_test_only',remaining_requests=100,state='ready'");
    await pg.query("UPDATE basket_v1.worker_operating_state SET state='running',owner_id=$1",[id(fixture.actors.includes('operator')?'operator':fixture.actors.find(a=>a!=='anonymous'))]);
  }
  for (const [i,w] of fixture.watches.entries()) {
    const source=fixture.sources[i], retailer=id(source.retailer), product=id('product-'+w.alias),variant=id(w.variant),capture=id('capture-'+w.alias);
    const selection={quantity:1,retailer_variant_key:w.variant};
    await pg.query(`INSERT INTO basket_v1.retailer_product(id,retailer_id,retailer_product_key,canonical_url,title,version)
      VALUES($1,$2,$3,'https://merchant.test/synthetic',$3,1)`,[product,retailer,'product-'+w.alias]);
    await pg.query(`INSERT INTO basket_v1.retailer_variant(id,retailer_id,product_id,normalized_variant_key,raw_selection,normalized_selection,version)
      VALUES($1,$2,$3,$4,$5,$5,1)`,[variant,retailer,product,w.variant,selection]);
    await pg.query(`INSERT INTO basket_v1.capture(id,owner_id,original_url_ciphertext,source_type,status,selected_variant,local_variant_id,manual_title,version,created_at)
      VALUES($1,$2,$3,'retailer','resolved',$4,$5,$6,1,$7)`,[capture,id(w.owner),encryption.seal('https://merchant.test/synthetic','capture:'+id(w.owner)+':'+capture),selection,variant,w.alias,fixture.clock]);
    const rule={events:[...(w.any_drop?['any_drop']:['target']),...(w.restock?['restock']:[])],currency:w.currency,target_minor:w.any_drop?null:10000,delivery:'immediate',restock_enabled:w.restock||false};
    await pg.query(`INSERT INTO basket_v1.watch(id,owner_id,capture_id,local_variant_id,rule,rule_version,lifecycle,tracking,currency,notes,version,created_at)
      VALUES($1,$2,$3,$4,$5,1,'active',$6,$7,$8,$9,$10)`,[id(w.alias),id(w.owner),capture,variant,rule,w.tracking,w.currency,w.notes||null,w.version,fixture.clock]);
    await pg.query(`INSERT INTO basket_v1.observation(id,local_variant_id,observed_at,received_at,price_minor,currency,stock,method,quality_class,decision,variant_confirmed,context_fingerprint,extractor_version,policy_id,audience,evidence_ref,receipt_key,region)
      VALUES($1,$2,$3,$3,$4,$5,$6,'test_fixture','high','accepted',true,'synthetic-context','fixture-FA-0.1.0',$7,'public','synthetic-fixture',$8,'US')`,[id('seed-'+w.alias),variant,w.accepted_at,w.price_minor,w.currency,w.stock,id(source.id),w.alias+'-seed']);
  }
  if(options.workers)for(const w of fixture.watches){
    await pg.query(`INSERT INTO basket_v1.watch_source_context(watch_id,owner_id,local_variant_id,context_fingerprint,audience,region,currency) VALUES($1,$2,$3,'synthetic-context','public','US',$4)`,[id(w.alias),id(w.owner),id(w.variant),w.currency]);
    await pg.query('UPDATE basket_v1.watch SET baseline_minor=$2,alert_floor_minor=$2 WHERE id=$1',[id(w.alias),w.price_minor]);
    await pg.query('INSERT INTO basket_v1.source_health(local_variant_id,last_accepted_observation,last_success_at,version) VALUES($1,$2,$3,1)',[id(w.variant),id('seed-'+w.alias),w.accepted_at]);
    await pg.query("INSERT INTO basket_v1.alert_evaluation_state(watch_id,context_fingerprint,observation_id,stock,observed_at,baseline_minor,floor_minor) VALUES($1,'synthetic-context',$2,$3,$4,$5,$5)",[id(w.alias),id('seed-'+w.alias),w.stock,w.accepted_at,w.price_minor]);
  }
  for (const item of fixture.wallet||[]) {
    const terms={original_text:'',minimum_spend:null,exclusions:[],stackability:'unknown',channel:'unknown',redemption_notes:''};
    await pg.query(`INSERT INTO basket_v1.wallet_item
      (id,owner_id,retailer_id,kind,primary_value,amount_minor,currency,percent_bps,has_code,
       expiry_precision,expiry_instant,expiry_date,expiry_timezone,timezone_assumed,terms,status,source,value_origin,
       reminder_days,muted,version,reminder_schedule_revision,created_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,NULL,$8,$9,NULL,$10,$11,false,$12,$13,'user_entered',$14,$15,false,1,$16,$17)`,
      [id(item.alias),id(item.owner),id(fixture.sources[0].retailer),item.code?'dollar_coupon':'promotional_credit',
       item.code?'code':'amount',item.amount_minor??null,item.currency??null,Boolean(item.code),
       item.expiry_date?'date':'unknown',item.expiry_date??null,item.timezone??null,terms,item.status||'active',
       item.value_origin||'unknown',JSON.stringify(item.windows||[]),item.schedule_revision||1,fixture.clock]);
    if(item.code)await pg.query(`INSERT INTO basket_v1.wallet_secret
      (wallet_item_id,owner_id,ciphertext,kms_key_version,masked_suffix,version) VALUES($1,$2,$3,'synthetic-fixture-key',NULL,1)`,
      [id(item.alias),id(item.owner),encryption.seal(item.code,'wallet:'+id(item.owner)+':'+id(item.alias))]);
  }
  const adapter=options.apiAdapter||{transaction:fn=>pg.transaction(async tx=>{
    await tx.query('SET LOCAL ROLE basket_api');
    await assertRuntimeRole(tx);
    return fn(tx);
  })};
  const workerAdapter=options.workers?(options.workerAdapter||{transaction:fn=>pg.transaction(async tx=>{
    await tx.query('SET LOCAL ROLE basket_worker');
    await assertWorkerRole(tx);
    return fn(tx);
  })}):null;
  const captureAcquisition=options.captureResolution?createControlledCaptureAcquisition():null;
  const server=createCoreServer(adapter,{encryption,walletVault:Boolean(options.walletVault),...(captureAcquisition?{captureResolution:captureAcquisition.port}:{}),...(options.ports||{})});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  async function request(actor,method,path,body=null,headers={},options={}) {
    path=path.replace(/@([a-z0-9-]+)/g,(_,alias)=>id(alias));
    const h={...headers}; if(actor!=='anonymous')h.Authorization='Bearer '+tokens.get(actor);
    if(body!==null)h['Content-Type']='application/json';
    const r=await fetch(origin+path,{method,headers:h,body:body===null?undefined:JSON.stringify(body)});
    // Opt-in transport metadata is distinct from the replayable service result.
    return {status:r.status,...(options.responseHeaders?{headers:Object.fromEntries(r.headers)}:{}),body:r.status===204?null:await r.json()};
  }
  return {pg,admin,adapter,workerAdapter,captureAcquisition,encryption,server,origin,ids,tokens,id,request,directory,
    async close(preserveDatabase=false){await new Promise(r=>server.close(r));if(!preserveDatabase && !external){await pg.close();await rm(directory,{recursive:true,force:true});}}
  };
}

