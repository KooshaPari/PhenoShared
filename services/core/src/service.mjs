import { createServer } from 'node:http';
import { postgresRepository } from './adapters/postgres-repository.mjs';
import { salesRepository } from './adapters/sales-repository.mjs';
import { outboundRepository } from './adapters/outbound-repository.mjs';
import { executeCommand } from './application.mjs';
import { tokenHash, fail } from './result.mjs';
export { tokenHash } from './result.mjs';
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
export function createCoreServer(database, ports={}) {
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
          return executeCommand({...postgresRepository(db),...salesRepository(db),...outboundRepository(db)}, {method:req.method,target:req.url,
            idempotencyKey:req.headers['idempotency-key'],ifMatch:req.headers['if-match'],readBody:()=>bodyOf(req)}, owner, hash, ports);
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
