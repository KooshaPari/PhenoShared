import {randomUUID,createHash} from 'node:crypto';
import {enqueueEpisode} from './alerts.mjs';
import {offerState} from '../core/src/domain/sales.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const text=(v,max,label)=>{if(typeof v!=='string'||v.length<1||[...v].length>max)throw new TypeError('Invalid '+label);return v;};
const salePermission=(policy,method)=>policy.methods.includes(method)&&(policy.permitted_uses.includes('retailer_offers')||method==='test_fixture'&&policy.permitted_uses.includes('isolated_test'));
const instant=v=>{if(typeof v!=='string'||!/[TZ]|[+-]\d\d:\d\d$/.test(v)||!Number.isFinite(Date.parse(v)))throw new TypeError('Timezone-aware instant required');return new Date(v);};
async function worker(db,owner,fn){return db.transaction(async tx=>{const role=(await tx.query('SELECT current_user AS role')).rows[0].role;
 await tx.query('SET LOCAL ROLE basket_sales_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[owner||'']);
 const result=await fn(tx);await tx.query("SELECT set_config('role',$1,true)",[role]);return result;});}
export async function ingestSale(db,input,{now=new Date().toISOString()}={}) {
 const at=instant(now),scope=input.audience||'public',owner=scope==='private'?input.owner_id:null;
 if(!['public','private'].includes(scope)||scope==='private'&&!owner||scope==='public'&&input.owner_id)throw new TypeError('Invalid sale audience');
 const normalized={retailer_id:input.retailer_id,policy_id:input.policy_id,logical_event_key:text(input.logical_event_key,96,'sale identity'),
 title:text(input.title,256,'title'),original_terms:text(input.original_terms,256,'original terms'),start_at:input.start_at?instant(input.start_at).toISOString():null,
 end_at:input.end_at?instant(input.end_at).toISOString():null,verified:input.verified===true,major:input.major===true,
 applicability:input.applicability||'unknown',region:text(input.region,64,'region'),context_fingerprint:text(input.context_fingerprint,512,'context'),
 audience:scope,owner_id:owner,attribution_effect:input.attribution_effect||'unknown',destination_ref:text(input.destination_ref,96,'destination'),
 source_id:text(input.source_id,96,'source'),source_offer_id:text(input.source_offer_id,96,'source offer'),source_revision:text(input.source_revision,96,'revision'),method:input.method||'test_fixture'};
 if(!['unknown','qualified','not_applicable'].includes(normalized.applicability)||!['none_known','link_based','voucher_attributable','unknown'].includes(normalized.attribution_effect))throw new TypeError('Invalid applicability or attribution');
 if(normalized.start_at&&normalized.end_at&&normalized.end_at<normalized.start_at)throw new TypeError('Invalid interval');
 const fingerprint=hash(normalized);
 return worker(db,owner,async tx=>{
  await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))',['sale:'+normalized.source_id+':'+normalized.source_offer_id+':'+normalized.source_revision]);
  const replay=(await tx.query(`SELECT a.request_fingerprint,o.* FROM basket_v1.offer_source_assertion a
   JOIN basket_v1.retailer_offer o ON o.id=a.retailer_offer_id WHERE source_id=$1 AND source_offer_id=$2 AND source_revision=$3`,[normalized.source_id,normalized.source_offer_id,normalized.source_revision])).rows[0];
  if(replay){if(replay.request_fingerprint!==fingerprint)throw new Error('Sale receipt conflict');return {...replay,replayed:true};}
  const policy=(await tx.query('SELECT * FROM basket_v1.source_policy WHERE id=$1 AND retailer_id=$2',[normalized.policy_id,normalized.retailer_id])).rows[0];
  if(!policy||policy.expires_at&&new Date(policy.expires_at)<=at||!salePermission(policy,normalized.method))throw new Error('Sale source policy unavailable');
  const stopped=(await tx.query("SELECT paused FROM basket_v1.source_control WHERE retailer_id=$1 AND capability='sale'",[normalized.retailer_id])).rows[0];
  if(stopped?.paused)throw new Error('Sale source stopped');
  const row=(await tx.query(`INSERT INTO basket_v1.retailer_offer(id,retailer_id,logical_event_key,title,original_terms,start_at,end_at,regions,attribution_effect,destination_ref,last_verified_at,state,verified,major,applicability,audience,owner_id,region,context_fingerprint,current_assertion_fingerprint)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'uncertain',$12,$13,$14,$15,$16,$17,$18,$19)
   ON CONFLICT(retailer_id,logical_event_key,context_fingerprint,audience,owner_id) DO UPDATE SET
   title=excluded.title,original_terms=excluded.original_terms,start_at=excluded.start_at,end_at=excluded.end_at,
   attribution_effect=excluded.attribution_effect,destination_ref=excluded.destination_ref,last_verified_at=excluded.last_verified_at,
   verified=excluded.verified,major=excluded.major,applicability=excluded.applicability,current_assertion_fingerprint=excluded.current_assertion_fingerprint,version=retailer_offer.version+1
   WHERE retailer_offer.region=excluded.region RETURNING *`,
   [randomUUID(),normalized.retailer_id,normalized.logical_event_key,normalized.title,normalized.original_terms,normalized.start_at,normalized.end_at,JSON.stringify([normalized.region]),normalized.attribution_effect,normalized.destination_ref,at,normalized.verified,normalized.major,normalized.applicability,scope,owner,normalized.region,normalized.context_fingerprint,fingerprint])).rows[0];
  if(!row)throw new Error('Sale context region conflict');
  await tx.query('INSERT INTO basket_v1.offer_source_assertion(id,retailer_offer_id,source_id,source_offer_id,source_revision,policy_id,payload,request_fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),row.id,normalized.source_id,normalized.source_offer_id,normalized.source_revision,normalized.policy_id,JSON.stringify(normalized),fingerprint]);
  return {...row,state:offerState(row,at)};
 });
}
export async function runSaleDigest(db,{ownerId,now=new Date().toISOString(),region,contextFingerprint}={}) {
 if(!ownerId||!region||!contextFingerprint)throw new TypeError('Owned digest context required');
 const at=instant(now);
 return worker(db,ownerId,async tx=>{
  const account=(await tx.query('SELECT state FROM basket_v1.account WHERE id=$1',[ownerId])).rows[0];if(account?.state!=='active')return {queued:0};
  const rows=(await tx.query(`SELECT o.* FROM basket_v1.retailer_offer o JOIN basket_v1.retailer_follow f ON f.retailer_id=o.retailer_id
   WHERE f.owner_id=$1 AND f.following AND f.sale_delivery='digest' AND o.major AND o.verified
   AND o.region=$2 AND o.context_fingerprint=$3 AND (o.audience='public' OR o.owner_id=$1)
   ORDER BY o.id FOR UPDATE OF o`,[ownerId,region,contextFingerprint])).rows;
  let queued=0;
  for(const row of rows){if(offerState(row,at)!=='active')continue;
   const permitted=(await tx.query(`SELECT a.id FROM basket_v1.offer_source_assertion a JOIN basket_v1.source_policy p ON p.id=a.policy_id
    WHERE a.retailer_offer_id=$1 AND a.request_fingerprint=$4 AND p.retailer_id=$2 AND (p.expires_at IS NULL OR p.expires_at>$3)
    AND p.methods ? (a.payload->>'method')
    AND (p.permitted_uses ? 'retailer_offers' OR a.payload->>'method'='test_fixture' AND p.permitted_uses ? 'isolated_test')
    AND NOT EXISTS(SELECT 1 FROM basket_v1.source_control c WHERE c.retailer_id=p.retailer_id AND c.capability='sale' AND c.paused)
    LIMIT 1`,[row.id,row.retailer_id,at,row.current_assertion_fingerprint])).rows[0];if(!permitted)continue;
   const episode=await enqueueEpisode(tx,{ownerId,type:'sale_digest',eventKey:'sale:'+row.id,evidenceIds:[permitted.id],
    reasons:{kind:'followed_major_sale'},payload:{saleId:row.id,retailerId:row.retailer_id,context:row.context_fingerprint,region},at});
   if(episode)queued++;
  }
  return {queued};
 });
}
// Called inside the dispatch claim transaction; no external provider action here.
export async function revalidateSaleDigest(tx,outbox,now=new Date()) {
 if(outbox.type!=='sale_digest'||!outbox.redacted_payload?.saleId)return false;
 const role=(await tx.query('SELECT current_user AS role')).rows[0].role;
 await tx.query('SET LOCAL ROLE basket_sales_worker');await tx.query("SELECT set_config('app.user_id',$1,true)",[outbox.owner_id]);
 const row=(await tx.query(`SELECT o.*,f.following,f.sale_delivery,a.state AS account_state
 FROM basket_v1.retailer_offer o JOIN basket_v1.retailer_follow f ON f.retailer_id=o.retailer_id AND f.owner_id=$1
 JOIN basket_v1.account a ON a.id=f.owner_id WHERE o.id=$2`,[outbox.owner_id,outbox.redacted_payload.saleId])).rows[0];
 let valid=Boolean(row&&row.account_state==='active'&&row.following&&row.sale_delivery==='digest'&&row.major&&row.verified
 &&row.context_fingerprint===outbox.redacted_payload.context&&row.region===outbox.redacted_payload.region&&offerState(row,now)==='active');
 if(valid)valid=(await tx.query(`SELECT 1 FROM basket_v1.offer_source_assertion s JOIN basket_v1.source_policy p ON p.id=s.policy_id
 WHERE s.retailer_offer_id=$1 AND s.request_fingerprint=$4 AND p.retailer_id=$2 AND (p.expires_at IS NULL OR p.expires_at>$3)
 AND p.methods ? (s.payload->>'method') AND (p.permitted_uses ? 'retailer_offers' OR s.payload->>'method'='test_fixture' AND p.permitted_uses ? 'isolated_test')
 AND NOT EXISTS(SELECT 1 FROM basket_v1.source_control c WHERE c.retailer_id=p.retailer_id AND c.capability='sale' AND c.paused) LIMIT 1`,[row.id,row.retailer_id,new Date(now),row.current_assertion_fingerprint])).rows.length>0;
 await tx.query("SELECT set_config('role',$1,true)",[role]);return valid;
}
