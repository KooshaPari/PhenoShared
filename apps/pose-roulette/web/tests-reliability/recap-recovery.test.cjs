/* L2 actual recap module, mocked image/audio/browser APIs. No codec/device claim. */
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function harness(){
  let mode='hang',decodeCalls=0;const pending=[],events=new Map(),timers=new Set();
  class Image {constructor(){this.width=this.height=8;}decode(){decodeCalls++;if(mode==='fail')return Promise.reject(Error('bad decode'));if(mode==='ok')return Promise.resolve();return new Promise((resolve,reject)=>pending.push({resolve,reject}));}}
  const context={Blob,WeakMap,Object,Math,Promise,Image,URL:{createObjectURL:()=> 'blob:fixture',revokeObjectURL(){}},HTMLCanvasElement:class{},MediaRecorder:class{static isTypeSupported(){return false;}},document:{hidden:false,addEventListener(n,f){events.set(n,f);},removeEventListener(n){events.delete(n);},createElement(){return {getContext(){return {drawImage(){}};}};}},navigator:{},setTimeout(fn,ms){const timer=setTimeout(()=>{timers.delete(timer);fn();},ms===20000?25:ms===5000?15:ms);timers.add(timer);return timer;},clearTimeout(t){timers.delete(t);clearTimeout(t);},cancelAnimationFrame(){}};
  context.HTMLCanvasElement.prototype.captureStream=function(){};context.window=context;context.addEventListener=()=>{};vm.createContext(context);vm.runInContext(fs.readFileSync('public/recap.js','utf8'),context);
  return {context,args:{spin:{wheel:'fixture'},photo:new Blob(['photo']),reference:new Blob(['reference'])},setMode(v){mode=v;},pending,get decodeCalls(){return decodeCalls;},cleanup(){for(const t of timers)clearTimeout(t);}};
}
test('L2 cancel during hanging image preparation promptly releases export lock',async()=>{
  const h=harness();try{const first=h.context.PoseRecap.create(h.args);h.context.PoseRecap.cancel();await assert.rejects(first,/cancelled/);h.setMode('ok');const retry=h.context.PoseRecap.create(h.args);await assert.rejects(retry,/No supported video encoder/);h.pending.forEach(p=>p.reject(Error('late decode failure')));await new Promise(r=>setTimeout(r,0));}finally{h.cleanup();}
});
test('L2 preparation timeout terminates and permits retry',async()=>{
  const h=harness();try{await assert.rejects(h.context.PoseRecap.create(h.args),/image preparation timed out/);h.setMode('ok');await assert.rejects(h.context.PoseRecap.create(h.args),/No supported video encoder/);}finally{h.cleanup();}
});
test('L2 failed prepared-photo cache is evicted for same-blob retry',async()=>{
  const h=harness();try{h.setMode('fail');await assert.rejects(h.context.PoseRecap.preparePhoto(h.args.photo),/bad decode/);h.setMode('ok');assert(await h.context.PoseRecap.preparePhoto(h.args.photo));assert.equal(h.decodeCalls,2);}finally{h.cleanup();}
});
test('L2 cancellation during hanging audio startup does not wait for audio close',async()=>{
  const h=harness();try{h.context.AudioContext=class{createMediaStreamDestination(){return {};}resume(){return new Promise(()=>{});}close(){return new Promise(()=>{});}};const first=h.context.PoseRecap.create({...h.args,options:{sound:true}});h.context.PoseRecap.cancel();await assert.rejects(first,/cancelled/);h.setMode('ok');await assert.rejects(h.context.PoseRecap.create(h.args),/No supported video encoder/);}finally{h.cleanup();}
});
