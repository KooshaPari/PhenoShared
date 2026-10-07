const lib=require('./_lib.cjs');
module.exports=async(req,res)=>{
 if(req.method!=='GET')return lib.json(res,405,{error:'METHOD_NOT_ALLOWED'});
 try{const id=new URL(req.url,'https://local.invalid').searchParams.get('id'),def=lib.RETAILERS[id];if(!def)return lib.json(res,400,{error:'UNKNOWN_SOURCE'});lib.assertEnabled();lib.assertReviewed(new URL(def.url).hostname);
 const r=await lib.safeFetch(def.url,{authorize:u=>lib.assertReviewed(u.hostname)});return lib.json(res,200,{sourceId:id,retailer:def.retailer,observedAt:r.observedAt,finalUrl:r.url,evidenceHash:r.sha256,hops:r.hops,data:def.kind==='product'?lib.extractProduct(r.html,r.url):lib.extractPromotion(r.html,def),alertEligible:false});
 }catch(e){return lib.json(res,['NOT_ENABLED','POLICY_HOLD'].includes(e.code)?503:502,lib.publicError(e));}
};
