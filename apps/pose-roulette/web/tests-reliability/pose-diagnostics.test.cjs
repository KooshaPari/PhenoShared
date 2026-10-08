/* L2 diagnostics contract. Injected model only; no actual inference. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/pose-worker.js','utf8');
const orientation=fs.readFileSync('public/reference-orientation.js','utf8');
const person=()=>Array.from({length:33},()=>({x:.2,y:.7,z:0,presence:.9,visibility:.9}));
function worker(detector,vision){
  const messages=[],state={closed:0};
  const ctx={console,Float32Array,Math,Number,Promise,performance:{now:()=>1},OffscreenCanvas:class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {drawImage(){},translate(){},rotate(){},isContextLost:()=>false,getExtension:()=>null};}},postMessage:data=>messages.push(data),vision};
  ctx.self=ctx;ctx.importScripts=()=>vm.runInContext(orientation,ctx);
  vm.createContext(ctx);
  vm.runInContext(source.replace("await import(BASE+'/vision_bundle.mjs')",'await vision()'),ctx);
  if(detector)ctx.injected=detector,vm.runInContext('detector=injected;',ctx);
  async function request(kind='reference'){
    const bitmap={width:100,height:200,close(){state.closed++;}};
    ctx.onmessage({data:{id:1,kind,bitmap}});
    await vm.runInContext('serial',ctx);
    return messages;
  }
  return {request,messages,state};
}
function errorAt(messages,stage){
  const e=messages.find(x=>x.type==='error');assert(e,'expected worker error');assert.equal(e.diagnostic.stage,stage);
  assert.equal(typeof e.diagnostic.stack,'string');assert(e.diagnostic.stack.length<=320);
  assert(!/data:|blob:|https?:/.test(JSON.stringify(e.diagnostic)));
  return e;
}
(async()=>{
  let w=worker(null,async()=>({FilesetResolver:{forVisionTasks:async()=>({})},PoseLandmarker:{createFromOptions:async()=>{throw Error('create failed at https://private.invalid/photo.jpg');}}}));
  let e=errorAt(await w.request(),'create');assert(!e.message.includes('private.invalid'));assert.equal(w.state.closed,1);

  let closed=0;
  w=worker({detect(){throw Error('activeTexture');}},null);
  e=errorAt(await w.request(),'detect');assert.equal(e.message,'activeTexture');assert.equal(w.state.closed,1);

  w=worker({detect(){return {landmarks:[person()],worldLandmarks:[],segmentationMasks:[{width:1,height:1,getAsFloat32Array(){throw Error('mask read failed');},close(){closed++;}}]};}},null);
  errorAt(await w.request(),'maskRead');assert.equal(closed,1);assert.equal(w.state.closed,1);

  w=worker({detect(){return {landmarks:[person()],worldLandmarks:[],segmentationMasks:[{width:1,height:1,getAsFloat32Array(){return new Float32Array([.7]);},close(){throw Error('close failed');}}]};}},null);
  let events=await w.request();assert(events.some(x=>x.type==='result'));assert(events.some(x=>x.type==='diagnostic'&&x.diagnostic.stage==='close'));assert.equal(w.state.closed,1);

  class FakeWorker{constructor(){this.onmessage=null;FakeWorker.current=this;}postMessage(data){queueMicrotask(()=>{
    this.onmessage({data:{id:data.id,type:'diagnostic',diagnostic:{stage:'close',stack:''}}});
    this.onmessage({data:{id:data.id,type:'error',message:'activeTexture',diagnostic:{stage:'detect',stack:'run@73:14'}}});
    this.onmessage({data:{id:data.id,type:'diagnostic',diagnostic:{stage:'close',stack:'cleanup@112:12'}}});
  });}terminate(){}}
  const warnings=[],engineCtx={window:{},document:{currentScript:{src:'https://example.test/pose-engine.js'}},URL,Worker:FakeWorker,setTimeout,clearTimeout,Promise,Error,console:{warn:s=>warnings.push(s)}};
  vm.createContext(engineCtx);vm.runInContext(fs.readFileSync('public/pose-engine.js','utf8'),engineCtx);
  await assert.rejects(engineCtx.window.PoseReferenceEngine.detect({}),err=>err.message==='activeTexture'&&err.diagnostic.stage==='detect'&&err.diagnostic.stack==='run@73:14');
  assert.equal(warnings.length,1);
  const second=engineCtx.window.PoseReferenceEngine.detect({});
  FakeWorker.current.onmessage({data:{id:1,type:'diagnostic',diagnostic:{stage:'close',stack:'stale@1:1'}}});
  await assert.rejects(second,err=>err.diagnostic.stage==='detect');
  assert.equal(warnings.length,2);

  const prepSource=fs.readFileSync('public/preprocess.js','utf8');
  const assignment=prepSource.match(/p\.prep=\{version:VERSION,status:'ready',stage:'Ready',progress:100[\s\S]*?manualMask:false,updatedAt:Date\.now\(\)\};/);
  assert(assignment,'final detail record assignment');
  const prepared={p:{},VERSION:'test',usedVariant:'normal',assets:{},points:[],worldPoints:[],check:{},selection:{},referenceFailure:{stage:'detect',stack:'run@73:14'},modelFailure:{stage:'load-timeout',message:'Portrait model loading timed out.'},window:{},silhouetteStats:()=>null,detail:{},c:{width:100,height:200},bbox:null,PoseFit:{framing:()=>null},warnings:[],Date};
  vm.createContext(prepared);vm.runInContext(assignment[0],prepared);
  assert.equal(prepared.p.prep.referenceFailure.stage,'detect');
  assert.equal(prepared.p.prep.modelFailure.stage,'load-timeout');

  const html=fs.readFileSync('pose-roulette.html','utf8');
  const match=html.match(/async function exportPreparation\(prep\) \{[\s\S]*?\n  \}/);assert(match);
  const prepCtx={Blob,toDataURL:async()=>'',Promise};vm.createContext(prepCtx);
  const exportPreparation=vm.runInContext('('+match[0]+')',prepCtx);
  const exported=await exportPreparation({ready:true,referenceFailure:{stage:'detect',stack:'run@73:14'},modelFailure:{stage:'load-timeout',message:'Portrait model loading timed out.'}});
  assert.equal(exported.referenceFailure.stage,'detect');assert.equal(exported.referenceFailure.stack,'run@73:14');
  assert.equal(exported.modelFailure.stage,'load-timeout');
  console.log('PASS L2 pose diagnostic create, detect, maskRead, close, pending control, detail retention, export schema');
})().catch(e=>{console.error(e);process.exitCode=1;});
