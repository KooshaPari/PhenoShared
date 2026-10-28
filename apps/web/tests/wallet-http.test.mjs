import test from 'node:test';import assert from 'node:assert/strict';
import {walletEnvironment,dueExpiry} from './wallet-fixture.mjs';
import {createClient} from '../src/client.mjs';import {walletDraft,walletBody} from '../src/wallet.mjs';import {createWebServer} from '../scripts/serve.mjs';
test('CLIENT-WALLET-HTTP-01 actual metadata writes, unknown balance, schedule identity, stale conflict, reconnect and owner denial',async()=>{
 const env=await walletEnvironment(),web=createWebServer(env.origin);await new Promise(r=>web.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+web.address().port;
 const make=()=>createClient((path,options)=>fetch(origin+path,{...options,headers:{...options.headers,Origin:origin}}));let client=make();
 try{client.connect(env.tokens.get('alice'));const draft={...walletDraft(),retailer:env.id('Synthetic Wallet Retailer'),value:'25.50',precision:'date',date:dueExpiry(),timezone:'UTC',days:'2, 0',notes:'Synthetic redemption terms'};
 const input=walletBody(draft),created=await client.request('POST','/wallet',input);assert.equal(created.balance_verified,false);assert.equal(created.has_code,false);assert.equal(created.amount.amount_minor,2550);assert.equal('code' in created,false);assert.deepEqual(await client.request('POST','/wallet',input),created);
 assert.equal(Number((await env.admin.query('SELECT count(*) n FROM basket_v1.wallet_item')).rows[0].n),1);
 const changed=await client.request('PATCH','/wallet/'+created.id,walletBody({...walletDraft(created),notes:'Changed metadata'},created));assert.equal(changed.reminder_schedule_revision,created.reminder_schedule_revision);
 await assert.rejects(client.request('PATCH','/wallet/'+created.id,walletBody({...draft,notes:'Retained stale draft'},created)),e=>e.status===409);
 assert.equal((await env.admin.query('SELECT terms FROM basket_v1.wallet_item WHERE id=$1',[created.id])).rows[0].terms.redemption_notes,'Changed metadata');
 const scheduled=await client.request('PATCH','/wallet/'+created.id,walletBody({...walletDraft(changed),days:'2, 1, 0'},changed));assert.equal(scheduled.reminder_schedule_revision,created.reminder_schedule_revision+1);assert.equal((await env.queueReminder(created.id)).queued,1);
 const alerts=await client.request('GET','/alerts');assert.equal(alerts.items.length,1);assert.equal(alerts.items[0].wallet_item_id,created.id);assert.equal(alerts.items[0].type,'wallet_expiry');assert.equal(alerts.items[0].delivery_state,'pending');
 const stopped=await client.request('PATCH','/wallet/'+created.id,walletBody({...walletDraft(scheduled),status:'used',muted:true},scheduled));assert.equal(stopped.status,'used');assert.equal(stopped.muted,true);assert.equal(stopped.reminder_schedule_revision,scheduled.reminder_schedule_revision);assert.equal((await env.queueReminder(created.id)).queued,0);assert.equal((await client.request('GET','/alerts')).items[0].delivery_state,'superseded');
 client.forget();client=make();client.connect(env.tokens.get('alice'));assert.equal((await client.request('GET','/wallet')).items[0].terms.redemption_notes,'Changed metadata');
 client.connect(env.tokens.get('bob'));assert.equal((await client.request('GET','/wallet')).items.length,0);assert.equal((await client.request('GET','/alerts')).items.length,0);await assert.rejects(client.request('PATCH','/wallet/'+created.id,{expected_version:scheduled.version,status:'used'}),e=>e.status===404);
 for(const path of ['/api/wallet/'+created.id+'/reveal','/api/admin/alerts/suppressions'])assert.equal((await fetch(origin+path,{method:'POST',headers:{Origin:origin}})).status,404);
 client.connect(env.tokens.get('alice'));await client.request('DELETE','/session');await assert.rejects(client.request('GET','/wallet'),e=>e.status===401);
 }finally{await new Promise(r=>web.close(r));await env.close();}
});
