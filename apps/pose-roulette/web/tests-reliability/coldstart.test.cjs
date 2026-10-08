/* L2 cold-start control tests; model and browser are mocked. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const masksSource=fs.readFileSync('public/masks.js','utf8');
const workerSource=fs.readFileSync('public/mask-worker.js','utf8');
async function checkClientWarm(){
  const posts=[],delays=[];let workers=0;
  class FakeWorker{
    constructor(){workers++;this.onmessage=null;}
    postMessage(data){posts.push(data);queueMicrotask(()=>this.onmessage({data:{id:data.id,type:'result',ready:true}}));}
    terminate(){}
  }
  const ctx={window:{},document:{currentScript:{src:'https://example.test/masks.js'}},URL,Worker:FakeWorker,
    setTimeout:(fn,ms)=>{delays.push(ms);return setTimeout(fn,ms);},clearTimeout,Float32Array,Uint8Array,Math,Number,Promise};
  vm.createContext(ctx);vm.runInContext(masksSource,ctx);
  const [a,b]=await Promise.all([ctx.window.PoseMasks.warm(),ctx.window.PoseMasks.warm()]);
  assert.equal(a,true);assert.equal(b,true);assert.equal(workers,1);
  assert.equal(posts.length,1);assert.equal(posts[0].kind,'warm');assert(!('pixels'in posts[0]));
  assert(delays.includes(210000),'warm load window must not be fast/detail inference deadline');
  await ctx.window.PoseMasks.warm();assert.equal(posts.length,1,'ready worker stays warm');
  assert.equal(ctx.window.PoseMasks.cancel(),false,'idle cancellation cannot tear down a warmed worker');
  await ctx.window.PoseMasks.warm();assert.equal(workers,1,'idle worker stays warm');
}
async function checkOwnerIsolation(){
  let active,terminated=0;
  class WaitingWorker{constructor(){active=this;}postMessage(){}terminate(){terminated++;}}
  const ctx={window:{},document:{currentScript:{src:'https://example.test/masks.js'}},URL,Worker:WaitingWorker,
    setTimeout,clearTimeout,Float32Array,Uint8Array,Math,Number,Promise};
  vm.createContext(ctx);vm.runInContext(masksSource,ctx);
  const referenceWarm=ctx.window.PoseMasks.warm(()=>{},'reference');
  assert.equal(ctx.window.PoseMasks.cancel('camera'),false);
  assert.equal(terminated,0);
  await assert.rejects(ctx.window.PoseMasks.warm(()=>{},'camera'),/busy with another guide/);
  assert.equal(ctx.window.PoseMasks.cancel('reference'),true);
  await assert.rejects(referenceWarm,/cancelled/);
  assert.equal(terminated,1);
  assert.equal(ctx.window.PoseMasks.cancel('camera'),false,'idle cancel must preserve a future warmed worker');
}
async function checkPreparedCache(){
  const expected='07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9';
  const digest=Uint8Array.from(expected.match(/../g).map(x=>parseInt(x,16))).buffer;
  const bytes=new Uint8Array(1000001),messages=[],opened=[];let fetches=0,compiled=0;
  const dedicated={match:async()=>null,put:async()=>{}};
  const prepared={match:async()=>({arrayBuffer:async()=>bytes.buffer})};
  const ctx={self:{postMessage:m=>messages.push(m)},caches:{open:async name=>{opened.push(name);return name==='pose-roulette-ai-modnet-1'?dedicated:prepared;}},
    crypto:{subtle:{digest:async()=>digest}},fetch:async()=>{fetches++;throw Error('unexpected download');},AbortController,Response,Uint8Array,Float32Array,Array,Math,Number,Promise,
    setTimeout,clearTimeout,importScripts:()=>{},ort:{env:{wasm:{}},InferenceSession:{create:async()=>{compiled++;return {};}}}};
  vm.createContext(ctx);vm.runInContext(workerSource,ctx);
  await ctx.self.onmessage({data:{id:1,kind:'warm'}});
  await ctx.self.onmessage({data:{id:2,kind:'warm'}});
  assert.equal(fetches,0);assert.equal(compiled,1);assert(opened.includes('pose-roulette-ai-assets-4.8'));
  assert(messages.some(m=>m.id===1&&m.type==='result'&&m.ready));
  assert(messages.some(m=>m.id===2&&m.type==='result'&&m.ready));
  const stages=messages.filter(m=>m.id===1&&m.type==='progress').map(m=>m.stage);
  for(const stage of ['runtime','cache-check','cached-model','model-read','integrity','cache-write','compile','model-ready'])assert(stages.includes(stage),stage);
}
async function checkBrokenDedicatedCacheRead(){
  const expected='07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9';
  const digest=Uint8Array.from(expected.match(/../g).map(x=>parseInt(x,16))).buffer;
  const bytes=new Uint8Array(1000001),messages=[];let fetches=0,compiled=0;
  const dedicated={match:async()=>{throw Error('cache read failed');},put:async()=>{}};
  const prepared={match:async()=>({arrayBuffer:async()=>bytes.buffer})};
  const ctx={self:{postMessage:m=>messages.push(m)},caches:{open:async name=>name==='pose-roulette-ai-modnet-1'?dedicated:prepared},
    crypto:{subtle:{digest:async()=>digest}},fetch:async()=>{fetches++;throw Error('unexpected download');},AbortController,Response,Uint8Array,Float32Array,Array,Math,Number,Promise,
    setTimeout,clearTimeout,importScripts:()=>{},ort:{env:{wasm:{}},InferenceSession:{create:async()=>{compiled++;return {};}}}};
  vm.createContext(ctx);vm.runInContext(workerSource,ctx);
  await ctx.self.onmessage({data:{id:1,kind:'warm'}});
  assert.equal(fetches,0);assert.equal(compiled,1);
  assert(messages.some(m=>m.id===1&&m.type==='result'&&m.ready));
}
async function checkCorruptPreparedCache(){
  const bytes=new Uint8Array(1000001),messages=[],deleted=[];let compiled=0;
  const dedicated={match:async()=>null,delete:async key=>{deleted.push(['dedicated',key]);}};
  const prepared={match:async()=>({arrayBuffer:async()=>bytes.buffer}),delete:async key=>{deleted.push(['prepared',key]);}};
  const ctx={self:{postMessage:m=>messages.push(m)},caches:{open:async name=>name==='pose-roulette-ai-modnet-1'?dedicated:prepared},
    crypto:{subtle:{digest:async()=>new Uint8Array(32).buffer}},fetch:async()=>{throw Error('unexpected download');},AbortController,Response,Uint8Array,Float32Array,Array,Math,Number,Promise,
    setTimeout,clearTimeout,importScripts:()=>{},ort:{env:{wasm:{}},InferenceSession:{create:async()=>{compiled++;return {};}}}};
  vm.createContext(ctx);vm.runInContext(workerSource,ctx);
  await ctx.self.onmessage({data:{id:1,kind:'warm'}});
  assert.equal(compiled,0);assert(messages.some(m=>m.type==='error'&&m.stage==='integrity'));
  assert.equal(deleted.length,2);assert.equal(deleted[0][1],deleted[1][1]);
  assert.match(deleted[0][1],/model\.onnx$/);
}
(async()=>{await checkClientWarm();await checkOwnerIsolation();await checkPreparedCache();await checkBrokenDedicatedCacheRead();await checkCorruptPreparedCache();
  const prep=fs.readFileSync('public/preprocess.js','utf8');
  assert(prep.includes('await within(PoseMasks.warm('));
  assert(prep.indexOf('await within(PoseMasks.warm(')>prep.indexOf('async function pumpFast()'));
  assert(prep.indexOf('await within(PoseMasks.warm(')>prep.indexOf('async function fastOne('));
  console.log('PASS L2 warm phase, owner isolation, shared cache fallback, corrupt model eviction');
})().catch(e=>{console.error(e);process.exitCode=1;});
