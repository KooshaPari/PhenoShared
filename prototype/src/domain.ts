/** Basket's deterministic V1 rules. No network, UI, storage, payment or model authority. */
export type Stock = 'in_stock' | 'out_of_stock' | 'preorder' | 'backorder' | 'unknown';
export type Freshness = 'fresh' | 'recent' | 'stale' | 'unknown';
export type Quality = 'high' | 'medium' | 'low';
export type Lifecycle = 'active' | 'paused' | 'archived' | 'bought' | 'not_interested';
export type Tracking = 'confirmed' | 'needs_confirmation' | 'manual_only';
export type ValueType = 'credit' | 'percent' | 'dollar_off' | 'gift_card' | 'portal_credit' | 'loyalty';
export type Method = 'feed' | 'structured_page' | 'adapter' | 'browser' | 'manual';
export class ContractError extends Error { constructor(message: string) { super(message); this.name = 'ContractError'; } }
export const HOURS = 3_600_000;
export const DAYS = 24 * HOURS;
export const PROTOTYPE_PROFILE = Object.freeze({id:'BASKET-V1-SOURCE-0.2',release:'V1',data:'source-backed-seeds+optional-live-refresh',storage:'browser-local',inference:false,networkAcquisition:'same-origin-source-api-when-deployed',emailDelivery:false,checkout:false,authentication:false});

export function minor(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new ContractError('Use a nonnegative, safe integer amount in cents.');
  return value;
}
export function parseMoney(value: string, optional = false): number | null {
  const s = value.trim();
  if (s === '' && optional) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) throw new ContractError('Enter a dollar amount with at most two decimal places.');
  const [d, c=''] = s.split('.');
  return minor(Number(d) * 100 + Number(c.padEnd(2, '0')));
}
export function validInstant(s: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s) || !Number.isFinite(Date.parse(s))) throw new ContractError('A timezone-aware timestamp is required.');
  return Date.parse(s);
}
export function validZone(zone: string): string {
  try { new Intl.DateTimeFormat('en-US', {timeZone:zone}).format(); } catch { throw new ContractError('Choose a valid named timezone.'); }
  return zone;
}
export function localDate(instant: string, zone: string): string {
  validInstant(instant); validZone(zone);
  const p = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(instant));
  const g=(key:string)=>p.find(x=>x.type===key)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
