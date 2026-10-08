// Session and uncertain mutation receipts live only in this closure, never browser storage.
export class ServiceError extends Error {
  constructor(status, code) { super(messageFor(status,code)); this.status=status; this.code=code; this.cancelled=code==='session_changed'; }
}
export function messageFor(status,code) {
  if(status===401)return 'Your session ended. Connect again to continue.';
  if(status===409)return 'This item changed. Reload it before saving your edit. Your draft is still here.';
  if(status===404)return 'This item is unavailable in this workspace.';
  if(code==='release_disabled')return 'This action is unavailable. Nothing was silently changed.';
  if(status===400)return 'Check your input and try again.';
  return 'The request could not be confirmed. Retry the same action to safely check its result.';
}
export function createClient(fetcher=globalThis.fetch,makeKey=()=>globalThis.crypto.randomUUID()) {
  let token=null,generation=0; const intents=new Map();
  function forget(){token=null;generation++;intents.clear();}
  return {
    connect(value){if(!/^[A-Za-z0-9_-]{43}$/.test(value))throw new ServiceError(400,'invalid_session');forget();token=value;},
    forget,
    async request(method,path,body) {
      if(!token)throw new ServiceError(401,'unauthenticated');
      const epoch=generation; const serialized=body===undefined?undefined:JSON.stringify(body);
      const signature=method+' '+path+' '+serialized;
      const headers={Authorization:'Bearer '+token};
      if(serialized!==undefined){headers['Content-Type']='application/json';if(!intents.has(signature))intents.set(signature,makeKey());headers['Idempotency-Key']=intents.get(signature);}
      let response;
      try{response=await fetcher('/api'+path,{method,headers,body:serialized,cache:'no-store',credentials:'omit'});}catch{if(epoch!==generation)throw new ServiceError(401,'session_changed');throw new ServiceError(0,'transport_unknown');}
      if(epoch!==generation)throw new ServiceError(401,'session_changed');
      let data=null;
      try{if(response.status!==204)data=await response.json();}catch{if(epoch!==generation)throw new ServiceError(401,'session_changed');throw new ServiceError(0,'invalid_response');}
      // A body can stream long after headers arrive. Recheck before returning
      // private data OR letting an old 401 mutate the current session.
      if(epoch!==generation)throw new ServiceError(401,'session_changed');
      if(response.status===401)forget();
      if(!response.ok)throw new ServiceError(response.status,data?.code);
      // Keep successful receipts too: repeated clicks on an identical intent replay.
      return data;
    }
  };
}
export function publicCapture(source_url,title,size,color,source_type) {
  let parsed;try{parsed=new URL(source_url);}catch{throw new ServiceError(400,'invalid_url');}
  if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password||source_url.length>4096)throw new ServiceError(400,'invalid_url');
  if([...title].length>256)throw new ServiceError(503,'release_disabled');
  return {source_url,source_type,channel:'paste',selection:{quantity:1,...(size?{size}:{}),...(color?{color}:{})},manual_title:title||null};
}
export function priceLabel(watch) {
  if(!watch.last_price)return 'Price unknown';
  return new Intl.NumberFormat('en',{style:'currency',currency:watch.last_price.currency}).format(watch.last_price.amount_minor/100);
}
