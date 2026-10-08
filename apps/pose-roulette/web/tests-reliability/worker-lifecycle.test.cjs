/* L2 worker transport failures clear ownership immediately and allow retry. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('public/masks.js','utf8');
class Canvas{
  constructor(){this.width=32;this.height=32;}
  getContext(){return {drawImage(){},putImageData(){},getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(100)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})};}
}
function harness(){
  const active=new Set(),workers=[];let behavior=()=>{};
  class Worker{
    constructor(){this.terminated=false;workers.push(this);}
    postMessage(data){behavior(this,data);}
    terminate(){this.terminated=true;}
  }
  const ctx={window:{},document:{currentScript:{src:'https://example.test/masks.js'},createElement:()=>new Canvas()},
    Worker,URL,setTimeout:(fn)=>{const timer={fn};active.add(timer);return timer;},clearTimeout:t=>active.delete(t),
    Math,Number,Promise,Float32Array,Uint8Array,Uint8ClampedArray,Int32Array,Set};
  vm.createContext(ctx);vm.runInContext(script,ctx);
  return {masks:ctx.window.PoseMasks,workers,active,setBehavior:fn=>behavior=fn,source:new Canvas()};
}
const success=(worker,data)=>queueMicrotask(()=>worker.onmessage({data:data.kind==='warm'
  ?{id:data.id,type:'result',ready:true}
  :{id:data.id,type:'result',width:data.width,height:data.height,alpha:new Float32Array(data.width*data.height).fill(.8).buffer}}));
async function warmPostFailure(){
  const h=harness();h.setBehavior(()=>{throw new Error('warm transport broke');});
  await assert.rejects(h.masks.warm(),e=>e.message==='warm transport broke'&&e.stage==='load-send');
  assert.equal(h.active.size,0);assert(h.workers[0].terminated);
  h.setBehavior(success);assert.equal(await h.masks.warm(),true);assert.equal(h.workers.length,2);
}
async function inferPostFailure(){
  const h=harness();let failed=false;
  h.setBehavior((worker,data)=>{if(data.kind==='warm')return success(worker,data);if(!failed){failed=true;throw new Error('tensor transfer broke');}success(worker,data);});
  await assert.rejects(h.masks.infer(h.source,null,'fast'),e=>e.message==='tensor transfer broke'&&e.stage==='infer-send');
  assert.equal(h.active.size,0);assert(h.workers[0].terminated);
  const mask=await h.masks.infer(h.source,null,'fast');assert.equal(mask.width,32);assert.equal(h.workers.length,2);
}
async function unreadableAndInvalidResult(){
  const h=harness();h.setBehavior((worker,data)=>{if(data.kind==='warm')return success(worker,data);queueMicrotask(()=>worker.onmessageerror({}));});
  await assert.rejects(h.masks.infer(h.source,null,'fast'),e=>e.stage==='worker-message');
  assert.equal(h.active.size,0);assert(h.workers[0].terminated);
  h.setBehavior((worker,data)=>{if(data.kind==='warm')return success(worker,data);queueMicrotask(()=>worker.onmessage({data:{id:data.id,type:'result',width:384,height:384,alpha:new Float32Array(1).buffer}}));});
  await assert.rejects(h.masks.infer(h.source,null,'fast'),e=>e.stage==='infer-result');
  assert.equal(h.active.size,0);assert(h.workers[1].terminated);
  h.setBehavior(success);const mask=await h.masks.infer(h.source,null,'fast');assert.equal(mask.width,32);assert.equal(h.workers.length,3);
}
async function invalidWarmAndMessage(){
  const h=harness();h.setBehavior((worker,data)=>queueMicrotask(()=>worker.onmessage({data:{id:data.id,type:'result',ready:false}})));
  await assert.rejects(h.masks.warm(),e=>e.stage==='load-result');assert.equal(h.active.size,0);
  h.setBehavior((worker,data)=>queueMicrotask(()=>worker.onmessage({data:{id:data.id,type:'other'}})));
  await assert.rejects(h.masks.warm(),e=>e.stage==='load-message');assert.equal(h.active.size,0);
  h.setBehavior(success);assert.equal(await h.masks.warm(),true);assert.equal(h.workers.length,3);
}
async function staleWorkerEventCannotKillRetry(){
  const h=harness();let held;
  h.setBehavior(()=>{throw new Error('first worker failed');});
  await assert.rejects(h.masks.warm());const stale=h.workers[0];
  h.setBehavior((worker,data)=>{held={worker,data};});
  const retry=h.masks.warm();
  stale.onerror({message:'late old worker error'});stale.onmessageerror({});
  assert.equal(h.workers[1].terminated,false);
  held.worker.onmessage({data:{id:held.data.id,type:'result',ready:true}});
  assert.equal(await retry,true);assert.equal(h.active.size,0);
}
(async()=>{await warmPostFailure();await inferPostFailure();await unreadableAndInvalidResult();await invalidWarmAndMessage();await staleWorkerEventCannotKillRetry();
  console.log('PASS L2 worker send/message/result failures clear pending job and allow immediate retry');
})().catch(e=>{console.error(e);process.exitCode=1;});