export function dateKey(s: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(`${s}T00:00:00Z`)) || new Date(`${s}T00:00:00Z`).toISOString().slice(0,10)!==s) throw new ContractError('Enter a valid calendar date.');
  return s;
}
export function shiftDate(s: string, days: number): string {
  dateKey(s); if (!Number.isInteger(days) || Math.abs(days)>36_500) throw new ContractError('Invalid day offset.');
  return new Date(Date.parse(s+'T00:00:00Z')+days*DAYS).toISOString().slice(0,10);
}
/** Calendar-date conversion with Intl; dates used by reminders are local 09:00, outside DST transition hours. */
export function zonedInstant(day: string, zone: string, hour=9): string {
  dateKey(day); validZone(zone);
  if (!Number.isInteger(hour)||hour<0||hour>23) throw new ContractError('Invalid hour.');
  const target=Date.parse(`${day}T${String(hour).padStart(2,'0')}:00:00Z`);
  let guess=target;
  for (let i=0;i<5;i++) {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess));
    const g=(k:string)=>parts.find(x=>x.type===k)!.value;
    const asUTC=Date.parse(`${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}:${g('second')}Z`);
    const delta=target-asUTC; guess+=delta; if(delta===0) return new Date(guess).toISOString();
  }
  throw new ContractError('This local time could not be resolved; use an explicit valid time.');
}
export function daysToExpiry(expiry: string|null, now:string, zone:string):number|null {
  if(!expiry) return null;
  dateKey(expiry);
  return Math.round((Date.parse(expiry+'T00:00:00Z')-Date.parse(localDate(now,zone)+'T00:00:00Z'))/DAYS);
}
export function freshness(last: string|null, now:string, failures:number):Freshness {
  validInstant(now);
  if (!Number.isInteger(failures)||failures<0) throw new ContractError('Invalid failed-check count.');
  if (!last) return 'unknown';
  const age=validInstant(now)-validInstant(last);
  if(age<0) return 'unknown';
  if(failures>=2||age>72*HOURS) return 'stale';
  return age<=24*HOURS?'fresh':'recent';
}
/** This is a client-side input guard, not a network-level SSRF defense. It never fetches. */
export function normalizeURL(raw:string):{original:string; canonical:string; domain:string; creator:boolean} {
  if(raw.length>4096) throw new ContractError('The URL is too long.');
  let u:URL;
  try {u=new URL(raw.trim());} catch {throw new ContractError('Paste a complete https:// product URL.');}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password) throw new ContractError('Only public web URLs without embedded credentials are accepted.');
  const h=u.hostname.toLowerCase().replace(/\.$/,'');
  if(h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||!h.includes('.')||h.includes(':')||/^\d+(?:\.\d+){3}$/.test(h)) throw new ContractError('Local and numeric network addresses are not accepted.');
  if(u.port && u.port!=='443' && u.port!=='80') throw new ContractError('Nonstandard ports are not accepted in this prototype.');
  const original=u.href;
  u.protocol='https:';u.port='';u.hostname=h;
  const tracking=['gclid','fbclid','msclkid','mc_cid','mc_eid'];
  for(const k of [...u.searchParams.keys()]) if(k.toLowerCase().startsWith('utm_')||tracking.includes(k.toLowerCase())) u.searchParams.delete(k);
  u.searchParams.sort();
  // Unknown parameters and fragments can encode variant identity; they are deliberately preserved.
  return {original,canonical:u.href,domain:h.replace(/^www\./,''),creator:/^(?:[^.]+\.)?(?:shopmy\.us|ltk\.app|shopltk\.com)$/.test(h)};
}
export function localIdentity(retailer:string, product:string, variant:string):string {
  if(![retailer,product,variant].every(s=>typeof s==='string'&&s.trim())) throw new ContractError('Retailer, product and variant identity are required.');
  return JSON.stringify([retailer,product,variant]);
}
export interface Observation {id:string; at:string; price:number|null; currency:string; stock:Stock; method:Method; confidence:Quality; accepted:boolean; reason:string; variantKey:string; origin:'source'|'founder_prd'|'user'|'scenario'; sourceUrl?:string; sourceCheckedAt?:string; correctionOf?:string}
export interface Watch {id:string; retailer:string; retailerId:string; title:string; url:string; originalURL:string; variant:string; variantKey:string; art:string; imageUrl?:string; imageSource?:string; liveSourceId?:string; sourceNote?:string; note:string; addedAt:string; lifecycle:Lifecycle; tracking:Tracking; baseline:number|null; floor:number|null; target:number|null; currency:string; anyDrop:boolean; restock:boolean; ruleVersion:number; failures:number; history:Observation[]; lastEvaluatedAt:string|null; lastEvaluatedPrice:number|null; lastEvaluatedStock:Stock}
export interface Alert {id:string; kind:'price'|'stock'|'wallet'|'sale'; subjectId:string; title:string; body:string; at:string; reasons:string[]; evidenceIds:string[]; baseline:number|null; price:number|null; ruleVersion:number; delivery:'preview'|'held'|'dismissed'; outcome:'none'|'useful'|'not_useful'|'bought'; confirmedPrice:number|null; outcomeAt?:string; variant?:string; currency?:string; stock?:Stock; confidence?:Quality; observedAt?:string; windowDays?:number}
export interface WalletItem {id:string; retailer:string; title:string; type:ValueType; amount:number|null; percent:number|null; expiry:string|null; zone:string; terms:string; status:'active'|'used'|'archived'; muted:boolean; windows:number[]; revision:number; scheduleRevision:number; deliveredWindows:string[]; hasDemoCode:boolean; adjustments:{at:string;before:number|null;after:number|null;reason:string}[]}
export interface Retailer {id:string;name:string;initials:string;followed:boolean;member:boolean;killed:boolean;family:'F7'|'FS2';liveQualification:'not_assessed'|'page_only'|'refreshable';domains?:string[];homepage?:string;card?:string;}
export interface Sale {id:string;retailerId:string;title:string;subtitle:string;terms:string;starts:string;ends:string|null;region:string;verified:boolean;major:boolean;sourceIds:string[];sourceUrl?:string;sourceLabel?:string;checkedAt?:string}
export interface Audit {id:string;at:string;action:string;subjectId:string;detail:string;requirementIds:string[]}
export interface AppState {version:1;revision:number;now:string;watches:Watch[];wallet:WalletItem[];retailers:Retailer[];sales:Sale[];alerts:Alert[];audit:Audit[];settings:{timezone:string;density:'comfortable'|'compact';sort:string;quietStart:number;quietEnd:number;quietEnabled:boolean};saleEpisodeKeys:string[];}

