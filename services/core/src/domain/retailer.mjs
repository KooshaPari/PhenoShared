export function retailerProjection(row) {
 return {id:row.id,name:row.name,cohorts:row.cohorts,
  price_stock_status:row.price_stock_status,sale_status:row.sale_status,
  following:row.following??false,membership_declared:row.membership_declared??false,
  card_type_declared:row.card_type_declared??null};
}
