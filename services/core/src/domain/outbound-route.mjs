// A disclosed user navigation handoff, never enrollment, affiliate injection or checkout.
export class OutboundError extends Error {
 constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
function reject(status,code,message){throw new OutboundError(status,code,message)}
function destination(raw,policy) {
 let url;try{url=new URL(raw)}catch{reject(503,'route_unavailable','The saved route is unavailable.')}
 const host=url.hostname.toLowerCase().replace(/\.$/,'');
 if(typeof raw!=='string'||raw.length>4096||url.protocol!=='https:'||url.username||url.password||
  host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||!host.includes('.')||host.includes(':')||
  /^\d+(?:\.\d+){3}$/.test(host)||(url.port&&url.port!=='443'))reject(503,'route_unavailable','The saved route is not a permitted public HTTPS link.');
 if(!Array.isArray(policy.allowedHosts)||!policy.allowedHosts.includes(host))reject(503,'route_unavailable','This destination is not authorized for handoff.');
 const secretKeys=new Set(['access_token','token','session','sessionid','authorization','password','cookie']);
 if([...url.searchParams.keys()].some(key=>secretKeys.has(key.toLowerCase())))reject(503,'route_unavailable','The saved route contains private access material.');
 return raw;
}
export function prepareOutboundRoute(body,target,{ownerId,encryption,policy,now=new Date().toISOString(),id,policyFingerprint}={}) {
 if(!target||target.owner_id!==ownerId)reject(404,'not_found','Saved item unavailable.');
 if(target.lifecycle==='deleted'||target.deletion_requested_at)reject(404,'not_found','Saved item unavailable.');
 if(Number(target.version)!==body.expected_version)reject(409,'conflict','This saved item changed. Reload before continuing.');
 if(body.watch_id!==target.id||body.offer_id!==null||body.alert_id!==null)reject(400,'invalid_request','Choose one saved item for this handoff.');
 if(typeof body.user_gesture_id!=='string'||!body.user_gesture_id.trim()||body.user_gesture_id.length>96)reject(400,'invalid_request','An explicit navigation action is required.');
 const instant=Date.parse(now);
 if(!Number.isFinite(instant))throw TypeError('Valid outbound clock required');
 if(!policy||policy.permittedUse!=='outbound_handoff'||!policy.authorityRef||
  typeof policy.disclosureVersion!=='string'||body.disclosure_version!==policy.disclosureVersion||
  policy.expiresAt&&(!Number.isFinite(Date.parse(policy.expiresAt))||Date.parse(policy.expiresAt)<=instant))
  reject(503,'route_unavailable','The disclosed route policy is unavailable.');
 if(typeof id!=='string'||!id||typeof policyFingerprint!=='string'||!(/^[a-f0-9]{64}$/).test(policyFingerprint))throw TypeError('Provisioned outbound identity and policy fingerprint required');
 if(body.current_benefit_ref!==null)reject(503,'release_disabled','Current benefit qualification is not enabled.');
 if(body.chosen_route==='basket_affiliate')reject(503,'release_disabled','Basket affiliate enrollment and benefit qualification are not enabled.');
 if(!['source_creator','retailer'].includes(body.chosen_route))reject(400,'invalid_request','Choose an available route.');
 let original;
 try{original=encryption.open(target.original_url_ciphertext,'capture:'+ownerId+':'+target.capture_id)}catch{reject(503,'route_unavailable','The original route cannot be recovered safely.')}
 const preserve=body.chosen_route==='source_creator';
 const url=destination(preserve?original:target.canonical_url,policy);
 const selected=target.selected_variant?.retailer_variant_key;
 if(selected) {
  const variant=new URL(url).searchParams.get('variant');
  if(variant!==null&&variant!==selected)reject(409,'conflict','The destination does not preserve the selected variant.');
  // Original wrappers can retain attribution while leaving final selection
  // unknown. An alternate retailer URL must explicitly preserve its variant.
  if(!preserve&&variant!==selected)reject(409,'conflict','The retailer link does not identify the saved variant. Choose the original route and confirm the variant.');
 }
 const duration=Number.isInteger(policy.ttlSeconds)?Math.min(300,Math.max(1,policy.ttlSeconds)):60;
 const expires_at=new Date(Math.min(instant+duration*1000,policy.expiresAt?Date.parse(policy.expiresAt):Infinity)).toISOString();
 return {response:{id,url,affiliate_applied:false,
   disclosure:preserve?'Opening your saved source link preserves its existing attribution. Basket adds no affiliate attribution. Confirm the saved variant after opening.':
    'You chose the retailer link. Existing creator or portal attribution may not carry over. Basket adds no affiliate attribution.',
   expires_at,requires_user_navigation:true},
  record:{id,owner_id:ownerId,watch_id:target.id,capture_id:target.capture_id,target_version:Number(target.version),
   route_kind:body.chosen_route,affiliate_applied:false,original_route_preserved:preserve&&url===original,
   disclosure_version:body.disclosure_version,user_gesture_id:body.user_gesture_id,benefit_ref:null,agreement_ref:null,
   destination_ref:'capture:'+target.capture_id+':'+body.chosen_route,
   destination_url_ciphertext:encryption.seal(url,'outbound:'+ownerId+':'+id),
   authority_ref:policy.authorityRef,policy_fingerprint:policyFingerprint,
   expires_at,created_at:new Date(instant).toISOString()}};
}
