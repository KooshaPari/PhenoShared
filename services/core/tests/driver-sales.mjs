// Controlled source transport and read-only normalization, not expected outcomes.
import {ingestSale,runSaleDigest} from '../../worker/sales.mjs';
import {alertAction} from './driver-alerts.mjs';
export async function salesAction(env,state,action,p){
 if(action==='sale_fixture'){
  const retailer=env.id(p.retailer),policy=state.fixture.sources.find(s=>s.retailer===p.retailer);
  if(!policy)throw new Error('Fixture source identity unavailable');
  const row=await ingestSale(env.workerAdapter,{retailer_id:retailer,policy_id:env.id(policy.id),logical_event_key:p.id,
   title:p.headline||'Synthetic sale event',original_terms:p.headline||'Terms unknown',start_at:null,end_at:p.expires_at||null,
   verified:p.verified===true,major:p.major===true,applicability:p.applicability||'unknown',region:'US',context_fingerprint:'synthetic-context',
   destination_ref:'synthetic-sale-destination',source_id:policy.id,source_offer_id:p.id,source_revision:p.revision||'1',method:'test_fixture'},
   {now:state.now});
  state.salesAliases??=new Map();state.salesAliases.set(row.id,p.id);return {id:p.id,state:row.state};
 }
 if(action==='digest'){
  const owners=p.actor?[p.actor]:Object.keys(state.fixture.followed||{});let queued=0;
  for(const actor of owners){const result=await runSaleDigest(env.workerAdapter,{ownerId:env.id(actor),now:state.now,region:'US',contextFingerprint:'synthetic-context'});queued+=result.queued;}
  return {queued};
 }
 if(action==='inspect'&&p.kind==='notifications'){
  const base=await alertAction(env,state,action,p);
  const rows=(await env.pg.query(`SELECT o.redacted_payload FROM basket_v1.alert_episode e
   JOIN basket_v1.notification_outbox o ON o.episode_id=e.id WHERE e.type='sale_digest' ORDER BY e.created_at,e.id`)).rows;
  return {...base,sale_event_ids:rows.map(r=>state.salesAliases?.get(r.redacted_payload.saleId)||r.redacted_payload.saleId),sale_digest_entries:rows.length};
 }
 return null;
}
