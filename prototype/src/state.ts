import {type AppState,type Watch,type WalletItem,type Alert,type Stock,type Method,ContractError,PROTOTYPE_PROFILE,HOURS,minor,parseMoney,normalizeURL,localIdentity,latest,freshness,qualifies,evaluate,reminderSchedule,updateWallet,daysToExpiry,quietNow,validInstant,validZone,dateKey} from './domain';
import {RETAIL_SOURCES,PRODUCT_SEEDS,SALE_SEEDS} from './real-data';

export const INITIAL_TIME='2026-10-05T19:00:00.000Z';
export const LEGACY_STORAGE_KEY='basket.demonstrator.v1';
export const STORAGE_KEY='shopping-home.drop.workspace.v2';
export const SCHEMA_VERSION=1;
function uid(state:AppState,prefix:string):string {return `${prefix}-${Date.parse(state.now).toString(36)}-${state.revision}-${state.audit.length}-${state.alerts.length}`;}
function audit(s:AppState,action:string,subjectId:string,detail:string,requirements:string[]):void {s.audit.unshift({id:uid(s,'audit'),at:s.now,action,subjectId,detail,requirementIds:requirements});}
export function makeWatch(id:string,retailer:string,retailerId:string,title:string,variant:string,price:number|null,art:string,url:string,now=INITIAL_TIME,stock:Stock='in_stock',origin:'source'|'founder_prd'|'user'|'scenario'='scenario'):Watch {
 const at=new Date(Date.parse(now)-2*HOURS).toISOString(), variantKey=variant.trim().toLowerCase();
 return {id,retailer,retailerId,title,url,originalURL:url,variant,variantKey,art,note:'',addedAt:now,lifecycle:'active',tracking:price===null?'manual_only':'confirmed',baseline:price,floor:price,target:null,currency:'USD',anyDrop:true,restock:true,ruleVersion:1,failures:0,history:price===null?[]:[{id:`${id}-initial`,at,price,currency:'USD',stock,method:'structured_page',confidence:'high',accepted:true,reason:origin==='scenario'?'Scenario baseline.':'Source-backed baseline; see source note.',variantKey,origin}],lastEvaluatedAt:price===null?null:at,lastEvaluatedPrice:price,lastEvaluatedStock:price===null?'unknown':stock};
}
export function makeWallet(id:string,retailer:string,title:string,type:WalletItem['type'],amount:number|null,percent:number|null,expiry:string|null,terms='Manual value; eligibility and balance are not automatically verified in V1.'):WalletItem {
 return {id,retailer,title,type,amount,percent,expiry,zone:'America/Los_Angeles',terms,status:'active',muted:false,windows:[14,7,3,1],revision:1,scheduleRevision:1,deliveredWindows:[],hasDemoCode:false,adjustments:[]};
}
export function initialState():AppState {
 const retailers=RETAIL_SOURCES.map(r=>({id:r.id,name:r.name,initials:r.initials,followed:false,member:false,killed:false,family:r.family,liveQualification:(PRODUCT_SEEDS.some(p=>p.retailerId===r.id)||SALE_SEEDS.some(x=>x.retailerId===r.id)?'refreshable':'not_assessed') as 'refreshable'|'not_assessed',domains:r.domains,homepage:r.homepage,card:undefined}));
 const watches=PRODUCT_SEEDS.map((p,i)=>{
   const w=makeWatch(`w-${p.id}`,p.retailer,p.retailerId,p.title,p.variant,p.price,i===0?'shirt':'shoe',p.url,INITIAL_TIME,p.stock,p.sourceClass==='official_page'?'source':'founder_prd');
   w.imageUrl=p.imageUrl; w.imageSource=p.imageSource; w.liveSourceId=p.liveSourceId; w.sourceNote=p.sourceNote;
   const obs=w.history[0]; if(obs){obs.at=p.observedAt;obs.sourceUrl=p.url;obs.sourceCheckedAt=p.sourceClass==='official_page'?'2026-10-05':'2026-10-04';obs.reason=p.sourceNote;}
   w.addedAt='2026-10-04T19:00:00.000Z';w.lastEvaluatedAt=p.observedAt;w.lastEvaluatedPrice=p.price;w.lastEvaluatedStock='unknown';
   // Historical source reports are reference evidence, not a current exact-variant qualification.
   w.tracking='manual_only';w.baseline=null;w.floor=null;w.lastEvaluatedAt=null;w.lastEvaluatedPrice=null;
   if(obs){obs.accepted=false;obs.confidence='low';obs.stock='unknown';obs.reason='Historical source report only; current exact-variant inventory and price are not qualified. '+p.sourceNote;}
   return w;
 });
 const wallet:WalletItem[]=[];
 const sales=SALE_SEEDS.map(x=>({id:x.id,retailerId:x.retailerId,title:x.title,subtitle:x.subtitle,terms:x.terms,starts:x.starts,ends:x.ends,region:x.region,verified:false,major:true,sourceIds:[x.sourceUrl],sourceUrl:x.sourceUrl,sourceLabel:x.sourceLabel,checkedAt:x.checkedAt}));
 const s:AppState={version:1,revision:0,now:INITIAL_TIME,retailers,watches,wallet,sales,alerts:[],audit:[],settings:{timezone:'America/Los_Angeles',density:'comfortable',sort:'recent',quietStart:22,quietEnd:8,quietEnabled:true},saleEpisodeKeys:[]};
 audit(s,'source.seeded','workspace','Loaded dated public source references. No personal memberships, card or wallet value is assigned to the viewer. No live monitoring is scheduled.',['G1','G2','WL-01','RS-01','WA-01']);
 return s;
}
export interface ObserveInput {price:number|null;stock:Stock;method?:Method;conflict?:boolean;wrongVariant?:boolean;at?:string;currency?:string;id?:string;origin?:'source'|'founder_prd'|'user'|'scenario';sourceUrl?:string;sourceCheckedAt?:string}
export function observe(s:AppState,id:string,input:ObserveInput):AppState {
 const state=structuredClone(s),idx=state.watches.findIndex(w=>w.id===id),w=state.watches[idx];
 if(!w) throw new ContractError('Watch not found.');
 const retailer=state.retailers.find(r=>r.id===w.retailerId);
 if(retailer?.killed||w.lifecycle!=='active') {audit(state,'check.suppressed',id,retailer?.killed?'Source kill switch is active.':'Watch is not active.',['OP-01','WL-05']); return state;}
 const prev=latest(w),at=input.at??new Date(Math.max(Date.parse(state.now),Date.parse(prev?.at??state.now))+1000).toISOString();
 if(!input.at) state.now=at;
 validInstant(at);
 const method=input.method??'structured_page';
 const q=qualifies({price:input.price,currency:input.currency??'USD',variantConfirmed:w.tracking==='confirmed',contextMatches:!input.wrongVariant,conflict:!!input.conflict,method,previousPrice:prev?.price??null,previousCurrency:prev?.currency});
 if(Date.parse(at)>Date.parse(state.now)+5*60_000){q.accepted=false;q.confidence='low';q.reason='Future-dated evidence is quarantined.';}
 const obs={id:input.id??uid(state,'obs'),at,price:input.price,currency:input.currency??'USD',stock:input.stock,method,...q,variantKey:input.wrongVariant?'different-variant':w.variantKey,origin:input.origin??'scenario' as const,sourceUrl:input.sourceUrl,sourceCheckedAt:input.sourceCheckedAt};
 if(w.history.some(o=>o.id===obs.id)) {audit(state,'observation.duplicate',id,'Repeated observation ID ignored.',['OP-04']); return state;}
 const next={...w,history:[...w.history,obs],failures:q.accepted&&(!prev||Date.parse(at)>Date.parse(prev.at))?0:w.failures};
 const result=evaluate(next,obs,state.now);state.watches[idx]=result.watch;
 if(result.event&&!state.alerts.some(a=>a.id===result.event!.id)){
   result.event.delivery=quietNow(state.now,state.settings.timezone,state.settings.quietEnabled,state.settings.quietStart,state.settings.quietEnd)?'held':'preview';
   state.alerts.unshift(result.event);
 }
 audit(state,q.accepted?'observation.accepted':'observation.quarantined',id,q.reason+(result.event?` Event reasons: ${result.event.reasons.join(', ')}.`:' No new alert episode.'),['PE-02','PE-03','PE-04','OP-04']);
 return state;
}
export function checkFailed(s:AppState,id:string):AppState {
 const state=structuredClone(s),w=state.watches.find(x=>x.id===id);
 if(!w) throw new ContractError('Watch not found.');
 w.failures++;audit(state,'check.failed',id,'Simulated source failure; last accepted value retained.',['PE-06']);return state;
}
export function runReminders(s:AppState):AppState {
 const state=structuredClone(s);
 for(const item of state.wallet){
   for(const job of reminderSchedule(item,state.now)) {
     if(Date.parse(job.at)>Date.parse(state.now)||item.deliveredWindows.includes(job.key)) continue;
     item.deliveredWindows.push(job.key);
     const event:Alert={id:`reminder:${job.key}`,kind:'wallet',subjectId:item.id,title:item.title,body:`${item.retailer}: value is valid through ${item.expiry}. ${job.window}-day window${job.catchUp?' (catch-up)':''}.`,at:state.now,reasons:['wallet_expiry'],evidenceIds:[`${item.id}:schedule-${item.scheduleRevision}`],baseline:null,price:null,ruleVersion:item.scheduleRevision,delivery:quietNow(state.now,state.settings.timezone,state.settings.quietEnabled,state.settings.quietStart,state.settings.quietEnd)?'held':'preview',outcome:'none',confirmedPrice:null,windowDays:job.window};
     if(!state.alerts.some(a=>a.id===event.id))state.alerts.unshift(event);
     audit(state,'reminder.preview',item.id,`Preview generated for window ${job.window}; no email sent.`,['WA-02','OP-04']);
   }
 }
 return state;
}
export function dispatchHeld(s:AppState):AppState {
 const state=structuredClone(s);
 if(quietNow(state.now,state.settings.timezone,state.settings.quietEnabled,state.settings.quietStart,state.settings.quietEnd)) return state;
 for(const a of state.alerts.filter(x=>x.delivery==='held')) {
   let eligible=false;
   if(a.kind==='wallet') {
     const w=state.wallet.find(x=>x.id===a.subjectId);
     eligible=!!w&&w.scheduleRevision===a.ruleVersion&&w.status==='active'&&!w.muted&&w.expiry!==null&&(daysToExpiry(w.expiry,state.now,w.zone)??-1)>=0;
   } else if(a.kind==='price'||a.kind==='stock') {
     const w=state.watches.find(x=>x.id===a.subjectId),o=w?latest(w):null;
     eligible=!!w&&w.lifecycle==='active'&&w.ruleVersion===a.ruleVersion&&w.tracking==='confirmed'&&!!o&&o.price!==null&&a.price!==null&&o.price<=a.price&&freshness(o.at,state.now,w.failures)==='fresh'&&!state.retailers.find(r=>r.id===w.retailerId)?.killed&&(!a.reasons.includes('restock')||o.stock==='in_stock');
   } else {
     const sale=state.sales.find(x=>x.id===a.subjectId);
     eligible=!!sale&&sale.verified&&sale.major&&!!state.retailers.find(r=>r.id===sale.retailerId&&r.followed&&!r.killed)&&(!sale.ends||sale.ends>=localDateSafe(state));
   }
   a.delivery=eligible?'preview':'dismissed';
   audit(state,eligible?'delivery.preview':'delivery.suppressed',a.id,eligible?'Quiet hours ended; trigger revalidated for preview.':'Trigger no longer valid; delayed preview suppressed.',['OP-04','WA-03']);
 }
 return state;
}
function localDateSafe(s:AppState):string {return new Intl.DateTimeFormat('sv-SE',{timeZone:s.settings.timezone}).format(new Date(s.now));}
export function digest(s:AppState):AppState {
 const state=structuredClone(s),day=localDateSafe(state);
 for(const sale of state.sales) {
   const r=state.retailers.find(x=>x.id===sale.retailerId),key=`sale:${sale.id}:${sale.starts}`;
   if(!r?.followed||r.killed||!sale.verified||!sale.major||sale.starts>day||(sale.ends&&sale.ends<day)||state.saleEpisodeKeys.includes(key))continue;
   state.saleEpisodeKeys.push(key);state.alerts.unshift({id:key,kind:'sale',subjectId:sale.id,title:sale.title,body:`${r.name}. ${sale.terms}`,at:state.now,reasons:['major_sale'],evidenceIds:sale.sourceIds,baseline:null,price:null,ruleVersion:1,delivery:'preview',outcome:'none',confirmedPrice:null});
   audit(state,'sale.digest',sale.id,'Source-backed retailer event added once; no inbox connection or email send.',['RS-02','RS-03','RS-04']);
 }
 return state;
}
export type Command =
 | {type:'observe';id:string;input:ObserveInput}
 | {type:'fail';id:string}
 | {type:'time';hours:number}
 | {type:'reminders'} | {type:'digest'} | {type:'dispatch'}
 | {type:'watch.patch';id:string;patch:Partial<Watch>}
 | {type:'watch.delete';id:string}
 | {type:'capture';url:string;originalURL?:string;title:string;variant:string;target:string;note:string}
 | {type:'wallet.save';id?:string;patch:Partial<WalletItem>}
 | {type:'wallet.delete';id:string}
 | {type:'wallet.use';id:string;amount:number}
 | {type:'retailer.toggle';id:string;field:'followed'|'member'|'killed'}
 | {type:'alert.outcome';id:string;outcome:Alert['outcome'];price?:number}
 | {type:'alert.dismiss';id:string}
 | {type:'settings';patch:Partial<AppState['settings']>}
 | {type:'report';id:string;reason:string}
 | {type:'review';id:string;observationId:string;reason:string}
 | {type:'scenario';name:'drops'|'bounce'|'anomaly'|'restock'};
