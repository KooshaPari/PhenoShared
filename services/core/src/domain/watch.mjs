export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
export function projection(row) {
  const observed=row.source_observed_at?new Date(row.source_observed_at).toISOString():null;
  const age=observed?Date.parse(row.source_projection_at)-Date.parse(observed):NaN;
  const price=Number(row.source_price_minor);
  const qualified=observed!==null && row.source_price_minor!==null && row.source_price_minor!==undefined && Number.isSafeInteger(price) && price>=0 && /^[A-Z]{3}$/.test(row.source_currency||'');
  const freshness=!qualified||!Number.isFinite(age)||age<0?'unknown':Number(row.source_failures)>=2||age>72*3600000?'stale':age<=24*3600000?'fresh':'recent';
  return {id:row.id,version:Number(row.version),capture_id:row.capture_id,
    retailer_id:row.source_retailer_id??null,local_variant_id:row.local_variant_id,title:row.display_title||row.manual_title||'Saved item',
    selection:row.selected_variant,rule:row.rule,lifecycle:row.lifecycle,tracking:row.tracking,
    freshness,last_price:qualified?{amount_minor:price,currency:row.source_currency}:null,
    last_observed_at:qualified?observed:null,next_check_at:row.source_next_check_at?new Date(row.source_next_check_at).toISOString():null,notes:row.notes};
}

