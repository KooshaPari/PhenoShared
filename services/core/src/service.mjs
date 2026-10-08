import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { validators } from './contracts.mjs';
export const tokenHash = token => createHash('sha256').update(token).digest('hex');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
function fail(status, code, message, details={}) {
  return {status, body:{code,message,request_id:randomUUID(),retryable:status===503,details}};
}
async function bodyOf(req) {
  let bytes=0, chunks=[];
  for await (const chunk of req) {
    bytes+=chunk.length;
    if (bytes>65536) throw new Error('body_limit');
    chunks.push(chunk);
  }
  if (!bytes) return null;
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) throw new Error('json_required');
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function projection(row) {
  return {id:row.id,version:Number(row.version),capture_id:row.capture_id,
    retailer_id:null,local_variant_id:row.local_variant_id,title:row.display_title||row.manual_title||'Saved item',
    selection:row.selected_variant,rule:row.rule,lifecycle:row.lifecycle,tracking:row.tracking,
    freshness:'unknown',last_price:null,last_observed_at:null,next_check_at:null,notes:row.notes};
}
const watchSelect = `SELECT w.*,c.manual_title,c.selected_variant FROM basket_v1.watch w
 JOIN basket_v1.capture c ON c.id=w.capture_id AND c.owner_id=w.owner_id`;
function validResponse(name, body) {
  if (!validators[name](body)) throw new Error('response_contract_violation');
  return body;
}
async function watch(db,id) {
  return (await db.query(watchSelect+' WHERE w.id=$1 AND w.lifecycle<>\'deleted\'', [id])).rows[0];
}
async function receipt(db, owner, operation, key, body, mutate) {
  if (typeof key!=='string' || key.length<1 || key.length>96)
    return fail(400,'invalid_request','A bounded Idempotency-Key is required.');
  const hash=tokenHash(canonical(body));
  // Serializes identical keys across connections, including absent receipt rows.
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[owner+':'+operation+':'+key]);
  const prior=(await db.query('SELECT * FROM basket_v1.command_receipt WHERE owner_id=$1 AND operation=$2 AND idempotency_key=$3',[owner,operation,key])).rows[0];
  if (prior) return prior.request_hash.trim()===hash ? {status:prior.status,body:prior.response} : fail(409,'conflict','This command key was already used with different content.');
  const result=await mutate();
  // Persist determinate outcomes and the write in one transaction. Temporary
  // contract/release blocks are not permanently cached.
  if (result.status<500) await db.query('INSERT INTO basket_v1.command_receipt(owner_id,operation,idempotency_key,request_hash,status,response) VALUES($1,$2,$3,$4,$5,$6)',[owner,operation,key,hash,result.status,result.body]);
  return result;
}

