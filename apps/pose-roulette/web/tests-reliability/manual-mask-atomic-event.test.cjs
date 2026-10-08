/* L2: actual scheduler, mocked DOM/canvas/models/storage; no browser/model claim. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<500;i++){if(fn())return;await wait(1);}throw Error('condition timed out');}
let tests=[];const pass=name=>{tests.push(name);console.log('PASS L2',name);};
function harness(){
 let coverage=.3,storeMode='success',mode='success',warmMode='success',detailMode=null,detailFails=false,enhancedFails=false,candidateChecks=null,decodeMode='success',decodeCalls=0,pendingDecode=[],pendingWarm=[],warmCalls=0,persisted=[],elements=new Map(),listeners=new Map(),timers=new Set(),inference=[],maskCancels=0,poseDestroys=0;
 const element=()=>{const listeners={};return {hidden:false,textContent:'',style:{},setAttribute(){},addEventListener(type,fn){listeners[type]=fn;},click(){listeners.click?.();},before(){},classList:{add(){},remove(){}},getContext:()=>context};};
 const context={drawImage(){},fillRect(){},getImageData:()=>({data:new Uint8ClampedArray(4*4*4).fill(100)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
 const canvas=(w=4,h=4)=>({...element(),width:w,height:h});const photos=[];
 const blob=new Blob(['original']);
 const sandbox={console,Blob,Map,Date,Math,Number,Promise,Float32Array,Uint8ClampedArray,URL:{createObjectURL:()=>'',revokeObjectURL(){}},CustomEvent:class{constructor(type,data){this.type=type;Object.assign(this,data);}},Image:class{constructor(){this.naturalWidth=4;this.naturalHeight=4;}decode(){decodeCalls++;if(decodeMode==='prime-fail'&&decodeCalls>2)return Promise.reject(Error('saved preview decode failed'));return decodeMode==='hang'?new Promise(r=>pendingDecode.push(r)):Promise.resolve();}},
  document:{hidden:false,getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element,addEventListener(){}},
  setTimeout(fn,ms,...args){const id=setTimeout(()=>{timers.delete(id);fn(...args);},({5000:6,9000:12,4500:8,10000:20,15000:30,18000:35,24000:25,52000:65,500:1,180:1,250:2})[ms]??ms);timers.add(id);return id;},clearTimeout(id){timers.delete(id);clearTimeout(id);},setInterval(){return 0;},clearInterval(){},
  PoseMasks:{canvas,warm(){warmCalls++;return warmMode==='hang'?new Promise(resolve=>pendingWarm.push(resolve)):Promise.resolve(true);},guides:()=>({mask:canvas(),cutout:canvas(),outline:canvas(),coverage}),serialize:async()=>new Blob(['mask']),pruneNoise(){},maskStats:m=>candidateChecks?.[m.variant||'normal']||{score:.8,coverage:.3},refine:c=>c,cancel(){maskCancels++;for(const x of inference.splice(0))x.reject(Error('cancelled'));},infer(c,roi,kind,progress,options={}){if(kind==='detail'&&detailFails)return Promise.reject(Error('controlled detail failure'));if(options.variant==='enhanced'&&enhancedFails)return Promise.reject(Error('controlled enhanced failure'));const activeMode=kind==='detail'&&detailMode?detailMode:mode;if(activeMode==='success')return Promise.resolve(Object.assign(canvas(),{variant:options.variant||'normal'}));if(activeMode==='fail')return Promise.reject(Error('controlled failure'));return new Promise((resolve,reject)=>inference.push({resolve,reject}));}},
  PoseReferenceEngine:{detect:async()=>({landmarks:[],worldLandmarks:[]}),destroy(){poseDestroys++;}},PoseEngine:{warm:async()=>{}},PoseFit:{visible:()=>false,framing:()=>null},
  PoseDeck:{photos:()=>photos,refresh(){},persist:async p=>{if(storeMode==='hang')return new Promise(()=>{});if(storeMode==='fail')throw Error('Storage unavailable');persisted.push({...p,prep:{...p.prep}});return true;},setPreparedOnly(){},hydrated:()=>Promise.resolve()},addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);}};
 sandbox.window=sandbox;sandbox.state={photos};sandbox.save=async ps=>{persisted.push(...ps.map(p=>({...p})));};vm.createContext(sandbox);
 const html=fs.readFileSync('public/index.html','utf8');
 const eager=html.match(/  window\.addEventListener\('pose-mask-updated', e => \{[^\n]+\n/);
 if(eager)vm.runInContext(eager[0],sandbox);
 for(const name of ['job-lifecycle.js','preprocess.js'])vm.runInContext(fs.readFileSync('public/'+name,'utf8'),sandbox,{filename:name});
 return {sandbox,photos,persisted,blob,el(id){return elements.get(id);},add(id){const p={id,name:id,blob};photos.push(p);sandbox.PosePreparation.enqueue(p);return p;},mode(v){mode=v;},warm(v){warmMode=v;},warmCalls:()=>warmCalls,resolveWarm(){pendingWarm.splice(0).forEach(r=>r(true));},detailMode(v){detailMode=v;},detailFail(v){detailFails=v;},enhancedFail(v){enhancedFails=v;},candidateChecks(v){candidateChecks=v;},storage(v){storeMode=v;},coverage(v){coverage=v;},decode(v){decodeMode=v;decodeCalls=0;},inference:()=>inference.slice(),cancels:()=>({mask:maskCancels,pose:poseDestroys}),resolveDecode(){pendingDecode.splice(0).forEach(r=>r());},cleanup(){for(const id of timers)clearTimeout(id);}};
}
(async()=>{
 const h=harness();await wait(2);
 try{
  const p=h.add('atomic-manual');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
  const oldMask=new Blob(['known good corrected mask']);await h.sandbox.PosePreparation.repair(p,oldMask);
  const oldGuide=p.prep.mask,count=h.persisted.length;h.decode('hang');
  // The camera may hold the exact canonical photo object, not a shallow copy.
  const camera=fs.readFileSync('public/camera.js','utf8');
  h.sandbox.S={pose:p,baseMask:{},active:true,generation:1,sourceVersion:1,maskVersion:1};
  vm.runInContext(camera.slice(camera.indexOf('  async function persistMask(mask=S.baseMask){'),camera.indexOf('  function changeGuide(){')),h.sandbox);
  const candidate=new Blob(['unvalidated replacement']);
  h.sandbox.PoseMasks.serialize=async()=>candidate;
  const invalidSave=h.sandbox.persistMask();await wait(2);
  assert.equal(p.mask,oldMask,'camera must not eagerly mutate shared canonical photo');
  await assert.rejects(invalidSave,/timed out/);
  await until(()=>h.sandbox.PosePreparation.statusOf(p).job.terminalState==='ready-with-warning');
  assert.equal(p.mask,oldMask,'failed manual candidate must not replace canonical prior mask');
  assert.equal(p.prep.mask,oldGuide);assert.equal(h.persisted.length,count,'failed manual candidate must not be written before validation');
  assert(p.prep.manualMask);assert(p.prep.ready);
  h.decode('success');const valid=new Blob(['next valid correction']);
  h.sandbox.PoseMasks.serialize=async()=>valid;
  assert.equal(await h.sandbox.persistMask(),true);
  await until(()=>p.mask===valid&&h.sandbox.PosePreparation.statusOf(p).job.terminalState==='ready-with-warning');
  assert(h.persisted.some(x=>x.mask===valid));
  const accepted=p.mask,acceptedGuide=p.prep.mask,acceptedWrites=h.persisted.length;
  for(const invalidCoverage of [0,1,NaN]){
   h.coverage(invalidCoverage);h.sandbox.PoseMasks.serialize=async()=>new Blob(['invalid coverage']);
   await assert.rejects(h.sandbox.persistMask(),/clear subject/);
   assert.equal(p.mask,accepted);assert.equal(p.prep.mask,acceptedGuide);assert.equal(h.persisted.length,acceptedWrites);
  }
  h.coverage(.3);h.storage('fail');const sessionMask=new Blob(['session-only guide']);h.sandbox.PoseMasks.serialize=async()=>sessionMask;
  assert.equal(await h.sandbox.persistMask(),true);assert.equal(p.mask,sessionMask);assert.match(h.sandbox.S.maskPersistenceWarning,/session/);assert.match(p.prep.persistenceWarning,/cache write failed/);
  h.storage('success');h.decode('prime-fail');const decodedLater=new Blob(['accepted before cache decode fails']);h.sandbox.PoseMasks.serialize=async()=>decodedLater;
  assert.equal(await h.sandbox.persistMask(),true,'post-commit decode failure acknowledges accepted mask');assert.equal(p.mask,decodedLater);assert.match(h.sandbox.S.maskPersistenceWarning,/saved preview could not be loaded/);
  console.log('PASS L2 failed manual event preserves canonical mask/assets and never persists unvalidated candidate; retry commits validated replacement');
 }finally{h.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
