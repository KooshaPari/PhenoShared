// Private synthetic acquisition transport; never imported by production main.
import {randomUUID} from 'node:crypto';

export function createControlledCaptureAcquisition() {
 let routes=new Map();
 const calls=[];
 const policy={allowedHosts:['creator.test','merchant.test','blocked.test'],permittedUse:'capture_resolution',
  context:{region:'US',audience:'public'},maxHops:4,timeoutMs:100};
 const controller={calls,configure(input) {
  routes=new Map();
  const source=new URL(input.url);
  if(!policy.allowedHosts.includes(source.hostname)||source.protocol!=='https:')throw Error('Only declared synthetic capture hosts permitted');
  if(input.resolved_url) {
   const resolved=new URL(input.resolved_url);
   if(!policy.allowedHosts.includes(resolved.hostname)||resolved.protocol!=='https:')throw Error('Only declared synthetic redirect hosts permitted');
   routes.set(source.href,{status:302,location:resolved.href});routes.set(resolved.href,{status:200});
  } else {
   const status=input.source_response===undefined?404:Number(input.source_response);
   if(!Number.isInteger(status)||status<100||status>599)throw Error('Invalid synthetic source response');
   routes.set(source.href,{status});
  }
 },port:{policy,acquire:async request=>{
  if(request.redirect!=='manual'||request.signal.aborted)throw Error('Invalid synthetic acquisition controls');
  calls.push({url:request.url,selection:structuredClone(request.selection),context:structuredClone(request.context)});
  const response=routes.get(request.url);if(!response)throw Error('Synthetic capture route unavailable');
  return structuredClone(response);
 }}};
 return controller;
}
export async function captureAction(env,state,action,p) {
 if(action==='capture') {
  if(!env.captureAcquisition)return null;
  env.captureAcquisition.configure(p);
  const selection={quantity:1};if(p.selected_variant!==undefined)selection.retailer_variant_key=p.selected_variant;
  const response=await env.request(p.actor,'POST','/captures/resolve',
   {source_url:p.url,source_type:'unknown_wrapper',channel:'paste',selection,manual_title:p.title??null},
   {'Idempotency-Key':p.idempotency_key||randomUUID()});
  state.last=response;if(response.body?.id)state.captureId=response.body.id;
  return response;
 }
 if(action==='inspect'&&p.kind==='captures') {
  if(!state.captureId)return {latest:null};
  const row=(await env.pg.query('SELECT * FROM basket_v1.capture WHERE id=$1',[state.captureId])).rows[0];
  if(!row)return {latest:null};
  const original=env.encryption.open(row.original_url_ciphertext,'capture:'+row.owner_id+':'+row.id);
  // Capture resolution never bypasses observation qualification. Any price must
  // originate in the actual accepted same-variant history, not a fixture URL.
  const accepted=row.local_variant_id?(await env.pg.query(`SELECT price_minor FROM basket_v1.observation
   WHERE local_variant_id=$1 AND decision='accepted' AND audience='public'
   ORDER BY observed_at DESC,received_at DESC LIMIT 1`,[row.local_variant_id])).rows[0]:null;
  return {latest:{preserved:Boolean(row.id&&row.original_url_ciphertext&&row.selected_variant),
   original_url:original,canonical_url:row.resolved_canonical_url??null,
   selection:row.selected_variant,tracking:row.status==='resolved'?'confirmed':row.status,
   accepted_price:accepted?.price_minor===undefined?null:Number(accepted.price_minor)}};
 }
 return null;
}
