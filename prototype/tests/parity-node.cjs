const fs=require('node:fs');const d=require('../.compiled/domain.js'),s=require('../.compiled/state.js');const cases=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../fixtures/parity.json')));
const results=cases.map(c=>{
 let output;
 if(c.type==='freshness')output=d.freshness(c.last,s.INITIAL_TIME,c.failures);
 else if(c.type==='wallet'){
  const w=s.makeWallet('p','Example','Example','credit',1000,null,c.expiry);w.zone=c.zone;w.muted=c.muted;if(c.used)w.status='used';
  output=d.reminderSchedule(w,c.now).map(j=>({window:j.window,at:new Date(j.at).toISOString(),catchUp:j.catchUp}));
 }else{
  let w=s.makeWatch('p','Example','example','Item','Blue M',c.initialPrice===null?null:12000,'shirt','https://example.com/x',s.INITIAL_TIME,c.initialStock??'in_stock');w.lifecycle=c.active===false?'paused':'active';w.tracking=c.confirmed===false?'needs_confirmation':'confirmed';w.anyDrop=c.anyDrop!==false;w.target=c.target??null;let events=[];
  c.prices.forEach((price,i)=>{const at=new Date(Date.parse(s.INITIAL_TIME)+(i+1)*1000).toISOString();const o={id:'o'+i,at,price,currency:c.currency??'USD',stock:'in_stock',method:'structured_page',confidence:c.confidence??'high',accepted:c.accepted!==false,reason:'fixture',variantKey:w.variantKey,origin:'scenario'};const r=d.evaluate(w,o,at);w=r.watch;if(r.event)events.push({price:r.event.price,baseline:r.event.baseline,reasons:r.event.reasons});});output={events,floor:w.floor,lastPrice:w.lastEvaluatedPrice};
 }
 return {id:c.id,output};
});console.log(JSON.stringify(results));
