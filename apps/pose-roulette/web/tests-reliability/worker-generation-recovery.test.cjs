/* Actual engine functions, controlled Worker transport; no inference/device claim. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(file){
 const workers=[];let constructorFails=false;
 class Worker{constructor(){if(constructorFails)throw Error('Worker blocked');workers.push(this);}terminate(){this.terminated=true;}postMessage(message){this.message=message;}}
 const context={window:{},Worker,performance:{now:()=>0},setTimeout,clearTimeout,console};vm.createContext(context);vm.runInContext(fs.readFileSync('public/'+file,'utf8'),context);
 return {workers,context,failConstructor(v){constructorFails=v;},bitmap(){return {closed:0,close(){this.closed++;}};}};
}
for(const file of ['pose-engine.js','person-engine.js']){
 test(file+': retired worker errors cannot cancel a new request',async()=>{
  const h=harness(file),engine=file==='pose-engine.js'?h.context.window.PoseEngine:h.context.window.PosePersonEngine;
  const frame=b=>file==='pose-engine.js'?engine.frame(b,1):engine.frame(b,{timestamp:1});
  const old=frame(h.bitmap()),oldRejection=assert.rejects(old,/stopped|retired/);const retired=h.workers[0];engine.destroy('retired');await oldRejection;
  const current=frame(h.bitmap()),worker=h.workers[1];retired.onerror({message:'late error'});assert.equal(worker.terminated,undefined);assert.equal(engine.busy,true);
  worker.onmessage({data:{id:worker.message.id,type:'result',modelReady:true,landmarks:[]}});await current;assert.equal(engine.ready,true);engine.destroy();
 });
 test(file+': constructor rejection closes bitmap and remains retryable',async()=>{
  const h=harness(file),engine=file==='pose-engine.js'?h.context.window.PoseEngine:h.context.window.PosePersonEngine;
  const frame=b=>file==='pose-engine.js'?engine.frame(b,1):engine.frame(b,{timestamp:1});const bitmap=h.bitmap();h.failConstructor(true);
  let pending;assert.doesNotThrow(()=>pending=frame(bitmap));await assert.rejects(pending,/Worker blocked/);assert.equal(bitmap.closed,1);assert.equal(engine.busy,false);
  h.failConstructor(false);const recovered=frame(h.bitmap()),worker=h.workers[0];worker.onmessage({data:{id:worker.message.id,type:'result',modelReady:true}});await recovered;engine.destroy();
 });
 test(file+': current worker failure rejects only its active request',async()=>{
  const h=harness(file),engine=file==='pose-engine.js'?h.context.window.PoseEngine:h.context.window.PosePersonEngine;
  const pending=file==='pose-engine.js'?engine.frame(h.bitmap(),1):engine.frame(h.bitmap(),{});const rejected=assert.rejects(pending,/current failure/);
  h.workers[0].onerror({message:'current failure'});await rejected;assert.equal(engine.busy,false);assert.equal(engine.ready,false);assert.equal(h.workers[0].terminated,true);
 });
}
test('pose engine ignores retired result messages',async()=>{
 const h=harness('pose-engine.js'),engine=h.context.window.PoseEngine,old=engine.frame(h.bitmap(),1),reject=assert.rejects(old,/retired/);const retired=h.workers[0];engine.destroy('retired');await reject;
 const pending=engine.frame(h.bitmap(),2),worker=h.workers[1];retired.onmessage({data:{id:worker.message.id,type:'result',landmarks:['wrong worker']}});assert.equal(engine.busy,true);
 worker.onmessage({data:{id:worker.message.id,type:'result',landmarks:['current worker']}});assert.equal((await pending).landmarks[0],'current worker');engine.destroy();
});
