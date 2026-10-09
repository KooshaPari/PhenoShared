// Compose into the authenticated repository using its existing transaction.
export function outboundRepository(tx) {
 return {
  async outboundResult(id){return (await tx.query('SELECT destination_url_ciphertext,expires_at,policy_fingerprint FROM basket_v1.outbound_action WHERE id=$1',[id])).rows[0]||null;},
  async outboundTarget(watchId) {
   return (await tx.query(`SELECT w.id,w.owner_id,w.version,w.lifecycle,w.capture_id,
    c.original_url_ciphertext,c.selected_variant,c.resolved_canonical_url AS canonical_url
    FROM basket_v1.watch w JOIN basket_v1.capture c ON c.id=w.capture_id AND c.owner_id=w.owner_id
    WHERE w.id=$1 AND w.lifecycle<>'deleted' FOR SHARE OF w`,[watchId])).rows[0]||null;
  },
  async saveOutbound({record,key,hash}) {
   const r=record;
   return (await tx.query(`INSERT INTO basket_v1.outbound_action
    (id,owner_id,request_hash,idempotency_key,disclosure_version,user_gesture_id,benefit_ref,agreement_ref,affiliate_applied,
     destination_ref,route_kind,created_at,watch_id,capture_id,target_version,destination_url_ciphertext,original_route_preserved,
     authority_ref,policy_fingerprint,expires_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
    ON CONFLICT DO NOTHING RETURNING id`,[r.id,r.owner_id,hash,key,r.disclosure_version,r.user_gesture_id,r.benefit_ref,r.agreement_ref,
     r.affiliate_applied,r.destination_ref,r.route_kind,r.created_at,r.watch_id,r.capture_id,r.target_version,r.destination_url_ciphertext,
     r.original_route_preserved,r.authority_ref,r.policy_fingerprint,r.expires_at])).rows[0]||null;
  }
 };
}
