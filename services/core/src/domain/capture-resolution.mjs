// Controlled acquisition orchestration. No default fetch and no observation creation.
const tracking=new Set(['gclid','fbclid','msclkid','mc_cid','mc_eid']);
const credentials=new Set(['access_token','token','session','sessionid','authorization','password','cookie','code']);
function publicURL(raw) {
 if(typeof raw!=='string'||raw.length>4096)throw Error('invalid_capture_url');
 const u=new URL(raw);
 const host=u.hostname.toLowerCase().replace(/\.$/,'');
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||
 !host.includes('.')||host.includes(':')||/^\d+(?:\.\d+){3}$/.test(host)||(u.port&&!['443','80'].includes(u.port)))throw Error('invalid_capture_url');
 u.hostname=host;
 return u;
}
export function canonicalCaptureURL(raw) {
 const u=publicURL(raw);
 if([...u.searchParams.keys()].some(key=>credentials.has(key.toLowerCase())))throw Error('sensitive_capture_url');
 u.protocol='https:';u.port='';
 for(const key of [...u.searchParams.keys()])if(key.toLowerCase().startsWith('utm_')||tracking.has(key.toLowerCase()))u.searchParams.delete(key);
 u.searchParams.sort();
 // Preserve unknown query parameters and fragments, including variant identity.
 if(u.href.length>2048)throw Error('canonical_url_too_long');
 return u.href;
}
function fallback(body,reason,hops=[],canonical=null) {
 return {status:'manual_only',retailer_id:null,local_product_id:null,local_variant_id:null,
  canonical_url:canonical,selection:structuredClone(body.selection),tracking_verified:false,
  sanitized_hops:hops,failure_code:reason,reason:reason==='resolution_disabled'?
   'Saved manually; source resolution is not enabled.':'Saved manually; source tracking is not verified.'};
}
function allowed(url,policy,now) {
 const parsed=publicURL(url);
 if(parsed.protocol!=='https:')throw Error('insecure_acquisition_url');
 if(!Array.isArray(policy.allowedHosts)||!policy.allowedHosts.some(host=>host===parsed.hostname))throw Error('capture_host_not_authorized');
 if(policy.expiresAt&&!Number.isFinite(Date.parse(policy.expiresAt)))throw Error('capture_policy_invalid');
 if(policy.expiresAt&&Date.parse(policy.expiresAt)<=Date.parse(now))throw Error('capture_policy_expired');
 if(policy.permittedUse!=='capture_resolution')throw Error('capture_use_not_authorized');
 return parsed.href;
}
function preservesVariant(source,canonical,selection) {
 const a=new URL(source),b=new URL(canonical);
 for(const key of ['variant','variant_id','sku','size','color'])if(a.searchParams.has(key)&&a.searchParams.get(key)!==b.searchParams.get(key))return false;
 const chosen=selection.retailer_variant_key;
 if(chosen&&b.searchParams.has('variant')&&b.searchParams.get('variant')!==chosen)return false;
 return true;
}
export async function resolveCapture(body,{acquire,policy,now=new Date().toISOString()}={}) {
 if(!body?.selection||!Number.isInteger(body.selection.quantity)||body.selection.quantity<1)throw TypeError('Capture selection required');
 publicURL(body.source_url);
 if(typeof acquire!=='function'||!policy)return fallback(body,'resolution_disabled');
 if(!Number.isFinite(Date.parse(now)))throw TypeError('Valid capture clock required');
 const hops=[],seen=new Set();
 let current=body.source_url;
 const maxHops=Number.isInteger(policy.maxHops)?Math.min(4,Math.max(0,policy.maxHops)):4;
 const timeoutMs=Number.isInteger(policy.timeoutMs)?Math.min(5000,Math.max(1,policy.timeoutMs)):2000;
 const deadline=Date.now()+timeoutMs;
 try {
  for(let redirects=0;redirects<=maxHops;redirects++) {
   current=allowed(current,policy,now);
   const safe=canonicalCaptureURL(current);
   if(seen.has(current))return fallback(body,'capture_redirect_loop',hops);
   seen.add(current);
   const controller=new AbortController();
   const remaining=deadline-Date.now();if(remaining<=0)return fallback(body,'capture_timeout',hops);
   let timer;
   const response=await Promise.race([
    Promise.resolve().then(()=>acquire({url:current,selection:structuredClone(body.selection),context:structuredClone(policy.context||{}),redirect:'manual',signal:controller.signal})),
    new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('capture_timeout'))},remaining)})
   ]).finally(()=>clearTimeout(timer));
   if(!response||!Number.isInteger(response.status)||response.status<100||response.status>599)return fallback(body,'invalid_acquisition_response',hops);
   hops.push({url:safe,status:response.status,observed_at:new Date(now).toISOString()});
   if([301,302,303,307,308].includes(response.status)) {
    if(redirects===maxHops)return fallback(body,'capture_redirect_limit',hops);
    if(typeof response.location!=='string')return fallback(body,'capture_redirect_missing',hops);
    current=new URL(response.location,current).href;continue;
   }
   if(response.status<200||response.status>=300)return fallback(body,'source_http_'+response.status,hops);
   const target=response.canonical_url?allowed(new URL(response.canonical_url,current).href,policy,now):current;
   const canonical=canonicalCaptureURL(target);
   if(!preservesVariant(current,canonical,body.selection))return fallback(body,'capture_variant_conflict',hops);
   // The canonical hint is provenance, never proof of selected-size stock/price.
   if(canonical!==safe)hops.push({url:canonical,status:response.status,observed_at:new Date(now).toISOString()});
   return fallback(body,'tracking_unqualified',hops,canonical);
  }
 } catch(error) {
  const safeReasons=new Set(['capture_timeout','invalid_capture_url','sensitive_capture_url','insecure_acquisition_url','capture_host_not_authorized','capture_policy_expired','capture_policy_invalid','capture_use_not_authorized','canonical_url_too_long']);
  return fallback(body,safeReasons.has(error.message)?error.message:'capture_acquisition_failed',hops);
 }
 return fallback(body,'capture_redirect_limit',hops);
}