export function latest(w:Watch):Observation|null {return w.history.filter(o=>o.accepted&&o.variantKey===w.variantKey).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0]??null;}
export function watchState(w:Watch, now:string):string {
  if(w.lifecycle!=='active') return w.lifecycle;
  if(w.tracking!=='confirmed') return w.tracking;
  return freshness(latest(w)?.at??null,now,w.failures)==='stale'?'stale':'watching';
}
export function qualifies(input:{price:number|null;currency:string;variantConfirmed:boolean;contextMatches:boolean;conflict:boolean;method:Method;previousPrice:number|null;previousCurrency?:string}):{accepted:boolean;confidence:Quality;reason:string} {
  const bad=(reason:string)=>({accepted:false,confidence:'low' as Quality,reason});
  if(input.price===null) return bad('Price is missing.');
  minor(input.price);
  if(!/^[A-Z]{3}$/.test(input.currency)) return bad('Currency is missing or invalid.');
  if(!input.variantConfirmed||!input.contextMatches) return bad('Exact variant is not confirmed.');
  if(input.conflict) return bad('Source fields disagree.');
  if(input.previousCurrency&&input.previousCurrency!==input.currency) return bad('Currency changed; recheck required.');
  if(input.previousPrice!==null) {
    minor(input.previousPrice);
    if((input.previousPrice===0&&input.price!==0)||(input.previousPrice>0&&Math.abs(input.price-input.previousPrice)>input.previousPrice*0.7)) return bad('Price moved more than 70%; review required.');
  }
  if(!['feed','structured_page','adapter','browser','manual'].includes(input.method)) return bad('Unknown acquisition method.');
  return {accepted:true,confidence:['feed','structured_page'].includes(input.method)?'high':'medium',reason:'Passed Basket V1 observation validation for the supplied source context.'};
}
export function evaluate(w:Watch, observation:Observation, now:string):{watch:Watch;event:Alert|null} {
  if(observation.price!==null) minor(observation.price);
  validInstant(observation.at);validInstant(now);
  if(!['in_stock','out_of_stock','preorder','backorder','unknown'].includes(observation.stock)) throw new ContractError('Invalid stock state.');
  if(!observation.accepted||observation.confidence==='low'||observation.price===null||w.lifecycle!=='active'||w.tracking!=='confirmed'||w.currency!==observation.currency||w.variantKey!==observation.variantKey||freshness(observation.at,now,0)!=='fresh'||(w.lastEvaluatedAt&&Date.parse(observation.at)<=Date.parse(w.lastEvaluatedAt))) return {watch:w,event:null};
  const price=observation.price, reasons:string[]=[];
  if(w.floor!==null&&w.anyDrop&&price<w.floor) reasons.push('any_drop');
  if(w.target!==null&&w.lastEvaluatedPrice!==null&&w.lastEvaluatedPrice>w.target&&price<=w.target) reasons.push('target');
  if(w.restock&&w.lastEvaluatedStock==='out_of_stock'&&observation.stock==='in_stock') reasons.push('restock');
  const watch={...w,lastEvaluatedAt:observation.at,lastEvaluatedPrice:price,lastEvaluatedStock:observation.stock,floor:w.floor===null?price:w.floor};
  if(!reasons.length) return {watch,event:null};
  watch.floor=Math.min(price,w.floor??price);
  return {watch,event:{id:`event:${w.id}:${w.ruleVersion}:${observation.id}:${reasons.slice().sort().join('+')}`,kind:reasons.every(r=>r==='restock')?'stock':'price',subjectId:w.id,title:w.title,variant:w.variant,currency:observation.currency,stock:observation.stock,confidence:observation.confidence,observedAt:observation.at,body:reasons.includes('restock')?'Your selected variant returned to stock in the scenario.':'A new qualified price meets your saved rule.',at:now,reasons,evidenceIds:[observation.id],baseline:w.floor,price,ruleVersion:w.ruleVersion,delivery:'preview',outcome:'none',confirmedPrice:null}};
}
export interface Reminder {key:string;window:number;at:string;catchUp:boolean;revision:number;itemId:string}
export function reminderSchedule(item:WalletItem, now:string):Reminder[] {
  validInstant(now); validZone(item.zone);
  if(!Number.isInteger(item.scheduleRevision)||item.scheduleRevision<1) throw new ContractError('Invalid reminder revision.');
  if(item.windows.some(n=>!Number.isInteger(n)||n<0||n>365)||new Set(item.windows).size!==item.windows.length) throw new ContractError('Use unique reminder windows between 0 and 365 days.');
  if(!item.expiry||item.status!=='active'||item.muted) return [];
  const expiry=zonedInstant(shiftDate(item.expiry,1),item.zone,0);
  if(Date.parse(now)>=Date.parse(expiry)) return [];
  const future:Reminder[]=[],past:Reminder[]=[];
  for(const window of [...item.windows].sort((a,b)=>b-a)) {
    const at=zonedInstant(shiftDate(item.expiry,-window),item.zone,9);
    if(Date.parse(at)>=Date.parse(expiry)) continue;
    const row={key:`${item.id}:${item.scheduleRevision}:${window}:preview`,window,at,catchUp:false,revision:item.scheduleRevision,itemId:item.id};
    (Date.parse(at)<Date.parse(now)?past:future).push(row);
  }
  if(past.length) {
    const last=past.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
    future.unshift({...last,at:now,catchUp:true});
  }
  return future;
}
export function updateWallet(item:WalletItem, patch:Partial<WalletItem>):WalletItem {
  const after={...item,...patch,id:item.id,revision:item.revision+1};
  if(after.amount!==null) minor(after.amount);
  if(after.percent!==null&&(!Number.isFinite(after.percent)||after.percent<=0||after.percent>100)) throw new ContractError('Percentage must be greater than zero and at most 100.');
  if(after.type==='percent'?(after.percent===null||after.amount!==null):(after.amount===null||after.percent!==null)) throw new ContractError('Choose either a monetary amount or a percentage for this value type.');
  if(after.expiry) dateKey(after.expiry);validZone(after.zone);
  if(!Array.isArray(after.windows)||after.windows.length>16||after.windows.some(n=>!Number.isInteger(n)||n<0||n>365)||new Set(after.windows).size!==after.windows.length) throw new ContractError('Use unique reminder days from 0 to 365, with at most 16 windows.');
  const changed=item.expiry!==after.expiry||item.zone!==after.zone||JSON.stringify(item.windows)!==JSON.stringify(after.windows);
  after.scheduleRevision=item.scheduleRevision+(changed?1:0);
  after.deliveredWindows=[...item.deliveredWindows];
  return after;
}
export function quietNow(now:string, zone:string, enabled:boolean, start:number,end:number):boolean {
  if(!enabled||start===end) return false;
  const hour=Number(new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(new Date(now)));
  return start>end?(hour>=start||hour<end):(hour>=start&&hour<end);
}
export function safeSum(values:number[]):number {return values.reduce((a,b)=>minor(a+minor(b)),0);}
export function walletTotals(items:WalletItem[],now:string):{stored:number;coupons:number;expiring:number} {
  const active=items.filter(i=>i.status==='active'&&(daysToExpiry(i.expiry,now,i.zone)??0)>=0);
  // Coupons, percentage offers and unknown loyalty units are not pooled as owned dollars.
  const balances=active.filter(i=>['gift_card','credit','portal_credit'].includes(i.type));
  return {stored:safeSum(balances.map(i=>i.amount??0)),coupons:active.filter(i=>['percent','dollar_off'].includes(i.type)).length,expiring:active.filter(i=>{const n=daysToExpiry(i.expiry,now,i.zone);return n!==null&&n>=0&&n<=14}).length};
}
export function confirmedSavings(alerts:Alert[]):number {
  // One current purchase assertion per watch. Later feedback replaces the previous assertion;
  // individual historical alert records remain inspectable, but cannot double-count an item.
  const byWatch=new Map<string,Alert>();
  for(const a of alerts.filter(x=>(x.kind==='price'||x.kind==='stock')&&x.outcomeAt)) {
    const prev=byWatch.get(a.subjectId);
    if(!prev||Date.parse(a.outcomeAt!)>Date.parse(prev.outcomeAt!))byWatch.set(a.subjectId,a);
  }
  // Older exports predate outcomeAt; their latest event is a deterministic legacy fallback.
  for(const a of [...alerts].sort((x,y)=>Date.parse(y.at)-Date.parse(x.at)))if(!byWatch.has(a.subjectId)&&a.outcome==='bought')byWatch.set(a.subjectId,a);
  return safeSum([...byWatch.values()].filter(a=>a.outcome==='bought'&&a.confirmedPrice!==null&&a.baseline!==null).map(a=>Math.max(0,a.baseline!-a.confirmedPrice!)));
}
export function escapeHTML(v:unknown):string {return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}

