export function preferencesProjection(row) {
 const s=row.settings;
 return {version:Number(row.version),timezone:s.timezone,locale:s.locale,
  wishlist_sort:s.wishlist_sort,email_enabled:s.email_enabled,digest_local_hour:s.digest_local_hour,
  quiet_hours_start:s.quiet_hours_start,quiet_hours_end:s.quiet_hours_end};
}
export function validPreferenceLocale(settings) {
 try {
  new Intl.DateTimeFormat('en-US',{timeZone:settings.timezone});
  Intl.getCanonicalLocales(settings.locale);
  return true;
 } catch {return false;}
}
