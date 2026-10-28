import { randomUUID,createHash } from 'node:crypto';
import { validators } from './contracts.mjs';
import { retailerProjection } from './domain/retailer.mjs';
import { preferencesProjection, validPreferenceLocale } from './domain/preferences.mjs';
import { operationProjection } from './domain/operation.mjs';
import { walletProjection } from './domain/wallet.mjs';
import { resolveCapture } from './domain/capture-resolution.mjs';
import { canonical, projection } from './domain/watch.mjs';
import { tokenHash, fail } from './result.mjs';
import { executeSalesCommand } from './sales-application.mjs';
import { prepareOutboundRoute,OutboundError } from './domain/outbound-route.mjs';
import { alertProjection } from './domain/alert.mjs';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validResponse(name, body) {
  if (!validators[name](body)) throw new Error('response_contract_violation');
  return body;
}
async function receipt(repository, owner, operation, key, body, mutate) {
  if (typeof key!=='string' || key.length<1 || key.length>96)
    return fail(400,'invalid_request','A bounded Idempotency-Key is required.');
  const hash=tokenHash(canonical(body));
  // Serializes identical keys across connections, including absent receipt rows.
  await repository.lockReceipt(owner,operation,key);
  const prior=await repository.priorReceipt(owner,operation,key);
  if (prior) return prior.request_hash.trim()===hash ? {status:prior.status,body:prior.response} : fail(409,'conflict','This command key was already used with different content.');
  const result=await mutate();
  // Persist determinate outcomes and the write in one transaction. Temporary
  // contract/release blocks are not permanently cached.
  if (result.status<500) await repository.saveReceipt(owner,operation,key,hash,result);
  return result;
}

function walletReceiptBody(body,ports,owner,operation) {
  if(!Object.hasOwn(body,'code'))return body;
  const {code,...metadata}=body;
  return {...metadata,secret_command:code===null?{clear:true}:{key_id:ports.encryption.keyId,
    fingerprint:ports.encryption.fingerprint(code,owner+':'+operation)}};
}
function vaultReady(ports) {
  return ports.walletVault===true && typeof ports.encryption?.seal==='function' &&
    typeof ports.encryption?.fingerprint==='function' && typeof ports.encryption?.keyId==='string';
}
async function writeWalletSecret(repository,ports,owner,row,code) {
  const ciphertext=code===null?null:ports.encryption.seal(code,'wallet:'+owner+':'+row.id);
  if(!await repository.writeWalletSecret(row.id,owner,Number(row.version),ciphertext,code===null?null:ports.encryption.keyId))
    throw new Error('wallet_secret_write_conflict');
}

