export function offerState(row,now=new Date()) {
 const clock=new Date(now).getTime(),verified=new Date(row.last_verified_at).getTime();
 if(row.end_at&&new Date(row.end_at).getTime()<=clock)return 'expired';
 if(!row.verified||!Number.isFinite(verified)||verified>clock||clock-verified>86400000)return 'uncertain';
 if(row.start_at&&new Date(row.start_at).getTime()>clock)return 'upcoming';
 if(!row.end_at)return 'uncertain';
 return 'active';
}
export function salesOfferProjection(row,now) {
 const iso=value=>value?new Date(value).toISOString():null;
 const authorized=row.policy_authorized===true&&(!row.policy_expires_at||new Date(row.policy_expires_at)>new Date(now));
 return {id:row.id,retailer_id:row.retailer_id,title:row.title,terms:row.original_terms,
 start_at:iso(row.start_at),end_at:iso(row.end_at),last_verified_at:iso(row.last_verified_at),state:authorized?offerState(row,now):'uncertain',
 source_ref:row.source_ref,destination_id:row.destination_ref,attribution_effect:row.attribution_effect};
}
