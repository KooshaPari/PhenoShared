// Private protocol normalization. All mutations call the actual owner-authenticated API.
import {randomUUID} from 'node:crypto';
export function syntheticOutboundPolicy() {
 return {permittedUse:'outbound_handoff',allowedHosts:['merchant.test','creator.test','portal.test'],
  disclosureVersion:'direct-v1',authorityRef:'isolated-synthetic-handoff-v1',ttlSeconds:60};
}
export async function outboundAction(env,state,action,p) {
 if(action==='outbound') {
  const row=(await env.pg.query('SELECT id,version FROM basket_v1.watch WHERE id=$1',[env.id(p.watch)])).rows[0];
  if(!row)throw Error('Synthetic watch unavailable');
  const chosen={'original-creator':'source_creator','original-portal':'source_creator',source_creator:'source_creator',retailer:'retailer',basket_affiliate:'basket_affiliate'}[p.chosen_route];
  if(!chosen)return null;
  // A fixture field cannot enable a production affiliate capability.
  const policy=env.outboundPolicy||syntheticOutboundPolicy();
  const result=await env.request(p.actor,'POST','/outbound-links',{
   watch_id:row.id,offer_id:null,alert_id:null,expected_version:p.expected_version??Number(row.version),
   disclosure_version:policy.disclosureVersion,user_gesture_id:p.user_gesture_id||randomUUID(),
   chosen_route:chosen,current_benefit_ref:p.current_benefit_ref??null},
   {'Idempotency-Key':p.idempotency_key||randomUUID()});
  state.last=result;if(result.body?.id)state.outboundId=result.body.id;
  return result;
 }
 if(action==='inspect'&&p.kind==='outbound') {
  if(!state.outboundId)return {basket_attribution_added:null,original_route_preserved:null};
  const row=(await env.pg.query('SELECT * FROM basket_v1.outbound_action WHERE id=$1',[state.outboundId])).rows[0];
  if(!row)return {basket_attribution_added:null,original_route_preserved:null};
  const capture=(await env.pg.query('SELECT original_url_ciphertext FROM basket_v1.capture WHERE id=$1',[row.capture_id])).rows[0];
  const original=env.encryption.open(capture.original_url_ciphertext,'capture:'+row.owner_id+':'+row.capture_id);
  const destination=env.encryption.open(row.destination_url_ciphertext,'outbound:'+row.owner_id+':'+row.id);
  return {basket_attribution_added:row.affiliate_applied,
   original_route_preserved:row.original_route_preserved===true&&destination===original,
   route_kind:row.route_kind,expires_at:new Date(row.expires_at).toISOString()};
 }
 return null;
}
