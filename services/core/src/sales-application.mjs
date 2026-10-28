import {randomUUID} from 'node:crypto';
import {validators} from './contracts.mjs';
import {retailerProjection} from './domain/retailer.mjs';
import {salesOfferProjection} from './domain/sales.mjs';
import {canonical} from './domain/watch.mjs';
import {tokenHash,fail} from './result.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function executeSalesCommand(repo,request,owner,{now=new Date()}={}){
 const url=new URL(request.target,'http://localhost'),match=url.pathname.match(/^\/retailers\/([^/]+)\/(offers|follow)$/);
 if(!match||!(request.method==='GET'&&match[2]==='offers'||request.method==='PUT'&&match[2]==='follow'))return null;
 if(match[2]==='follow')return fail(503,'release_disabled','Retailer follow updates require independent interface review.',{decision:'CR003'});
 const retailer=match[1];if(!uuid.test(retailer)||!await repo.retailerExists(retailer))return fail(404,'not_found','Retailer unavailable.');
 if(match[2]==='offers'){
  for(const key of url.searchParams.keys())if(!['cursor','limit'].includes(key))return fail(400,'invalid_request','Unsupported query parameter.');
  const size=url.searchParams.get('limit')??'50',cursor=url.searchParams.get('cursor');
  if(!/^[0-9]+$/.test(size)||Number(size)<1||Number(size)>100||cursor&&!uuid.test(cursor))return fail(400,'invalid_request','Invalid page request.');
  const rows=await repo.offers(owner,retailer,cursor,Number(size)+1),items=rows.slice(0,Number(size)).map(row=>salesOfferProjection(row,now));
  const body={items,next_cursor:rows.length>Number(size)?items.at(-1).id:null};if(!validators.RetailerOfferPage(body))throw Error('response_contract_violation');
  return {status:200,body};
 }
 if(url.search)return fail(400,'invalid_request','Unsupported query parameter.');
 const body=await request.readBody();if(!validators.FollowRequest(body)||!Number.isSafeInteger(body.expected_version))return fail(400,'invalid_request','Invalid follow request.');
 const key=request.idempotencyKey;if(typeof key!=='string'||!key.length||key.length>96)return fail(400,'invalid_request','Idempotency-Key required.');
 const operation='PUT '+url.pathname,hash=tokenHash(canonical(body));await repo.lockReceipt(owner,operation,key);
 const prior=await repo.priorReceipt(owner,operation,key);if(prior)return prior.request_hash.trim()===hash?{status:prior.status,body:prior.response}:fail(409,'conflict','Command key reused.');
 const row=await repo.follow({owner,retailer,body});let response;
 if(!row)response=fail(409,'conflict','Follow preferences changed.');else{
  await repo.audit({id:randomUUID(),owner,action:'retailer.follow',resource:retailer});
  const dto=retailerProjection(row);if(!validators.Retailer(dto))throw Error('response_contract_violation');response={status:200,body:dto};
 }
 await repo.saveReceipt(owner,operation,key,hash,response);return response;
}
