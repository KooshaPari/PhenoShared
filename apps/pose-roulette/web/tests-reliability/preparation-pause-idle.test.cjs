/* Actual quality pump with controlled idle transport; no model execution. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/preprocess.js','utf8');
const pump=source.slice(source.indexOf('  async function pumpQuality(){'),source.indexOf('  async function prime(p){'));
function harness(){
 let release;const photos=[{id:'p',prep:{ready:false}}];let warmCalls=0,qualityCalls=0,scheduled=[];
 const ctx={qualityRunning:false,stopped:false,document:{hidden:false},fastRunning:false,fastQueue:[],qualityQueue:['p'],currentQuality:null,window:{PoseDeck:{photos:()=>photos}},
  idle:()=>new Promise(r=>release=r),versions:new Map([['p',1]]),sources:new Map(),attempts:new Map(),jobs:{start:()=>({}),finish(){}},notify(){},
  within:p=>p,PoseMasks:{warm:async()=>{warmCalls++;},cancel(){}},qualityOne:async()=>{qualityCalls++;},owns:()=>true,yieldUI:async()=>{},renderStatus(){},pumpFast(){},setTimeout(fn,ms){scheduled.push(ms);}};
 vm.createContext(ctx);vm.runInContext(pump+'\nthis.pump=pumpQuality;',ctx);
 return {ctx,release:()=>release(),calls:()=>({warmCalls,qualityCalls,scheduled})};
}
for(const reason of ['paused','hidden','fast-first'])test('quality pump rechecks '+reason+' after idle before model work',async()=>{
 const h=harness(),pending=h.ctx.pump();
 if(reason==='paused')h.ctx.stopped=true;else if(reason==='hidden')h.ctx.document.hidden=true;else h.ctx.fastQueue.push('new-upload');
 h.release();await pending;assert.equal(h.calls().warmCalls,0);assert.equal(h.calls().qualityCalls,0);assert.equal(h.ctx.qualityQueue.length,1);assert.equal(h.ctx.qualityRunning,false);
});
