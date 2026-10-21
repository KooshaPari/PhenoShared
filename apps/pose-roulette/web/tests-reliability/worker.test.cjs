/* L2 worker control flow with an injected detector; no actual inference. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let tests=[];
async function run(strong){
 let results=[],calls=0,closed=0;
 const person=confidence=>Array.from({length:33},()=>({x:.2,y:.7,z:0,presence:confidence,visibility:confidence}));
 const ctx={console,Float32Array,Math,Number,Promise,performance:{now:()=>1},OffscreenCanvas:class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {drawImage(){},translate(){},rotate(){}};}},postMessage:data=>results.push(data)};
 ctx.self=ctx;ctx.importScripts=()=>vm.runInContext(fs.readFileSync('public/reference-orientation.js','utf8'),ctx);
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('public/pose-worker.js','utf8'),ctx);
 ctx.injected={detect(){calls++;return {landmarks:[person(strong||calls>1?.9:.1)],worldLandmarks:[person(.9)],segmentationMasks:[]};}};
 vm.runInContext('detector=injected;',ctx);ctx.onmessage({data:{id:1,kind:'reference',bitmap:{width:100,height:200,close(){closed++;}}}});
 await vm.runInContext('serial',ctx);return {result:results.find(r=>r.type==='result'),calls,closed};
}
(async()=>{let r=await run(true);assert.equal(r.calls,1);assert.equal(r.result.analysisRotation,0);assert.equal(r.closed,1);tests.push('strong reference skips rotation passes');
r=await run(false);assert.equal(r.calls,2);assert.equal(r.result.analysisRotation,90);assert(Math.abs(r.result.landmarks[0][0].x-.7)<1e-9);assert(Math.abs(r.result.landmarks[0][0].y-.8)<1e-9);assert.equal(r.result.worldLandmarks.length,0);assert.equal(r.closed,1);tests.push('weak reference rescues and maps landmarks back without inventing world-space rotation');
for(const t of tests)console.log('PASS L2',t);fs.writeFileSync('evidence-reliability/worker.json',JSON.stringify({level:'L2',passed:tests.length,tests,model:'injected fake detector'},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