export function createCoreServer(database) {
  return createServer(async (req,res) => {
    let result;
    try {
      const auth=req.headers.authorization;
      if (typeof auth!=='string' || !/^Bearer [A-Za-z0-9_-]{43}$/.test(auth)) {
        result=fail(401,'unauthenticated','Sign in to access this workspace.');
      } else {
        const hash=tokenHash(auth.slice(7));
        result=await database.transaction(async db => {
          const owner=(await db.query("SELECT basket_v1.authenticate_session($1,'shopping-home-core') AS owner",[hash])).rows[0].owner;
          if (!owner) return fail(401,'unauthenticated','This session is unavailable.');
          await db.query("SELECT set_config('app.user_id',$1,true)",[owner]);
          const url=new URL(req.url,'http://localhost');
          const path=url.pathname;
          if (path.startsWith('/admin/')) return fail(403,'forbidden','Operator access is unavailable to this client.');
          if (req.method==='DELETE' && path==='/session') {
            await db.query('SELECT basket_v1.revoke_session($1,$2)',[hash,owner]);
            return {status:204,body:null};
          }
          if (req.method==='GET' && path==='/watches') {
            for (const k of url.searchParams.keys()) if (!['cursor','limit'].includes(k)) return fail(400,'invalid_request','Unsupported query parameter.');
            const limitText=url.searchParams.get('limit')||'50';
            const cursor=url.searchParams.get('cursor');
            if (!/^[0-9]+$/.test(limitText) || Number(limitText)<1 || Number(limitText)>100 || (cursor && !uuid.test(cursor))) return fail(400,'invalid_request','Invalid page request.');
            const limit=Number(limitText);
            const rows=(await db.query(watchSelect+" WHERE w.lifecycle<>'deleted' AND ($1::uuid IS NULL OR w.id>$1::uuid) ORDER BY w.id LIMIT $2",[cursor,limit+1])).rows;
            const items=rows.slice(0,limit).map(projection);
            return {status:200,body:validResponse('WatchPage',{items,next_cursor:rows.length>limit ? items.at(-1).id:null})};
          }
          if (req.method==='POST' && path==='/watches') {
            const body=await bodyOf(req);
            if (!validators.WatchCreate(body)) return fail(400,'invalid_request','Invalid watch request.');
            if (body.notes && [...body.notes].length>2048) return fail(503,'release_disabled','Long-note round-trip awaits contract review.',{decision:'CD-001'});
            if (body.manual_title && [...body.manual_title].length>256) return fail(503,'release_disabled','Long-title round-trip awaits contract review.',{decision:'CD-002'});
            if (!uuid.test(body.capture_id) || (body.local_variant_id && !uuid.test(body.local_variant_id))) return fail(404,'not_found','Capture unavailable.');
            return receipt(db,owner,'POST /watches',req.headers['idempotency-key'],body,async()=>{
              const c=(await db.query('SELECT * FROM basket_v1.capture WHERE id=$1',[body.capture_id])).rows[0];
              if (!c) return fail(404,'not_found','Capture unavailable.');
              if (body.local_variant_id && (body.local_variant_id!==c.local_variant_id || c.status!=='resolved'))
                return fail(409,'conflict','The selected variant has not been confirmed for this capture.');
              const title=body.manual_title||c.manual_title||'Saved item';
              if ([...title].length>256) return fail(503,'release_disabled','Long-title round-trip awaits contract review.',{decision:'CD-002'});
              const id=randomUUID();
              // Local variant confirmation comes only from the owned capture,
              // never from an owner or source assertion in the request body.
              const inserted=await db.query(`INSERT INTO basket_v1.watch
                (id,owner_id,capture_id,local_variant_id,rule,rule_version,lifecycle,tracking,currency,notes,version,created_at,display_title)
                VALUES($1,$2,$3,$4,$5,1,'active',$6,$7,$8,1,statement_timestamp(),$9)
                ON CONFLICT DO NOTHING RETURNING id`,[id,owner,body.capture_id,body.local_variant_id,body.rule,
                  body.local_variant_id?'confirmed':'manual_only',body.rule.currency,body.notes??null,title]);
              if (!inserted.rows.length) return fail(409,'conflict','This variant already has an active watch.');
              return {status:201,body:validResponse('Watch',projection(await watch(db,id)))};
            });
          }
          const m=path.match(/^\/watches\/([^/]+)$/);
          if (m && !uuid.test(m[1])) return fail(404,'not_found','Item unavailable.');
          if (m && req.method==='GET') {
            const row=await watch(db,m[1]);
            return row ? {status:200,body:validResponse('Watch',projection(row))} : fail(404,'not_found','Item unavailable.');
          }
          if (m && req.method==='PATCH') {
            const body=await bodyOf(req);
            if (!validators.WatchPatch(body)) return fail(400,'invalid_request','Invalid watch update.');
            // The reviewed response cannot represent longer notes; keep the
            // ordinary slice usable without truncation or changing the oracle.
            if (body.notes && [...body.notes].length>2048) return fail(503,'release_disabled','Long-note round-trip awaits contract review.',{decision:'CD-001'});
            if (body.confirmed_variant) return fail(503,'release_disabled','Variant confirmation requires source qualification.');
            return receipt(db,owner,'PATCH '+path,req.headers['idempotency-key'],body,async()=> {
              const row=await watch(db,m[1]);
              if (!row) return fail(404,'not_found','Item unavailable.');
              const updated=await db.query(`UPDATE basket_v1.watch SET notes=$1,rule=$2,
                lifecycle=$3,rule_version=rule_version+$4,version=version+1
                WHERE id=$5 AND version=$6 RETURNING id`,
                [body.notes??row.notes,body.rule??row.rule,body.lifecycle??row.lifecycle,
                 body.rule && canonical(body.rule)!==canonical(row.rule)?1:0,m[1],body.expected_version]);
              if (!updated.rows.length) return fail(409,'conflict','This item changed. Reload before editing.');
              await db.query(`INSERT INTO basket_v1.audit_event(id,actor_id,subject_owner_id,action,resource_ref,redacted_metadata,occurred_at)
                VALUES($1,$2,$2,$3,$4,'{}',statement_timestamp())`,[randomUUID(),owner,Object.hasOwn(body,'notes')?'watch.note':'watch.update',m[1]]);
              return {status:200,body:validResponse('Watch',projection(await watch(db,m[1])))};
            });
          }
          if (path==='/captures/resolve' && req.method==='POST') {
            const body=await bodyOf(req);
            if (!validators.CaptureRequest(body)) return fail(400,'invalid_request','Invalid capture request.');
            return fail(503,'release_disabled','Capture storage and source resolution are not enabled.');
          }
          // No fabricated wallet, source, signup, or scheduler responses.
          return fail(503,'release_disabled','This service capability is not enabled.');
        });
      }
    } catch (e) {
      const malformed=e instanceof SyntaxError || ['body_limit','json_required'].includes(e.message);
      result=fail(malformed?400:503,malformed?'invalid_request':'internal_error',malformed?'Send a bounded JSON request.':'This request could not be completed.');
    }
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
    res.statusCode=result.status;
    res.end(result.body===null?'':JSON.stringify(result.body));
  });
}