export async function executeCommand(repository, request, owner, hash, ports={}) {
  const url=new URL(request.target,'http://localhost');
  const path=url.pathname;
  if(request.method==='PUT'&&/^\/retailers\/[^/]+\/follow$/.test(path))return fail(503,'release_disabled','Follow write round-trip awaits contract review.',{decision:'CR-003'});
  const sales=await executeSalesCommand(repository,request,owner,{now:ports.now?.()??new Date()});
  if(sales)return sales;
  if(path==='/me'&&request.method==='DELETE'){
    if(url.search||typeof request.ifMatch!=='string'||!/^"[1-9][0-9]{0,18}"$/.test(request.ifMatch))return fail(400,'invalid_request','A valid If-Match version is required.');
    const version=request.ifMatch.slice(1,-1);
    if(BigInt(version)>9223372036854775807n)return fail(400,'invalid_request','Invalid version.');
    const body={expected_version:version};
    return receipt(repository,owner,'DELETE /me',request.idempotencyKey,body,async()=>{
      const row=await repository.requestAccountDeletion({owner,version,key:request.idempotencyKey,hash:tokenHash(canonical(body)),subject:tokenHash('deletion-subject:'+owner),operation:randomUUID()});
      if(row.result_code==='not_found')return fail(404,'not_found','Account unavailable.');
      if(row.result_code==='conflict')return fail(409,'conflict','Account changed. Reload before deleting.');
      return {status:202,body:validResponse('Operation',operationProjection({id:row.operation_id,type:'delete_account',state:'accepted',created_at:row.operation_created_at}))};
    });
  }
  if(path==='/alerts'&&request.method==='GET'){
    for(const k of url.searchParams.keys())if(!['cursor','limit'].includes(k))return fail(400,'invalid_request','Unsupported query parameter.');
    const text=url.searchParams.get('limit')??'50',cursor=url.searchParams.get('cursor');
    if(!/^[0-9]+$/.test(text)||Number(text)<1||Number(text)>100||cursor!==null&&!uuid.test(cursor))return fail(400,'invalid_request','Invalid page request.');
    const limit=Number(text),rows=await repository.listAlerts(cursor,limit+1),items=rows.slice(0,limit).map(alertProjection);
    return {status:200,body:validResponse('AlertPage',{items,next_cursor:rows.length>limit?items.at(-1).id:null})};
  }
  if(path==='/outbound-links'&&request.method==='POST'){
    const body=await request.readBody();
    if(url.search||!validators.OutboundRequest(body)||!Number.isSafeInteger(body.expected_version)||!uuid.test(body.watch_id??''))return fail(400,'invalid_request','Invalid navigation request.');
    const result=await receipt(repository,owner,'POST /outbound-links',request.idempotencyKey,body,async()=>{
      const target=await repository.outboundTarget(body.watch_id),policy=ports.outboundPolicy;
      let prepared;
      try{prepared=prepareOutboundRoute(body,target,{ownerId:owner,encryption:ports.encryption,policy,now:new Date(ports.now?.()??Date.now()).toISOString(),id:randomUUID(),policyFingerprint:policy?createHash('sha256').update(canonical(policy)).digest('hex'):null});}
      catch(e){if(e instanceof OutboundError)return fail(e.status,e.code,e.message);throw e;}
      if(!await repository.saveOutbound({record:prepared.record,key:request.idempotencyKey,hash:tokenHash(canonical(body))}))return fail(409,'conflict','Navigation action already used.');
      await repository.audit({id:randomUUID(),owner,action:'outbound.create',resource:prepared.record.id});
      const {url:destination,...redacted}=validResponse('OutboundRoute',prepared.response);
      return {status:201,body:redacted};
    });
    if(result.status!==201)return result;
    const persisted=await repository.outboundResult(result.body.id);
    if(!persisted||Date.parse(persisted.expires_at)<=new Date(ports.now?.()??Date.now()).getTime())return fail(409,'conflict','Navigation action expired. Start a new explicit action.');
    const current=await repository.outboundTarget(body.watch_id),policy=ports.outboundPolicy;
    const fingerprint=policy?createHash('sha256').update(canonical(policy)).digest('hex'):null;
    try{prepareOutboundRoute(body,current,{ownerId:owner,encryption:ports.encryption,policy,now:new Date(ports.now?.()??Date.now()).toISOString(),id:result.body.id,policyFingerprint:fingerprint});}
    catch(e){if(e instanceof OutboundError)return fail(e.status,e.code,e.message);throw e;}
    if(persisted.policy_fingerprint.trim()!==fingerprint)return fail(503,'route_unavailable','The disclosed route policy changed. Start a new explicit action.');
    const destination=ports.encryption.open(persisted.destination_url_ciphertext,'outbound:'+owner+':'+result.body.id);
    return {status:201,body:validResponse('OutboundRoute',{...result.body,url:destination})};
  }
  if (path.startsWith('/admin/')) return fail(403,'forbidden','Operator access is unavailable to this client.');
  if (request.method==='DELETE' && path==='/session') {
    await repository.revoke(hash,owner);
    return {status:204,body:null};
  }
  if(path==='/retailers' && request.method==='GET') {
    for(const k of url.searchParams.keys())if(!['cursor','limit'].includes(k))return fail(400,'invalid_request','Unsupported query parameter.');
    const text=url.searchParams.get('limit')??'50',cursor=url.searchParams.get('cursor');
    if(!/^[0-9]+$/.test(text)||Number(text)<1||Number(text)>100||(cursor!==null&&!uuid.test(cursor)))return fail(400,'invalid_request','Invalid page request.');
    const limit=Number(text),rows=await repository.listRetailers(owner,cursor,limit+1),items=rows.slice(0,limit).map(retailerProjection);
    return {status:200,body:validResponse('RetailerPage',{items,next_cursor:rows.length>limit?items.at(-1).id:null})};
  }
  if(path==='/me/preferences' && ['GET','PATCH'].includes(request.method)) {
    if(url.search) return fail(400,'invalid_request','Unsupported query parameter.');
    if(request.method==='GET') {
      const row=await repository.preferences(owner);
      return row?{status:200,body:validResponse('Preferences',preferencesProjection(row))}:fail(404,'not_found','Preferences unavailable.');
    }
    const body=await request.readBody();
    if(!validators.PreferencesPatch(body)||!Number.isSafeInteger(body.expected_version))return fail(400,'invalid_request','Invalid preferences update.');
    return receipt(repository,owner,'PATCH /me/preferences',request.idempotencyKey,body,async()=>{
      const current=await repository.preferences(owner);
      if(!current)return fail(404,'not_found','Preferences unavailable.');
      const merged={...preferencesProjection(current),...body};delete merged.expected_version;
      if(!validators.Preferences(merged)||!validPreferenceLocale(merged))return fail(400,'invalid_request','Invalid preferences values.');
      const settings={...merged};delete settings.version;
      const updated=await repository.updatePreferences(owner,settings,body.expected_version);
      if(!updated)return fail(409,'conflict','Preferences changed. Reload before editing.');
      await repository.audit({id:randomUUID(),owner,action:'preferences.update',resource:owner});
      return {status:200,body:validResponse('Preferences',preferencesProjection(updated))};
    });
  }
  const deletion=path.match(/^\/(watches|wallet)\/([^/]+)$/);
  if(deletion && request.method==='DELETE') {
    if(!uuid.test(deletion[2]))return fail(404,'not_found','Item unavailable.');
    if(typeof request.ifMatch!=='string'||!/^"[1-9][0-9]{0,18}"$/.test(request.ifMatch))return fail(400,'invalid_request','A valid If-Match version is required.');
    const version=request.ifMatch.slice(1,-1);
    if(BigInt(version)>9223372036854775807n)return fail(400,'invalid_request','Invalid version.');
    const body={expected_version:version};
    return receipt(repository,owner,'DELETE '+path,request.idempotencyKey,body,async()=>{
      const kind=deletion[1]==='watches'?'watch':'wallet';
      const row=await repository.requestDeletion({owner,kind,id:deletion[2],version,operation:randomUUID(),key:tokenHash(path+':'+request.idempotencyKey),
        hash:tokenHash(canonical(body)),subject:tokenHash('deletion-subject:'+owner),privacy:randomUUID(),tombstone:randomUUID(),job:randomUUID()});
      if(row.result_code==='not_found')return fail(404,'not_found','Item unavailable.');
      if(row.result_code==='conflict')return fail(409,'conflict','This item changed. Reload before deleting.');
      return {status:202,body:validResponse('Operation',operationProjection({id:row.operation_id,type:'delete_'+kind,state:'blocked',created_at:row.operation_created_at}))};
    });
  }
  const operationMatch=path.match(/^\/operations\/([^/]+)$/);
  if(operationMatch && request.method==='GET') {
    if(!uuid.test(operationMatch[1]))return fail(404,'not_found','Operation unavailable.');
    const row=await repository.operation(operationMatch[1]);
    if(!row)return fail(404,'not_found','Operation unavailable.');
    return {status:200,body:validResponse('Operation',operationProjection(row))};
  }
  if (request.method==='GET' && path==='/wallet') {
    for (const k of url.searchParams.keys()) if (!['cursor','limit'].includes(k)) return fail(400,'invalid_request','Unsupported query parameter.');
    const text=url.searchParams.get('limit')??'50',cursor=url.searchParams.get('cursor');
    if(!/^[0-9]+$/.test(text)||Number(text)<1||Number(text)>100||(cursor!==null&&!uuid.test(cursor)))return fail(400,'invalid_request','Invalid page request.');
    const limit=Number(text),rows=await repository.listWallet(cursor,limit+1),items=rows.slice(0,limit).map(walletProjection);
    return {status:200,body:validResponse('WalletPage',{items,next_cursor:rows.length>limit?items.at(-1).id:null})};
  }
  if(request.method==='POST' && path==='/wallet') {
    const body=await request.readBody();
    if(!validators.WalletCreate(body))return fail(400,'invalid_request','Invalid Wallet request.');
    if(body.expiry.precision==='date'){
      try{new Intl.DateTimeFormat('en-US',{timeZone:body.expiry.timezone});}catch{return fail(400,'invalid_request','Invalid expiry timezone.');}
    }
    if(body.code!==null&&!vaultReady(ports))return fail(503,'release_disabled','Wallet secret storage requires a qualified vault service.');
    if(!uuid.test(body.retailer_id))return fail(404,'not_found','Retailer unavailable.');
    return receipt(repository,owner,'POST /wallet',request.idempotencyKey,walletReceiptBody(body,ports,owner,'POST /wallet'),async()=>{
      if(!await repository.retailerExists(body.retailer_id))return fail(404,'not_found','Retailer unavailable.');
      const row=await repository.createWallet({id:randomUUID(),owner,body,hasCode:body.code!==null});
      if(body.code!==null)await writeWalletSecret(repository,ports,owner,row,body.code);
      const snapshot=validResponse('Wallet',walletProjection(row));
      await repository.walletRevision({id:randomUUID(),owner,snapshot});
      await repository.audit({id:randomUUID(),owner,action:'wallet.create',resource:row.id});
      return {status:201,body:snapshot};
    });
  }
  const revealMatch=path.match(/^\/wallet\/([^/]+)\/reveal$/);
  if(revealMatch && request.method==='POST') {
    if(!uuid.test(revealMatch[1]))return fail(404,'not_found','Wallet item unavailable.');
    const body=await request.readBody();
    if(!validators.RevealRequest(body)||!Number.isSafeInteger(body.expected_version)||url.search)return fail(400,'invalid_request','Invalid reveal request.');
    const row=await repository.wallet(revealMatch[1]);
    if(!row)return fail(404,'not_found','Wallet item unavailable.');
    if(Number(row.version)!==body.expected_version)return fail(409,'conflict','This Wallet item changed. Reload before revealing.');
    if(!row.has_code)return fail(404,'not_found','Wallet code unavailable.');
    if(!ports.walletVault||!ports.encryption)return fail(503,'release_disabled','Wallet reveal requires a qualified vault service.');
    // Retrieve under the authenticated transaction and bind decryption to both
    // owner and resource. No code is written into a receipt, audit or revision.
    const encrypted=await repository.walletSecret(row.id,owner,body.expected_version);
    if(!encrypted)return fail(404,'not_found','Wallet code unavailable.');
    const code=ports.encryption.open(encrypted,'wallet:'+owner+':'+row.id);
    const result=await receipt(repository,owner,'POST '+path,request.idempotencyKey,body,async()=>{
      const audit_event_id=randomUUID();
      await repository.audit({id:audit_event_id,owner,action:'wallet.secret.'+body.action,resource:row.id});
      return {status:200,body:{wallet_item_id:row.id,expires_at:new Date(Date.now()+60000).toISOString(),audit_event_id}};
    });
    if(result.status!==200)return result;
    if(Date.parse(result.body.expires_at)<=Date.now())return fail(409,'conflict','Reveal expired. Start a new explicit action.');
    return {status:200,body:validResponse('RevealedSecret',{...result.body,code})};
  }
  const walletMatch=path.match(/^\/wallet\/([^/]+)$/);
  if(walletMatch && ['PATCH'].includes(request.method)) {
    if(!uuid.test(walletMatch[1]))return fail(404,'not_found','Wallet item unavailable.');
    const row=await repository.wallet(walletMatch[1]);
    if(!row)return fail(404,'not_found','Wallet item unavailable.');
    const body=await request.readBody();
    if(!validators.WalletPatch(body)||!Number.isSafeInteger(body.expected_version))return fail(400,'invalid_request','Invalid Wallet update.');
    if(Object.hasOwn(body,'code')&&!vaultReady(ports))return fail(503,'release_disabled','Wallet secret changes require a qualified vault service.');
    return receipt(repository,owner,'PATCH '+path,request.idempotencyKey,walletReceiptBody(body,ports,owner,'PATCH '+path),async()=>{
      const current=await repository.wallet(walletMatch[1]);
      if(!current)return fail(404,'not_found','Wallet item unavailable.');
      const merged={...walletProjection(current),...body};delete merged.expected_version;delete merged.code;
      if(Object.hasOwn(body,'code'))merged.has_code=body.code!==null;
      if(!validators.Wallet(merged)||
        (merged.primary_value==='amount' && !merged.amount)||
        (merged.primary_value==='percent' && merged.percent_bps===null)||
        (merged.primary_value==='code' && !merged.has_code))return fail(400,'invalid_request','Invalid merged Wallet record.');
      if(merged.expiry.precision==='date'){
        try{new Intl.DateTimeFormat('en-US',{timeZone:merged.expiry.timezone});}catch{return fail(400,'invalid_request','Invalid expiry timezone.');}
      }
      if(!uuid.test(merged.retailer_id)||!await repository.retailerExists(merged.retailer_id))return fail(404,'not_found','Retailer unavailable.');
      const prior=walletProjection(current);
      const scheduleChanged=canonical([merged.expiry,[...merged.reminder_days].sort((a,b)=>a-b)])!==canonical([prior.expiry,[...prior.reminder_days].sort((a,b)=>a-b)]);
      const updated=await repository.updateWallet({id:walletMatch[1],body:merged,expectedVersion:body.expected_version,scheduleChanged});
      if(!updated)return fail(409,'conflict','This Wallet item changed. Reload before editing.');
      if(Object.hasOwn(body,'code'))await writeWalletSecret(repository,ports,owner,updated,body.code);
      const snapshot=validResponse('Wallet',walletProjection(updated));
      await repository.walletRevision({id:randomUUID(),owner,snapshot});
      await repository.audit({id:randomUUID(),owner,action:'wallet.update',resource:updated.id});
      return {status:200,body:snapshot};
    });
  }
  if (request.method==='GET' && path==='/watches') {
    for (const k of url.searchParams.keys()) if (!['cursor','limit'].includes(k)) return fail(400,'invalid_request','Unsupported query parameter.');
    const limitText=url.searchParams.get('limit')??'50';
    const cursor=url.searchParams.get('cursor');
    if (!/^[0-9]+$/.test(limitText) || Number(limitText)<1 || Number(limitText)>100 || (cursor!==null && !uuid.test(cursor))) return fail(400,'invalid_request','Invalid page request.');
    const limit=Number(limitText);
    const rows=await repository.list(cursor,limit+1);
    const items=rows.slice(0,limit).map(projection);
    return {status:200,body:validResponse('WatchPage',{items,next_cursor:rows.length>limit ? items.at(-1).id:null})};
  }
  if (request.method==='POST' && path==='/watches') {
    const body=await request.readBody();
    if (!validators.WatchCreate(body)) return fail(400,'invalid_request','Invalid watch request.');
    if (body.notes && [...body.notes].length>2048) return fail(503,'release_disabled','Long-note round-trip awaits contract review.',{decision:'CD-001'});
    if (body.manual_title && [...body.manual_title].length>256) return fail(503,'release_disabled','Long-title round-trip awaits contract review.',{decision:'CD-002'});
    if (!uuid.test(body.capture_id) || (body.local_variant_id && !uuid.test(body.local_variant_id))) return fail(404,'not_found','Capture unavailable.');
    return receipt(repository,owner,'POST /watches',request.idempotencyKey,body,async()=>{
      const c=await repository.capture(body.capture_id);
      if (!c) return fail(404,'not_found','Capture unavailable.');
      if (body.local_variant_id && (body.local_variant_id!==c.local_variant_id || c.status!=='resolved'))
        return fail(409,'conflict','The selected variant has not been confirmed for this capture.');
      const title=body.manual_title||c.manual_title||'Saved item';
      if ([...title].length>256) return fail(503,'release_disabled','Long-title round-trip awaits contract review.',{decision:'CD-002'});
      const id=randomUUID();
      // Local variant confirmation comes only from the owned capture,
      // never from an owner or source assertion in the request body.
      const inserted=await repository.createWatch({id,owner,body,title});
      if (!inserted) return fail(409,'conflict','This variant already has an active watch.');
      return {status:201,body:validResponse('Watch',projection(await repository.watch(id)))};
    });
  }
  const m=path.match(/^\/watches\/([^/]+)$/);
  if (m && !uuid.test(m[1])) return fail(404,'not_found','Item unavailable.');
  if (m && request.method==='GET') {
    const row=await repository.watch(m[1]);
    return row ? {status:200,body:validResponse('Watch',projection(row))} : fail(404,'not_found','Item unavailable.');
  }
  if (m && request.method==='PATCH') {
    const body=await request.readBody();
    if (!validators.WatchPatch(body)) return fail(400,'invalid_request','Invalid watch update.');
    // The reviewed response cannot represent longer notes; keep the
    // ordinary slice usable without truncation or changing the oracle.
    if (body.notes && [...body.notes].length>2048) return fail(503,'release_disabled','Long-note round-trip awaits contract review.',{decision:'CD-001'});
    if (body.confirmed_variant) return fail(503,'release_disabled','Variant confirmation requires source qualification.');
    return receipt(repository,owner,'PATCH '+path,request.idempotencyKey,body,async()=> {
      const row=await repository.watch(m[1]);
      if (!row) return fail(404,'not_found','Item unavailable.');
      const updated=await repository.updateWatch({id:m[1],body,row,
        ruleChanged:Boolean(body.rule && canonical(body.rule)!==canonical(row.rule))});
      if (!updated) return fail(409,'conflict','This item changed. Reload before editing.');
      await repository.audit({id:randomUUID(),owner,action:Object.hasOwn(body,'notes')?'watch.note':'watch.update',resource:m[1]});
      return {status:200,body:validResponse('Watch',projection(await repository.watch(m[1])))};
    });
  }
  if (path==='/captures/resolve' && request.method==='POST') {
    const body=await request.readBody();
    if (!validators.CaptureRequest(body)) return fail(400,'invalid_request','Invalid capture request.');
    let source;
    try { source=new URL(body.source_url); } catch { return fail(400,'invalid_request','Invalid capture URL.'); }
    if(!['https:','http:'].includes(source.protocol)||source.username||source.password)return fail(400,'invalid_request','Use a public HTTP or HTTPS link without credentials.');
    if(!ports.encryption)return fail(503,'release_disabled','Encrypted capture storage is not configured.');
    return receipt(repository,owner,'POST /captures/resolve',request.idempotencyKey,body,async()=>{
      const id=randomUUID(),ciphertext=ports.encryption.seal(body.source_url,'capture:'+owner+':'+id);
      // No default network acquisition: only an explicitly injected controlled
      // port can resolve provenance. It never proves price/stock or a variant.
      let resolution;
      try { resolution=await resolveCapture(body,ports.captureResolution); }
      catch { return fail(400,'invalid_request','Invalid public capture URL.'); }
      const row=await repository.createCapture({id,owner,body,ciphertext,resolution});
      return {status:202,body:validResponse('Capture',{id,version:1,status:resolution.status,retailer_id:resolution.retailer_id,local_product_id:resolution.local_product_id,
        local_variant_id:resolution.local_variant_id,title:row.manual_title,canonical_url:row.resolved_canonical_url,selection:row.selected_variant,tracking_verified:false,
        reason:resolution.reason,created_at:new Date(row.created_at).toISOString()})};
    });
  }
  // No fabricated wallet, source, signup, or scheduler responses.
  return fail(503,'release_disabled','This service capability is not enabled.');
}

