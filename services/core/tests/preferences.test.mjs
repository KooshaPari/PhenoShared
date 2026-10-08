import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { testEnvironment } from './support.mjs';
const fixture=JSON.parse(await readFile(new URL('../../../agent/fixtures/alpha_base.json',import.meta.url)));
const initial={timezone:'America/Los_Angeles',locale:'en-US',wishlist_sort:'recent',email_enabled:false,digest_local_hour:9,quiet_hours_start:22,quiet_hours_end:7};
test('owned persistent preferences with optimistic versions and receipts',async t=>{
 const env=await testEnvironment(fixture);t.after(()=>env.close());
 await env.admin.query('INSERT INTO basket_v1.user_preferences(owner_id,settings,version) VALUES($1,$2,1)',[env.id('alice'),initial]);
 await t.test('read reflects only the authenticated account and missing records have no fabricated defaults',async()=>{
  assert.deepEqual((await env.request('alice','GET','/me/preferences')).body,{version:1,...initial});
  assert.equal((await env.request('bob','GET','/me/preferences')).status,404);
  assert.equal((await env.request('anonymous','GET','/me/preferences')).status,401);
  assert.equal((await env.request('bob','PATCH','/me/preferences',{expected_version:1,locale:'fr-FR'},{'Idempotency-Key':'foreign'})).status,404);
 });
 await t.test('timezone and sorting edits persist, replay once, and stale/different commands cannot overwrite them',async()=>{
  const body={expected_version:1,timezone:'Europe/Zurich',wishlist_sort:'stale',email_enabled:true};
  const headers={'Idempotency-Key':'prefs-edit'};
  const result=await env.request('alice','PATCH','/me/preferences',body,headers);
  assert.equal(result.status,200);assert.deepEqual(result.body,{...initial,timezone:'Europe/Zurich',wishlist_sort:'stale',email_enabled:true,version:2});
  assert.deepEqual(await env.request('alice','PATCH','/me/preferences',body,headers),result);
  assert.deepEqual((await env.request('alice','GET','/me/preferences')).body,result.body);
  assert.equal((await env.request('alice','PATCH','/me/preferences',{...body,locale:'fr-FR'},headers)).status,409);
  assert.equal((await env.request('alice','PATCH','/me/preferences',{expected_version:1,locale:'fr-FR'},{'Idempotency-Key':'stale'})).status,409);
  assert.equal(Number((await env.admin.query("SELECT count(*) n FROM basket_v1.audit_event WHERE action='preferences.update'")).rows[0].n),1);
 });
 await t.test('invalid values and owner injection produce no write; false and null survive merge',async()=>{
  for(const extra of [{owner_id:env.id('bob')},{timezone:'Not/AZone'},{locale:'bad_locale'},{digest_local_hour:24}])assert.equal((await env.request('alice','PATCH','/me/preferences',{expected_version:2,...extra},{'Idempotency-Key':randomUUID()})).status,400);
  assert.equal((await env.request('alice','PATCH','/me/preferences',{expected_version:2,email_enabled:true})).status,400);
  const edited=await env.request('alice','PATCH','/me/preferences',{expected_version:2,email_enabled:false,quiet_hours_start:null,quiet_hours_end:null,digest_local_hour:0},{'Idempotency-Key':'nullable'});
  assert.equal(edited.status,200);assert.equal(edited.body.email_enabled,false);assert.equal(edited.body.quiet_hours_start,null);assert.equal(edited.body.digest_local_hour,0);assert.equal(edited.body.version,3);
  assert.equal(Number((await env.admin.query('SELECT count(*) n FROM basket_v1.notification_outbox')).rows[0].n),0);
 });
 await t.test('runtime RLS rejects foreign writes and later errors roll back changes',async()=>{
  await env.adapter.transaction(async db=>{await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('bob')]);assert.equal((await db.query('SELECT * FROM basket_v1.user_preferences')).rows.length,0);assert.equal((await db.query("UPDATE basket_v1.user_preferences SET version=99 WHERE owner_id=$1 RETURNING owner_id",[env.id('alice')])).rows.length,0);});
  await assert.rejects(env.adapter.transaction(async db=>{await db.query("SELECT set_config('app.user_id',$1,true)",[env.id('alice')]);await db.query('UPDATE basket_v1.user_preferences SET version=99');await db.query('SELECT 1/0');}),/division by zero/);
  assert.equal((await env.request('alice','GET','/me/preferences')).body.version,3);
 });
});
