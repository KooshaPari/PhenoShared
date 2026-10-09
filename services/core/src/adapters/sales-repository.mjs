// Composed with the existing authenticated repository on its same transaction.
export function salesRepository(tx){return {
 async offers(owner,retailer,cursor,limit){return (await tx.query('SELECT * FROM basket_v1.read_owned_sales($1,$2,$3)',[retailer,cursor,limit])).rows;},
 async follow({owner,retailer,body}){
  await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))',['follow:'+owner+':'+retailer]);
  const prior=(await tx.query('SELECT * FROM basket_v1.retailer_follow WHERE owner_id=$1 AND retailer_id=$2',[owner,retailer])).rows[0];
  if(prior&&Number(prior.version)!==body.expected_version||!prior&&body.expected_version!==0)return null;
  await tx.query(`INSERT INTO basket_v1.retailer_follow(owner_id,retailer_id,following,sale_delivery,membership_declared,card_type_declared,version)
   VALUES($1,$2,$3,$4,false,NULL,1) ON CONFLICT(owner_id,retailer_id) DO UPDATE SET following=excluded.following,
   sale_delivery=excluded.sale_delivery,version=retailer_follow.version+1`,[owner,retailer,body.following,body.sale_delivery]);
  return (await tx.query(`SELECT r.*,f.following,f.membership_declared,f.card_type_declared FROM basket_v1.retailer r
   JOIN basket_v1.retailer_follow f ON f.retailer_id=r.id AND f.owner_id=$1 WHERE r.id=$2`,[owner,retailer])).rows[0];
 }
};}