export function command(s:AppState,c:Command):AppState {
 let state=structuredClone(s);
 if(c.type==='observe')state=observe(state,c.id,c.input);
 else if(c.type==='fail')state=checkFailed(state,c.id);
 else if(c.type==='time'){
   if(!Number.isInteger(c.hours)||c.hours<0||c.hours>24*365)throw new ContractError('Advance between zero and 365 days.');
   state.now=new Date(Date.parse(state.now)+c.hours*HOURS).toISOString();state=runReminders(state);state=dispatchHeld(state);
   audit(state,'clock.advanced','workspace',`Demonstration clock advanced ${c.hours} hours. No background scheduler is running.`,['WA-02']);
 }
 else if(c.type==='reminders')state=runReminders(state);
 else if(c.type==='dispatch')state=dispatchHeld(state);
 else if(c.type==='digest')state=digest(state);
 else if(c.type==='capture') {
   const ref=normalizeURL(c.url); if(!c.title.trim())throw new ContractError('Give this saved link a title.');
   const variant=c.variant.trim()||'Not confirmed', variantKey=variant.toLowerCase();
   const existing=state.watches.find(w=>w.url===ref.canonical&&w.variantKey===variantKey);
   if(existing)throw new ContractError(`Already saved: ${existing.title}. Edit the existing item instead.`);
   const retailer=state.retailers.find(r=>r.domains?.some(d=>ref.domain===d||ref.domain.endsWith('.'+d))||r.id===ref.domain.split('.')[0]);
   const w=makeWatch(uid(state,'watch'),retailer?.name??ref.domain,retailer?.id??ref.domain,c.title.trim().slice(0,160),variant,null,'link',ref.canonical,state.now,'unknown');
   w.originalURL=c.originalURL?normalizeURL(c.originalURL).original:ref.original;w.note=c.note.slice(0,1000);w.target=parseMoney(c.target,true);w.tracking=ref.creator?'needs_confirmation':'manual_only';
   state.watches.unshift(w);audit(state,'capture.saved',w.id,ref.creator?'Creator link retained. Network resolution unavailable; paste the direct product URL when available.':'Link saved locally; no live extraction or monitoring promised.',['SF-04','SF-06','SF-07']);
 }
 else if(c.type==='watch.patch') {
   const idx=state.watches.findIndex(w=>w.id===c.id),before=state.watches[idx];if(!before)throw new ContractError('Watch not found.');
   const allowed:Partial<Watch>={};
   for(const k of ['title','variant','target','note','lifecycle','anyDrop','restock'] as const)if(c.patch[k]!==undefined)Object.assign(allowed,{[k]:c.patch[k]});
   if(allowed.target!==undefined&&allowed.target!==null)minor(allowed.target);
   const after={...before,...allowed};
   if(!after.title.trim()||!after.variant.trim())throw new ContractError('Title and selected variant cannot be empty.');
   if(after.variant!==before.variant){after.variantKey=after.variant.trim().toLowerCase();after.tracking='needs_confirmation';after.baseline=null;after.floor=null;after.lastEvaluatedAt=null;after.lastEvaluatedPrice=null;after.lastEvaluatedStock='unknown';}
   if(after.variant!==before.variant||after.target!==before.target||after.anyDrop!==before.anyDrop||after.restock!==before.restock){after.ruleVersion++;if(after.variant===before.variant){after.floor=latest(before)?.price??null;after.lastEvaluatedPrice=latest(before)?.price??null;}}
   state.watches[idx]=after;audit(state,'watch.updated',c.id,'User intent updated. Variant changes require new source evidence.',['WL-03','WL-05','SF-05']);
 }
 else if(c.type==='watch.delete'){
   state.watches=state.watches.filter(w=>w.id!==c.id);state.alerts=state.alerts.filter(a=>a.subjectId!==c.id);state.audit=state.audit.filter(a=>a.subjectId!==c.id);audit(state,'watch.deleted','workspace','A local watch and its related local evidence were deleted.',['WL-05']);
 }
 else if(c.type==='wallet.save') {
   const before=c.id?state.wallet.find(w=>w.id===c.id):undefined;
   if(c.id&&!before)throw new ContractError('Wallet item not found.');
   const base=before??makeWallet(uid(state,'value'),'','',c.patch.type??'credit',0,null,null);
   const after=updateWallet(base,c.patch);
   if(!after.title.trim()||!after.retailer.trim())throw new ContractError('Retailer and title are required.');
   if(before&&before.amount!==after.amount)after.adjustments=[...before.adjustments,{at:state.now,before:before.amount,after:after.amount,reason:'User edited the recorded balance; not merchant-verified.'}];
   if(before)state.wallet[state.wallet.indexOf(before)]=after;else state.wallet.unshift(after);
   audit(state,'wallet.updated',after.id,'Manual value saved; no balance or product-eligibility verification.',['WA-01','WA-02','WA-04']);
 }
 else if(c.type==='wallet.delete'){
   state.wallet=state.wallet.filter(w=>w.id!==c.id);state.alerts=state.alerts.filter(a=>a.subjectId!==c.id);state.audit=state.audit.filter(a=>a.subjectId!==c.id);audit(state,'wallet.deleted','workspace','Local value, reminders and related evidence deleted.',['WA-03','WA-05']);
 }
 else if(c.type==='wallet.use') {
   const w=state.wallet.find(w=>w.id===c.id);if(!w)throw new ContractError('Wallet entry not found.');
   minor(c.amount);if(w.type==='percent'||w.amount===null)throw new ContractError('Mark this percentage offer used instead.');
   if(c.amount<=0||c.amount>w.amount)throw new ContractError('Usage must be greater than zero and no more than the recorded balance.');
   const before=w.amount;w.amount-=c.amount;w.revision++;w.adjustments.push({at:state.now,before,after:w.amount,reason:'User-recorded partial use; not merchant-verified.'});if(w.amount===0)w.status='used';audit(state,'wallet.used',c.id,'Recorded existing value consumed, not a new discount.',['WA-03']);
 }
 else if(c.type==='retailer.toggle'){
   const r=state.retailers.find(r=>r.id===c.id);if(!r)throw new ContractError('Retailer not found.');r[c.field]=!r[c.field];audit(state,`retailer.${c.field}`,c.id,`${c.field} is now ${r[c.field]}. Demo control only.`,[c.field==='killed'?'OP-01':'WL-06']);
 }
 else if(c.type==='alert.dismiss'){
   const a=state.alerts.find(a=>a.id===c.id);if(a)a.delivery='dismissed';
 }
 else if(c.type==='alert.outcome'){
   const a=state.alerts.find(a=>a.id===c.id);if(!a)throw new ContractError('Event not found.');
   if(c.outcome==='bought'&&a.kind!=='price'&&a.kind!=='stock')throw new ContractError('Confirm a purchase from an item event.');
   if(c.outcome==='bought'){if(c.price===undefined)throw new ContractError('Confirm the item price you paid.');minor(c.price);a.confirmedPrice=c.price;const w=state.watches.find(w=>w.id===a.subjectId);if(w)w.lifecycle='bought';}
   else a.confirmedPrice=null;
   state.now=new Date(Date.parse(state.now)+1000).toISOString();a.outcomeAt=state.now;
   a.outcome=c.outcome;audit(state,'outcome.recorded',a.subjectId,`${c.outcome}; self-reported, not an observed transaction.`,['WL-05']);
 }
 else if(c.type==='settings'){
   const next={...state.settings,...c.patch};validZone(next.timezone);
   if(![next.quietStart,next.quietEnd].every(v=>Number.isInteger(v)&&v>=0&&v<=23))throw new ContractError('Quiet hours must be 0–23.');
   state.settings=next;audit(state,'preferences.updated','workspace','Preferences changed; existing value entries retain their own expiry timezone.',['WA-02','WL-02']);
 }
 else if(c.type==='report'){
   if(!state.watches.some(w=>w.id===c.id))throw new ContractError('Watch not found.');
   audit(state,'support.report',c.id,c.reason.slice(0,200),['OP-02']);
 }
 else if(c.type==='review'){
   const w=state.watches.find(w=>w.id===c.id),old=w?.history.find(o=>o.id===c.observationId);
   if(!w||!old||old.accepted||old.price===null||old.variantKey!==w.variantKey||old.currency!==w.currency||w.tracking!=='confirmed'||!c.reason.trim())throw new ContractError('A same-variant quarantined record and explicit review reason are required.');
   // Synthetic review changes evidence class, never edits the original receipt.
   const o={...old,id:uid(state,'correction'),at:new Date(Date.parse(state.now)+1000).toISOString(),accepted:true,confidence:'medium' as const,method:'manual' as const,correctionOf:old.id,reason:`DEMO reviewer corroboration: ${c.reason.slice(0,200)}`};
   state.now=o.at;w.history.push(o);w.failures=0;const r=evaluate(w,o,state.now);state.watches[state.watches.indexOf(w)]=r.watch;if(r.event){r.event.delivery=quietNow(state.now,state.settings.timezone,state.settings.quietEnabled,state.settings.quietStart,state.settings.quietEnd)?'held':'preview';state.alerts.unshift(r.event);}audit(state,'observation.corrected',c.id,'New correction appended. Original rejected receipt remains. Not a production permission or identity override.',['OP-02']);
 }
 else if(c.type==='scenario'){
   const id=uid(state,'scenario'),w=makeWatch(id,'Scenario lab','scenario','Rule lab · $120 item','Blue · M',12000,'shirt','https://example.invalid/basket-rule-lab',state.now,c.name==='restock'?'out_of_stock':'in_stock','scenario');
   state.watches.unshift(w);
   if(c.name==='drops')for(const price of [11000,11000,10500])state=observe(state,id,{price,stock:'in_stock'});
   if(c.name==='bounce')for(const price of [10000,11000,10000])state=observe(state,id,{price,stock:'in_stock'});
   if(c.name==='anomaly')for(const price of [1000,11900])state=observe(state,id,{price,stock:'in_stock'});
   if(c.name==='restock')for(let i=0;i<2;i++)state=observe(state,id,{price:12000,stock:'in_stock'});
   audit(state,'scenario.completed',id,`Scenario ${c.name} executed using the same core rules as the shopper UI.`,['PE-04','OP-04']);
 }
 state.revision=s.revision+1;
 return state;
}
/** Validate persisted/imported data before it can drive rule execution or rendering. */
export function validateState(raw:unknown):AppState {
 if(!raw||typeof raw!=='object')throw new ContractError('Invalid workspace file.');
 const s=raw as AppState;
 if(s.version!==1||!Number.isSafeInteger(s.revision)||s.revision<0)throw new ContractError('Unsupported workspace version.');
 validInstant(s.now);
 for(const k of ['watches','wallet','alerts','audit','sales','retailers','saleEpisodeKeys'] as const)if(!Array.isArray(s[k])||s[k].length>5000)throw new ContractError('Invalid or oversized workspace collection.');
 if(!s.settings||!['comfortable','compact'].includes(s.settings.density)||typeof s.settings.sort!=='string')throw new ContractError('Invalid settings.');validZone(s.settings.timezone);
 for(const h of [s.settings.quietStart,s.settings.quietEnd])if(!Number.isInteger(h)||h<0||h>23)throw new ContractError('Invalid quiet hours.');
 const ids=new Set<string>();
 const str=(v:unknown,max=4096)=>{if(typeof v!=='string'||v.length>max)throw new ContractError('Invalid text field.');};
 for(const w of s.watches){
   str(w.id,200);if(ids.has(w.id))throw new ContractError('Duplicate watch ID.');ids.add(w.id);
   for(const k of ['retailer','retailerId','title','variant','variantKey','art','note','originalURL'] as const)str(w[k]);normalizeURL(w.url);
   for(const u of [w.url,w.originalURL,w.imageUrl])if(u!==undefined)normalizeURL(u);
   validInstant(w.addedAt);if(w.lastEvaluatedAt)validInstant(w.lastEvaluatedAt);
   for(const v of [w.baseline,w.floor,w.target,w.lastEvaluatedPrice])if(v!==null)minor(v);
   if(!/^[A-Z]{3}$/.test(w.currency)||!['active','paused','archived','bought','not_interested'].includes(w.lifecycle)||!['confirmed','needs_confirmation','manual_only'].includes(w.tracking)||!Number.isInteger(w.ruleVersion)||w.ruleVersion<1||!Number.isInteger(w.failures)||w.failures<0||!Array.isArray(w.history)||w.history.length>5000)throw new ContractError('Invalid watch.');
   if(typeof w.anyDrop!=='boolean'||typeof w.restock!=='boolean')throw new ContractError('Invalid watch rules.');
   for(const o of w.history){for(const u of [o.sourceUrl])if(u!==undefined)normalizeURL(u);str(o.id,200);validInstant(o.at);if(o.price!==null)minor(o.price);str(o.reason);str(o.variantKey);if(!['high','medium','low'].includes(o.confidence)||typeof o.accepted!=='boolean'||!['source','founder_prd','user','scenario'].includes(o.origin)||!['in_stock','out_of_stock','preorder','backorder','unknown'].includes(o.stock))throw new ContractError('Invalid observation.');}
 }
 for(const item of s.wallet){for(const k of ['id','retailer','title','terms'] as const)str(item[k]);if(!['credit','percent','dollar_off','gift_card','portal_credit','loyalty'].includes(item.type)||!['active','used','archived'].includes(item.status)||!Array.isArray(item.adjustments)||!Array.isArray(item.deliveredWindows))throw new ContractError('Invalid Wallet entry.');updateWallet(item,{});reminderSchedule(item,s.now);}
 for(const a of s.alerts){for(const k of ['id','title','body','subjectId'] as const)str(a[k]);validInstant(a.at);if(a.outcomeAt)validInstant(a.outcomeAt);for(const v of [a.price,a.baseline,a.confirmedPrice])if(v!==null)minor(v);if(!Array.isArray(a.reasons)||!Array.isArray(a.evidenceIds)||!['price','stock','wallet','sale'].includes(a.kind)||!['preview','held','dismissed'].includes(a.delivery)||!['none','useful','not_useful','bought'].includes(a.outcome))throw new ContractError('Invalid event.');a.reasons.forEach(v=>str(v));a.evidenceIds.forEach(v=>str(v));}
 for(const r of s.retailers){if(r.homepage!==undefined)normalizeURL(r.homepage);str(r.id);str(r.name);str(r.initials);for(const k of ['followed','member','killed'] as const)if(typeof r[k]!=='boolean')throw new ContractError('Invalid retailer flags.');}
 for(const sale of s.sales){for(const k of ['id','retailerId','title','subtitle','terms','region'] as const)str(sale[k]);dateKey(sale.starts);if(sale.ends)dateKey(sale.ends);if(!Array.isArray(sale.sourceIds))throw new ContractError('Invalid sale evidence.');sale.sourceIds.forEach(u=>normalizeURL(u));if(sale.sourceUrl)normalizeURL(sale.sourceUrl);}
 for(const a of s.audit){for(const k of ['id','action','subjectId','detail'] as const)str(a[k]);validInstant(a.at);if(!Array.isArray(a.requirementIds))throw new ContractError('Invalid audit record.');}
 return structuredClone(s);
}
export function exportEnvelope(s:AppState):object {return {format:'basket-demo-export',profile:PROTOTYPE_PROFILE,exportedAt:new Date().toISOString(),warning:'Local demonstration data; not encrypted. No real coupon secrets belong in this file.',workspace:s};}
export function importEnvelope(raw:unknown):AppState {if(!raw||typeof raw!=='object'||(raw as {format?:string}).format!=='basket-demo-export')throw new ContractError('Choose a Basket demonstration export.');return validateState((raw as {workspace:unknown}).workspace);}
export function watchIdentity(w:Watch):string{return localIdentity(w.retailerId,w.url,w.variantKey);}

/** Consumer import never upgrades foreign data into verified market evidence or monitoring. */
export function importForPreview(raw:unknown):AppState {
 const s=importEnvelope(raw);s.now=new Date().toISOString();s.revision++;
 for(const w of s.watches){w.tracking='manual_only';w.baseline=null;w.floor=null;w.lastEvaluatedAt=null;w.lastEvaluatedPrice=null;w.lastEvaluatedStock='unknown';for(const o of w.history){o.accepted=false;o.confidence='low';o.reason='Imported reference; requalification required. '+o.reason;}}
 for(const sale of s.sales)sale.verified=false;
 for(const a of s.alerts)a.delivery='dismissed';
 audit(s,'workspace.import-reviewed','workspace','Explicit user import; retains manual values and history as references, disables inherited tracking and old notifications.',['SH-OPS-MIG-001']);
 return s;
}