/** Sorting is a view; missing prices never manufacture savings and currencies are not converted. */
export function sortWatches(watches:Watch[],sort:string,now:string):Watch[] {
 const key=(w:Watch):number|null=>{const p=latest(w)?.price;if(sort==='drop')return p!==null&&p!==undefined&&w.baseline!==null?w.baseline-p:null;if(sort==='target')return p!==null&&p!==undefined&&w.target!==null?Math.max(0,p-w.target):null;return null;};
 return [...watches].sort((a,b)=>{
  if(sort==='retailer')return a.retailer.localeCompare(b.retailer)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
  if(sort==='stale'){const rank={stale:0,unknown:1,recent:2,fresh:3};const x=freshness(latest(a)?.at??null,now,a.failures),y=freshness(latest(b)?.at??null,now,b.failures);return rank[x]-rank[y]||a.id.localeCompare(b.id);}
  if(sort==='drop'||sort==='target'){const x=key(a),y=key(b);if(x===null&&y!==null)return 1;if(y===null&&x!==null)return -1;if(x!==null&&y!==null)return a.currency.localeCompare(b.currency)||(sort==='drop'?y-x:x-y)||a.id.localeCompare(b.id);}
  return Date.parse(b.addedAt)-Date.parse(a.addedAt)||a.id.localeCompare(b.id);
 });
}
