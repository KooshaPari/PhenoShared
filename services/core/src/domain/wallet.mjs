// Ordinary metadata DTO. Never join/read wallet_secret to construct it.
export function walletProjection(row) {
  const instant=row.expiry_instant ? new Date(row.expiry_instant).toISOString():null;
  const date=row.expiry_date ? (row.expiry_date instanceof Date ? row.expiry_date.toISOString().slice(0,10):String(row.expiry_date).slice(0,10)):null;
  return {id:row.id,version:Number(row.version),retailer_id:row.retailer_id,kind:row.kind,
    primary_value:row.primary_value,amount:row.amount_minor===null?null:{amount_minor:Number(row.amount_minor),currency:row.currency.trim()},
    percent_bps:row.percent_bps,expiry:{precision:row.expiry_precision,instant,date,timezone:row.expiry_timezone,timezone_assumed:row.timezone_assumed},
    terms:row.terms,status:row.status,source:row.source,value_origin:row.value_origin,
    reminder_days:row.reminder_days,muted:row.muted,has_code:row.has_code,masked_code:null,
    balance_verified:false,reminder_schedule_revision:Number(row.reminder_schedule_revision)};
}
