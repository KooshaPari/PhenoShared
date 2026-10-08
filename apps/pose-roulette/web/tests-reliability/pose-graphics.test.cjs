/* Injected graphics/runtime contracts. No actual WebGL or model inference. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/pose-worker.js'),'utf8');
function harness(initial){
  const messages=[],state={mode:initial,imports:0,released:0,closed:0,created:0};
  const ctx={console,Float32Array,Math,Number,Promise,performance:{now:()=>1},importScripts(){},
    OffscreenCanvas:class{getContext(kind){
      assert.equal(kind,'webgl2');
      if(state.mode==='throw')throw Error('private raw context details https://private.invalid/photo');
      if(state.mode==='null')return null;
      return {isContextLost:()=>state.mode==='lost',getExtension:()=>({loseContext(){state.released++;}})};
    }},
    postMessage:data=>messages.push(data),
    vision:async()=>{state.imports++;return {FilesetResolver:{forVisionTasks:async()=>({})},PoseLandmarker:{createFromOptions:async()=>{state.created++;return {};}}};}
  };
  ctx.self=ctx;vm.createContext(ctx);
  vm.runInContext(source.replace("await import(BASE+'/vision_bundle.mjs')",'await vision()'),ctx);
  async function request(id,kind='warm'){
    ctx.onmessage({data:{id,kind,bitmap:{close(){state.closed++;}}}});
    await vm.runInContext('serial',ctx);
    return messages.filter(x=>x.id===id);
  }
  return {ctx,state,messages,request};
}
(async()=>{
  for(const mode of ['null','throw','lost','missing']){
    const h=harness(mode);if(mode==='missing')delete h.ctx.OffscreenCanvas;
    const events=await h.request(1),terminal=events.filter(x=>x.type==='error'||x.type==='result');
    assert.equal(terminal.length,1);assert.equal(terminal[0].type,'error');assert.equal(terminal[0].diagnostic.stage,'graphics');
    assert.match(terminal[0].message,/WebGL2/);assert(!JSON.stringify(terminal[0]).includes('private.invalid'));
    assert.equal(h.state.imports,0);assert.equal(h.state.created,0);assert.equal(h.state.closed,1);
    assert.equal(h.state.released,mode==='lost'?1:0);
    if(mode!=='missing'){
      h.state.mode='available';const retry=await h.request(2);
      assert.equal(retry.filter(x=>x.type==='result').length,1);assert.equal(h.state.imports,1);assert.equal(h.state.created,1);
    }
  }
  const h=harness('available');await h.request(1);await h.request(2);
  assert.equal(h.state.imports,1);assert.equal(h.state.created,1);assert.equal(h.state.released,1);assert.equal(h.state.closed,2);
  // The real engine must clear its pending timer/job after a capability error.
  const engine=fs.readFileSync(path.join(__dirname,'../public/pose-engine.js'),'utf8');
  class FakeWorker{postMessage(data){queueMicrotask(()=>this.onmessage({data:{id:data.id,type:'error',message:'Body detection needs WebGL2 graphics support.',diagnostic:{stage:'graphics',stack:''}}}));}terminate(){}}
  let timers=0;
  const ctx={window:{},document:{currentScript:{src:'https://example.test/pose-engine.js'}},URL,Worker:FakeWorker,Promise,Error,console,
    setTimeout(){timers++;return timers;},clearTimeout(){timers--;}};
  vm.createContext(ctx);vm.runInContext(engine,ctx);
  for(let i=0;i<2;i++){
    await assert.rejects(ctx.window.PoseReferenceEngine.detect({}),e=>e.diagnostic.stage==='graphics');
    assert.equal(ctx.window.PoseReferenceEngine.busy,false);assert.equal(timers,0);
  }
  console.log('PASS graphics available/null/throw/lost/missing, no unavailable runtime load, privacy, bitmap cleanup, retry, cached detector, real engine timer/pending release.');
})().catch(e=>{console.error(e);process.exitCode=1;});
