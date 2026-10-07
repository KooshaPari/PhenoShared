const lib=require('./_lib.cjs');
module.exports=async(req,res)=>{
 if(req.method!=='POST')return lib.json(res,405,{error:'METHOD_NOT_ALLOWED',message:'Use a bounded JSON POST, not a private shopping URL in the query string.'});
 try{lib.assertEnabled();if(!String(req.headers?.['content-type']||'').startsWith('application/json'))return lib.json(res,415,{error:'CONTENT_TYPE'});
 let body=req.body;if(typeof body==='string'){if(Buffer.byteLength(body)>5000)throw Error('body');body=JSON.parse(body);}if(!body||typeof body.url!=='string'||body.url.length>4096||Object.keys(body).some(k=>k!=='url'))return lib.json(res,400,{error:'INVALID_INPUT'});
 const url=lib.validateURL(body.url);lib.assertReviewed(url.hostname);const r=await lib.safeFetch(url.href,{authorize:u=>lib.assertReviewed(u.hostname)});lib.assertReviewed(new URL(r.url).hostname);const product=lib.extractProduct(r.html,r.url);return lib.json(res,200,{finalUrl:r.url,hops:r.hops,observedAt:r.observedAt,evidenceHash:r.sha256,product,alertEligible:false,requiresConfirmation:true});
 }catch(e){return lib.json(res,['NOT_ENABLED','POLICY_HOLD'].includes(e.code)?503:502,lib.publicError(e));}
};
