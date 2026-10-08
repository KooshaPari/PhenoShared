export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
export function projection(row) {
  return {id:row.id,version:Number(row.version),capture_id:row.capture_id,
    retailer_id:null,local_variant_id:row.local_variant_id,title:row.display_title||row.manual_title||'Saved item',
    selection:row.selected_variant,rule:row.rule,lifecycle:row.lifecycle,tracking:row.tracking,
    freshness:'unknown',last_price:null,last_observed_at:null,next_check_at:null,notes:row.notes};
}
