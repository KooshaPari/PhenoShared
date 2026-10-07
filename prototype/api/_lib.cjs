'use strict';
// Read-only acquisition boundary. No arbitrary ports, sessions, purchase actions or paid proxy fallback.
const crypto=require('node:crypto'), dns=require('node:dns').promises, net=require('node:net'), https=require('node:https');
const RETAILERS={
 'skims-shirt':{kind:'product',url:'https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot',retailer:'SKIMS',expected:['COTTON JERSEY','long sleeve t-shirt']},
 'schutz-scarlett':{kind:'product',url:'https://schutz-shoes.com/products/scarlett-sling-mid-patent-leather-sandal-p24-heel-height-mid-s2211800020005',retailer:'Schutz',expected:['Scarlett Sling Mid','158']},
 'nordstrom-scarlett':{kind:'product',url:'https://www.nordstrom.com/s/scarlett-mid-slingback-sandal-women/8349484?color=001&fashioncolor=Black',retailer:'Nordstrom',expected:['Scarlett Mid Slingback','158']},
 'bloom-friends':{kind:'promotion',url:'https://www.bloomingdales.com/shop/coupons-sales-promotions',retailer:"Bloomingdale's",expected:['Friends & Family']},
 'sephora-points':{kind:'promotion',url:'https://www.sephora.com/beauty/point-multiplier-event',retailer:'Sephora',expected:['Point Multiplier Event']},
 'nordstrom-clearance':{kind:'promotion',url:'https://www.nordstrom.com/browse/customer-service/policy/promo-terms-conditions',retailer:'Nordstrom',expected:['Extra 20% Off Clearance']}
};
const DOMAIN_TO_RETAILER={'skims.com':'SKIMS','schutz-shoes.com':'Schutz','nordstrom.com':'Nordstrom','meshki.us':'MESHKI','aloyoga.com':'Alo Yoga','vuoriclothing.com':'Vuori','sephora.com':'Sephora','bananarepublic.gap.com':'Banana Republic','bloomingdales.com':"Bloomingdale's"};
const CREATOR_DOMAINS=new Set(['shopmy.us','go.shopmy.us','ltk.app','shopltk.com']);
const LIMITS=Object.freeze({milliseconds:8000,maxBytes:2500000,maxRedirects:5});
function error(code,message){return Object.assign(new Error(message),{code});}
function rootHost(h){return h.toLowerCase().replace(/^www\./,'');}
function isAllowedHost(h){return !!DOMAIN_TO_RETAILER[rootHost(h)]||CREATOR_DOMAINS.has(rootHost(h));}
function isPrivateIp(ip){
 const family=net.isIP(ip);
 if(family===4){const [a,b,c]=ip.split('.').map(Number);return a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113);}
 if(family===6){const v=ip.toLowerCase();if(v.startsWith('::ffff:')){const tail=v.slice(7);if(net.isIP(tail)===4)return isPrivateIp(tail);const parts=tail.split(':');if(parts.length===2&&parts.every(x=>/^[0-9a-f]{1,4}$/.test(x))){const n=parseInt(parts[0],16)*65536+parseInt(parts[1],16);return isPrivateIp([n>>>24,(n>>>16)&255,(n>>>8)&255,n&255].join('.'));}return true;}const first=parseInt(v.split(':')[0]||'0',16);return first<0x2000||first>0x3fff||v.startsWith('2001:db8:')||v.startsWith('2001:0:')||v.startsWith('2002:');}
 return true;
}
function validateURL(input){if(typeof input!=='string'||input.length>4096)throw error('UNSAFE_URL','Invalid URL length.');let u;try{u=new URL(input);}catch{throw error('UNSAFE_URL','Invalid URL.');}if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443')||!isAllowedHost(u.hostname))throw error('UNSAFE_URL','Only approved HTTPS retail hosts on port 443 are supported.');u.hash='';return u;}
function bounded(p,deadline){const remaining=deadline-Date.now();if(remaining<=0)return Promise.reject(error('TIMEOUT','Acquisition deadline reached.'));let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(error('TIMEOUT','Acquisition deadline reached.')),remaining);})]).finally(()=>clearTimeout(timer));}
async function assertPublicHost(host,deadline=Date.now()+LIMITS.milliseconds,lookup=dns.lookup.bind(dns)){const rows=await bounded(Promise.resolve().then(()=>lookup(host,{all:true,verbatim:true})),deadline);if(!Array.isArray(rows)||!rows.length||rows.some(r=>isPrivateIp(r.address)))throw error('UNSAFE_HOST','Destination is not entirely public.');return rows;}
function requestPinned(u,address,deadline,maxBytes){return new Promise((resolve,reject)=>{
 let settled=false,req,timer;const finish=(e,r)=>{if(settled)return;settled=true;clearTimeout(timer);if(e){req?.destroy();reject(e);}else resolve(r);};
 const lookup=(_host,opts,cb)=>{if(typeof opts==='function'){cb=opts;opts={};}if(opts?.all)cb(null,[address]);else cb(null,address.address,address.family);};
 req=https.request(u,{method:'GET',agent:false,lookup,servername:u.hostname,headers:{'User-Agent':'ShoppingHomeQualification/1.3 (read-only)','Accept':'text/html,application/ld+json,application/json;q=0.8','Accept-Encoding':'identity'}},res=>{
  const headers=res.headers,status=res.statusCode||0;if(status>=300&&status<400){res.destroy();finish(null,{status,headers,body:''});return;}
  if(status<200||status>=300){res.destroy();finish(error('SOURCE_HTTP',`Source returned HTTP ${status}.`));return;}
  if(headers['content-encoding']&&headers['content-encoding']!=='identity'){res.destroy();finish(error('UNSUPPORTED_ENCODING','Compressed response was not requested.'));return;}
  if(!/^(text\/html|application\/(json|ld\+json|xhtml\+xml))(;|$)/i.test(String(headers['content-type']||''))){res.destroy();finish(error('UNSUPPORTED_CONTENT','Source is not a supported page/data document.'));return;}
  let size=0;const chunks=[];res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){res.destroy();finish(error('TOO_LARGE','Source body exceeds its budget.'));}else chunks.push(chunk);});res.on('error',e=>finish(e));res.on('end',()=>finish(null,{status,headers,body:Buffer.concat(chunks).toString('utf8')}));
 });timer=setTimeout(()=>finish(error('TIMEOUT','Total acquisition deadline reached.')),Math.max(1,deadline-Date.now()));req.on('error',e=>finish(e));req.end();
});}
async function safeFetch(input,options={}){
 const limits={...LIMITS,...options.limits};const deadline=Date.now()+limits.milliseconds;let u=validateURL(input);const hops=[];
 for(let i=0;i<=limits.maxRedirects;i++){
  // Validate every hop and pin the *same* vetted DNS result into TLS connection lookup.
  u=validateURL(u.href);if(options.authorize)options.authorize(u);const rows=await assertPublicHost(u.hostname,deadline,options.lookup||dns.lookup.bind(dns));
  const response=await bounded((options.transport||requestPinned)(u,rows[0],deadline,limits.maxBytes),deadline);
  if(Buffer.byteLength(response.body||'')>limits.maxBytes)throw error('TOO_LARGE','Source body exceeds its budget.');
  hops.push({host:u.hostname,status:response.status}); // Do not retain private query strings in logs.
  if(response.status>=300&&response.status<400){if(!response.headers.location)throw error('BAD_REDIRECT','Redirect has no location.');if(i===limits.maxRedirects)throw error('TOO_MANY_REDIRECTS','Redirect budget exceeded.');u=validateURL(new URL(response.headers.location,u).href);continue;}
  return {html:response.body,body:response.body,url:u.href,finalUrl:u.href,status:response.status,hops,observedAt:new Date().toISOString(),sha256:sha256(response.body)};
 }
 throw error('TOO_MANY_REDIRECTS','Redirect budget exceeded.');
}
function cleanText(s){return s.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();}
function sha256(s){return crypto.createHash('sha256').update(s).digest('hex');}
function parsePrice(v){if(typeof v==='boolean'||v===null||v===undefined)return null;if(typeof v==='number')return Number.isFinite(v)&&v>=0&&v<=1e9&&Number.isInteger(Math.round(v*10000)/100)?v:null;if(typeof v!=='string'||!/^\d+(?:\.\d{1,2})?$/.test(v))return null;const n=Number(v);return Number.isFinite(n)&&n<=1e9?n:null;}
function stockFrom(v){const s=String(v??'').toLowerCase().replace(/^https?:\/\/schema.org\//,'');return ({instock:'in_stock',outofstock:'out_of_stock',soldout:'out_of_stock',preorder:'preorder',backorder:'backorder'})[s]||'unknown';}
function products(x,out=[],depth=0){if(depth>12||!x||typeof x!=='object')return out;if(Array.isArray(x)){for(const a of x.slice(0,100))products(a,out,depth+1);}else{const type=x['@type'];if(type==='Product'||(Array.isArray(type)&&type.includes('Product')))out.push(x);for(const k of ['@graph','mainEntity','itemListElement'])products(x[k],out,depth+1);}return out;}
function ldJsonProduct(html){const all=[];for(const m of [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].slice(0,20)){try{products(JSON.parse(m[1].trim()),all);}catch{}}return all.length===1?all[0]:null;}
function meta(html,key){const esc=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');for(const p of [new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']+)["']`,'i'),new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${esc}["']`,'i')]){const m=html.match(p);if(m)return m[1];}return null;}
function extractProduct(html,url){
 const p=ldJsonProduct(html),offers=p?.offers;let o=Array.isArray(offers)?(offers.length===1?offers[0]:null):offers;
 if(o&&o['@type']!=='Offer')o=null;const name=String(p?.name||meta(html,'og:title')||'').trim()||null;
 return {name,price:parsePrice(o?.price),currency:/^[A-Z]{3}$/.test(String(o?.priceCurrency||''))?o.priceCurrency:null,availability:stockFrom(o?.availability),image:Array.isArray(p?.image)?p.image[0]:p?.image||meta(html,'og:image')||null,sku:p?.sku||null,url,variantSpecific:false,alertEligible:false,method:p?'json_ld':'metadata_only',scope:'product_level_candidate',qualification:'Exact variant, region, seller and currency still require a qualified adapter.'};
}
function extractPromotion(html,def){const text=cleanText(html);return {title:def.expected[0],matches:def.expected.map(s=>({text:s,found:text.toLowerCase().includes(s.toLowerCase())})),verified:false,qualification:'Text match only. Current dates, applicability and exclusions require validation before publication.',excerpt:text.slice(0,600)};}
function assertEnabled(env=process.env){if(env.BASKET_SOURCE_FETCH_ENABLED!=='true')throw error('NOT_ENABLED','Live source checking is not enabled in this deployment. Saved source records remain dated snapshots.');}
function assertReviewed(host,env=process.env){const allowed=String(env.BASKET_REVIEWED_SOURCE_HOSTS||'').split(',').map(x=>rootHost(x.trim()));if(!allowed.includes(rootHost(host)))throw error('POLICY_HOLD','This source has no configured review record.');}
function json(res,status,body){res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.statusCode=status;res.end(JSON.stringify(body));}
function publicError(e){return {error:e.code||'SOURCE_UNAVAILABLE',message:['NOT_ENABLED','POLICY_HOLD','UNSAFE_URL','UNSAFE_HOST','TIMEOUT','TOO_LARGE','UNSUPPORTED_CONTENT','UNSUPPORTED_ENCODING','TOO_MANY_REDIRECTS','SOURCE_HTTP'].includes(e.code)?e.message:'The source could not be checked. No observation was accepted.'};}
module.exports={RETAILERS,DOMAIN_TO_RETAILER,CREATOR_DOMAINS,LIMITS,rootHost,isAllowedHost,isPrivateIp,validateURL,assertPublicHost,requestPinned,safeFetch,parsePrice,stockFrom,cleanText,sha256,ldJsonProduct,extractProduct,extractPromotion,assertEnabled,assertReviewed,json,publicError};
