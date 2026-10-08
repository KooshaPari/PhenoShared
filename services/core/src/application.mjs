import { randomUUID } from 'node:crypto';
import { validators } from './contracts.mjs';
import { canonical, projection } from './domain/watch.mjs';
import { tokenHash, fail } from './result.mjs';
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

export async function executeCommand(repository, request, owner, hash) {
  const url=new URL(request.target,'http://localhost');
  const path=url.pathname;
  if (path.startsWith('/admin/')) return fail(403,'forbidden','Operator access is unavailable to this client.');
  if (request.method==='DELETE' && path==='/session') {
    await repository.revoke(hash,owner);
    return {status:204,body:null};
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
    return fail(503,'release_disabled','Capture storage and source resolution are not enabled.');
  }
  // No fabricated wallet, source, signup, or scheduler responses.
  return fail(503,'release_disabled','This service capability is not enabled.');
}
