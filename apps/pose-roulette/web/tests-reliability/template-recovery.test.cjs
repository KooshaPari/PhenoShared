/* L2 actual template-export functions/listeners, mocked DOM and recap encoder. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(){
  const elements=new Map(),requests=[],listeners=new Map(),urls=[];
  const $=id=>{if(!elements.has(id))elements.set(id,{hidden:false,disabled:false,textContent:'',value:'',checked:false,replaceChildren(){},appendChild(a){urls.push(a);},addEventListener(type,fn){listeners.set(id+':'+type,fn);}});return elements.get(id);};
  const S={shot:new Blob(['original']),pose:{id:'p',blob:new Blob(['reference']),name:'Pose'},spin:{winnerId:'p'},templateURLs:[],templateBusy:false,recapBusy:false};
  const ctx={S,$,Blob,Date,JSON,document:{querySelector:()=>null,createElement:()=>({})},URL:{createObjectURL:()=> 'blob:asset',revokeObjectURL(){}},PoseRecap:{supported:()=>true,cancel(){},create(args){return new Promise((resolve,reject)=>requests.push({args,resolve,reject}));}}};ctx.window=ctx;ctx.PoseDeck={get:()=>({prep:{}})};
  vm.createContext(ctx);const source=fs.readFileSync('public/camera.js','utf8');
  vm.runInContext(source.slice(source.indexOf('  function extFor('),source.indexOf("  $('shareTemplatePack').addEventListener")),ctx);
  return {ctx,S,$,requests,urls,cancel:()=>listeners.get('cancelTemplatePack:click')(),start:()=>ctx.makeTemplatePack(),complete(i){requests[i].resolve({blob:new Blob(['clip'],{type:'video/mp4'}),name:requests[i].args.options.segment.fileBase+'.mp4'});}};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('L2 cancelled template run cannot clear immediate retry or overwrite progress',async()=>{
  const h=harness(),first=h.start();assert.equal(h.requests.length,1);h.cancel();const second=h.start();assert.equal(h.requests.length,2);h.$('templatePackStatus').textContent='new export';h.requests[0].args.progress('stale progress');assert.equal(h.$('templatePackStatus').textContent,'new export');h.requests[0].reject(Error('stale failure'));await first;assert(h.S.templateBusy);assert(h.$('makeTemplatePack').disabled);assert.equal(h.$('templatePackStatus').textContent,'new export');
  h.complete(1);await tick();h.complete(2);await tick();h.complete(3);await second;assert(!h.S.templateBusy);assert.equal(h.S.templatePack.length,6);assert.equal(h.S.templatePack[4].blob,h.S.shot);
});
test('L2 cancellation during final template clip cannot publish stale pack',async()=>{
  const h=harness(),run=h.start();h.complete(0);await tick();h.complete(1);await tick();assert.equal(h.requests.length,3);h.cancel();h.complete(2);await run;assert(!h.S.templatePack);assert.equal(h.urls.length,0);assert.equal(h.$('templatePackStatus').textContent,'Template export cancelled. Retry when ready.');assert(!h.$('makeTemplatePack').disabled);
});
test('L2 changed pose during template rendering cannot mix old clips with new reference',async()=>{
  const h=harness(),run=h.start();h.S.pose={id:'new',blob:new Blob(['different reference'])};h.complete(0);await run;assert(!h.S.templatePack);assert.equal(h.urls.length,0);assert(!h.S.templateBusy);
});
