// Project persisted worker events, preserving uncertainty in delivery.
export function alertProjection(row){
 const events=row.reasons?.events;
 const reasons=Array.isArray(events)?events:[row.type==='wallet_reminder'?'Wallet expiry reminder: '+row.reasons.window_days+' days':row.reasons?.kind??row.type];
 const type=row.type==='sale_digest'?'retailer_sale':['wallet_expiry','wallet_reminder'].includes(row.type)?'wallet_expiry':row.type==='target'?'target':row.type==='restock'?'restock':row.type==='new_low'||row.type==='watch'?'price':row.type;
 return {id:row.id,type,watch_id:row.watch_id??null,retailer_id:row.redacted_payload?.retailerId??null,wallet_item_id:row.redacted_payload?.walletId??null,reasons,evidence_ids:row.evidence_ids,created_at:new Date(row.created_at).toISOString(),delivery_state:row.delivery_state,disclosure_required:row.redacted_payload?.disclosure_required===true};
}
