import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from './support.mjs';
import {sourceAction} from './driver-source.mjs';
import {alertAction,createProvider} from './driver-alerts.mjs';
import {walletAction} from './driver-wallet.mjs';
import {outboundAction,syntheticOutboundPolicy} from './driver-outbound.mjs';
import {salesAction} from './driver-sales.mjs';
import {captureAction} from './driver-capture.mjs';
export function createDispatcher({environmentFactory=testEnvironment,extraHelpers=[],options={captureResolution:true,ports:{outboundPolicy:syntheticOutboundPolicy()}},resetResult={}}={}) {
let env,last,state;
async function dispatch(action,p) {
  if(action==='reset') {
    if(p.fixture?.data_class!=='synthetic_test_only')throw new Error('Only the synthetic fixture is permitted');
    const previous=env;
    if(previous)await previous.close(true);
    env=await environmentFactory(p.fixture,previous,{workers:true,walletVault:true,...options});
    for(const [actor,retailers]of Object.entries(p.fixture.followed||{}))for(const retailer of retailers)await env.pg.query("INSERT INTO basket_v1.retailer_follow(owner_id,retailer_id,following,sale_delivery,membership_declared,version) VALUES($1,$2,true,'digest',false,1) ON CONFLICT DO NOTHING",[env.id(actor),env.id(retailer)]);
    state={fixture:p.fixture,now:p.fixture.clock,provider:createProvider(),quietHoursActive:false};
    return {isolated_test_environment:true,external_payments_enabled:false,database_kind:'PGlite embedded PostgreSQL; native role connections unqualified',...resetResult};
  }
  if(!env)return null;
  if(action==='reveal'){
    const row=(await env.pg.query('SELECT version FROM basket_v1.wallet_item WHERE id=$1',[env.id(p.wallet)])).rows[0];
    const result=last=await env.request(p.actor,'POST','/wallet/@'+p.wallet+'/reveal',{expected_version:Number(row?.version||1),action:p.action||'reveal'},{'Idempotency-Key':randomUUID()},{responseHeaders:true});
    return {...result,code:result.body?.code??null};
  }
  if(action==='set_lifecycle'||action==='delete_watch'){
    const row=(await env.pg.query('SELECT owner_id,version FROM basket_v1.watch WHERE id=$1',[env.id(p.watch)])).rows[0];
    const actor=p.actor||[...env.ids].find(([,id])=>id===row.owner_id)?.[0];
    return last=await env.request(actor,action==='delete_watch'?'DELETE':'PATCH','/watches/@'+p.watch,{expected_version:Number(row.version),...(action==='set_lifecycle'?{lifecycle:p.state}:{})},{'Idempotency-Key':randomUUID()});
  }
  if(action==='inspect'&&p.kind==='audit'){
    const corrections=await sourceAction(env,state,action,p);
    const rows=(await env.pg.query("SELECT * FROM basket_v1.audit_event WHERE action IN ('wallet.secret.reveal','wallet.secret.copy')")).rows;
    const codes=state.fixture.wallet.filter(w=>w.code).map(w=>w.code);
    return {...corrections,secret_reveals:rows.length,logged_secret_values:codes.filter(code=>JSON.stringify(rows).includes(code))};
  }
  if(action==='clear_baseline')return alertAction(env,state,action,p);
  for(const helper of [...extraHelpers,captureAction,sourceAction,salesAction,outboundAction,alertAction,walletAction]){
    const result=await helper(env,state,action,p);
    if(result!==null){if(state.last)last=state.last;return result;}
  }
  if(action==='request')return last=await env.request(p.actor,p.method,p.path,p.body,p.headers);
  if(action==='revoke_session')return last=await env.request(p.actor,'DELETE','/session');
  if(action==='command' && p.operation==='watch.note')return last=await env.request(p.actor,'PATCH','/watches/@'+p.watch,
    {expected_version:p.expected_version,notes:p.notes},{'Idempotency-Key':p.idempotency_key||randomUUID()});
  if(action==='project_response' && p.projection==='watch_aliases') {
    const aliasById=new Map([...env.ids].map(([a,id])=>[id,a]));
    return {items:last.body.items.map(w=>aliasById.get(w.id))};
  }
  if(action==='project_response' && p.projection==='wallet_secret_fields') {
    const plaintext_codes=[],ciphertexts=[];
    // Derive projection from actual last HTTP response, not vault storage.
    function scan(value,key='') {
      if(['code','plaintext_code','plaintext_codes'].includes(key) && value!==null)plaintext_codes.push(value);
      if(/ciphertext/i.test(key) && value!==null)ciphertexts.push(value);
      if(value && typeof value==='object')for(const [k,v] of Object.entries(value))scan(v,k);
    }
    scan(last?.body);return {plaintext_codes,ciphertexts};
  }
  if(action==='inspect' && p.kind==='wallet') {
    const rows=(await env.pg.query('SELECT id,amount_minor,status,version,reminder_schedule_revision FROM basket_v1.wallet_item')).rows;
    const out={};for(const [alias,id]of env.ids){const row=rows.find(r=>r.id===id);if(row)out[alias]={amount_minor:row.amount_minor===null?null:Number(row.amount_minor),status:row.status,version:Number(row.version),schedule_revision:Number(row.reminder_schedule_revision)};}
    return out;
  }
  if(action==='inspect' && p.kind==='database') {
    const counts=(await env.pg.query(`SELECT (SELECT count(*) FROM basket_v1.capture) AS captures,
      (SELECT count(*) FROM basket_v1.audit_event WHERE action='watch.note') AS notes`)).rows[0];
    return {captures_created:Number(counts.captures)-2,watch_note_mutations:Number(counts.notes)};
  }
  if(action==='inspect' && p.kind==='watches') {
    const rows=(await env.pg.query('SELECT id,notes,version FROM basket_v1.watch')).rows;
    const out={};for(const [a,id]of env.ids) {const r=rows.find(r=>r.id===id);if(r)out[a]={notes:r.notes,version:Number(r.version)};}
    return out;
  }
  if(action==='inspect' && p.kind==='sources') {
    const rows=(await env.pg.query('SELECT p.id,r.price_stock_status FROM basket_v1.source_policy p JOIN basket_v1.retailer r ON p.retailer_id=r.id')).rows;
    const out={};for(const [a,id]of env.ids){const r=rows.find(r=>r.id===id);if(r)out[a]={enabled:r.price_stock_status==='supported'};}
    return out;
  }
  return null;
}
return {dispatch,async close(){if(env)await env.close();}};
}
export async function runDriver(driver) {
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
try {
  for await(const line of input) {
    let seq;
    try {
      const r=JSON.parse(line);seq=r.seq;
      if(r.protocol!=='SH-DRIVER-1'||!Number.isInteger(seq))throw new Error('Invalid protocol');
      const result=await driver.dispatch(r.action,r.params);
      console.log(JSON.stringify(result===null?{seq,status:'NOT_IMPLEMENTED'}:{seq,status:'OK',result}));
    } catch(e) {console.error(e.message);console.log(JSON.stringify({seq,status:'ERROR',error:'Driver execution failed'}));}
  }
} finally {await driver.close();}
}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1])await runDriver(createDispatcher());

