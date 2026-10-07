/* L2: actual scheduler, mocked DOM/canvas/models/storage; no browser/model claim. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<500;i++){if(fn())return;await wait(1);}throw Error('condition timed out');}
let tests=[];const pass=name=>{tests.push(name);console.log('PASS L2',name);};
function harness(){
 let storeMode='success',mode='success',warmMode='success',detailMode=null,detailFails=false,enhancedFails=false,candidateChecks=null,decodeMode='success',pendingDecode=[],pendingWarm=[],warmCalls=0,persisted=[],elements=new Map(),timers=new Set(),inference=[],maskCancels=0,poseDestroys=0;
 const element=()=>{const listeners={};return {hidden:false,textContent:'',style:{},setAttribute(){},addEventListener(type,fn){listeners[type]=fn;},click(){listeners.click?.();},before(){},classList:{add(){},remove(){}},getContext:()=>context};};
 const context={drawImage(){},fillRect(){},getImageData:()=>({data:new Uint8ClampedArray(4*4*4).fill(100)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
 const canvas=(w=4,h=4)=>({...element(),width:w,height:h});const photos=[];
 const blob=new Blob(['original']);
 const sandbox={console,Blob,Map,Date,Math,Number,Promise,Float32Array,Uint8ClampedArray,URL:{createObjectURL:()=>'',revokeObjectURL(){}},CustomEvent:class{constructor(type,data){this.type=type;Object.assign(this,data);}},Image:class{constructor(){this.naturalWidth=4;this.naturalHeight=4;}decode(){return decodeMode==='hang'?new Promise(r=>pendingDecode.push(r)):Promise.resolve();}},
  document:{hidden:false,getElementById:id=>{if(!elements.has(id))elements.set(id,element());return elements.get(id);},createElement:element,addEventListener(){}},
  setTimeout(fn,ms,...args){const id=setTimeout(()=>{timers.delete(id);fn(...args);},({5000:6,9000:12,4500:8,10000:20,15000:30,18000:35,24000:25,52000:65,500:1,180:1,250:2})[ms]??ms);timers.add(id);return id;},clearTimeout(id){timers.delete(id);clearTimeout(id);},setInterval(){return 0;},clearInterval(){},
  PoseMasks:{canvas,warm(){warmCalls++;return warmMode==='hang'?new Promise(resolve=>pendingWarm.push(resolve)):Promise.resolve(true);},guides:()=>({mask:canvas(),cutout:canvas(),outline:canvas(),coverage:.3}),serialize:async()=>new Blob(['mask']),pruneNoise(){},maskStats:m=>candidateChecks?.[m.variant||'normal']||{score:.8,coverage:.3},refine:c=>c,cancel(){maskCancels++;for(const x of inference.splice(0))x.reject(Error('cancelled'));},infer(c,roi,kind,progress,options={}){if(kind==='detail'&&detailFails)return Promise.reject(Error('controlled detail failure'));if(options.variant==='enhanced'&&enhancedFails)return Promise.reject(Error('controlled enhanced failure'));const activeMode=kind==='detail'&&detailMode?detailMode:mode;if(activeMode==='success')return Promise.resolve(Object.assign(canvas(),{variant:options.variant||'normal'}));if(activeMode==='fail')return Promise.reject(Error('controlled failure'));return new Promise((resolve,reject)=>inference.push({resolve,reject}));}},
  PoseReferenceEngine:{detect:async()=>({landmarks:[],worldLandmarks:[]}),destroy(){poseDestroys++;}},PoseEngine:{warm:async()=>{}},PoseFit:{visible:()=>false,framing:()=>null},
  PoseDeck:{photos:()=>photos,refresh(){},persist:async p=>{if(storeMode==='hang')return new Promise(()=>{});if(storeMode==='fail')throw Error('Storage unavailable');persisted.push({...p,prep:{...p.prep}});return true;},setPreparedOnly(){},hydrated:()=>Promise.resolve()},addEventListener(){},dispatchEvent(){}};
 sandbox.window=sandbox;vm.createContext(sandbox);
 for(const name of ['job-lifecycle.js','preprocess.js'])vm.runInContext(fs.readFileSync('public/'+name,'utf8'),sandbox,{filename:name});
 return {sandbox,photos,persisted,blob,el(id){return elements.get(id);},add(id){const p={id,name:id,blob};photos.push(p);sandbox.PosePreparation.enqueue(p);return p;},mode(v){mode=v;},warm(v){warmMode=v;},warmCalls:()=>warmCalls,resolveWarm(){pendingWarm.splice(0).forEach(r=>r(true));},detailMode(v){detailMode=v;},detailFail(v){detailFails=v;},enhancedFail(v){enhancedFails=v;},candidateChecks(v){candidateChecks=v;},storage(v){storeMode=v;},decode(v){decodeMode=v;},inference:()=>inference.slice(),cancels:()=>({mask:maskCancels,pose:poseDestroys}),resolveDecode(){pendingDecode.splice(0).forEach(r=>r());},cleanup(){for(const id of timers)clearTimeout(id);}};
}
(async()=>{
 let h=harness();await wait(2);try{let p=h.add('ok');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);assert(p.prep.ready);const j=h.sandbox.PosePreparation.statusOf(p).job;assert(['ready','ready-with-warning'].includes(j.terminalState));assert.equal(h.sandbox.PosePreparation.statusOf(p).etaRange,null);pass('mask without landmarks remains usable; lifecycle terminates; ETA stays uncalibrated');}finally{h.cleanup();}
 h=harness();await wait(2);try{
   const p=h.add('no-joints');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
   assert.match(p.prep.warning,/No confident reference joints/);
   assert.match(h.el('prepTitle').textContent,/1\/1 guides prepared · 1 to review/);
   assert.equal(h.el('prepPct').textContent,'100% processed');
   assert.equal(h.el('prepEta').textContent,'1 to review');
   assert.match(h.el('prepDetail').textContent,/1 guide needs review/);
   pass('completed mask with no joints shows processed and review needed instead of finished success');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   const first=h.add('review-needed');await until(()=>!h.sandbox.PosePreparation.working&&first.prep?.quality==='detail');
   const second=h.add('checked');await until(()=>!h.sandbox.PosePreparation.working&&second.prep?.quality==='detail');
   second.prep.warning='';h.sandbox.PosePreparation.status();
   assert.match(h.el('prepTitle').textContent,/2\/2 guides prepared · 1 to review/);
   assert.equal(h.el('prepEta').textContent,'1 to review');
   assert(!/Finished|100% finished/.test(h.el('prepTitle').textContent+' '+h.el('prepPct').textContent+' '+h.el('prepEta').textContent));
   h.mode('hang');const third=h.add('active-third');await until(()=>h.inference().length&&h.sandbox.PosePreparation.statusOf(third).active);
   assert.match(h.el('prepTitle').textContent,/Preparing · 2\/3 guides usable/);
   assert.match(h.el('prepDetail').textContent,/active-third/);
   assert.equal(h.el('prepPct').textContent,'67% processed');
   h.photos.splice(h.photos.indexOf(third),1);h.sandbox.PosePreparation.remove(third.id);
   assert(!h.el('prepDetail').textContent.includes('active-third'));
   assert.match(h.el('prepTitle').textContent,/2\/2 guides prepared · 1 to review/);
   await until(()=>!h.sandbox.PosePreparation.working);
   pass('mixed guide review, active preparation and removed label remain distinct in panel');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{h.mode('hang');const p=h.add('hung');await until(()=>p.prep?.status==='error'&&!h.sandbox.PosePreparation.working);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'failed');pass('hanging providers terminate through fast and quality budgets');}finally{h.cleanup();}
 h=harness();await wait(2);try{h.decode('hang');const p=h.add('cancel');await wait(2);h.sandbox.PosePreparation.cancel(p.id);h.decode('success');h.resolveDecode();await until(()=>!h.sandbox.PosePreparation.working);assert.equal(p.prep.status,'cancelled');assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'cancelled');assert(!p.prep.ready);pass('cancelled decode cannot publish a late guide');}finally{h.cleanup();}
 h=harness();await wait(2);try{h.decode('hang');const p=h.add('retry');await wait(2);h.sandbox.PosePreparation.retry(p.id);h.decode('success');h.resolveDecode();await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);assert(p.prep.ready);assert(h.sandbox.PosePreparation.diagnostics().history.some(j=>j.terminalState==='superseded'));assert(!h.persisted.some(p=>p.prep.status==='error'));pass('superseded generation cannot overwrite successful retry with timeout error');}finally{h.cleanup();}
 h=harness();await wait(2);try{h.decode('hang');const p=h.add('removed');await wait(2);h.sandbox.PosePreparation.remove(p.id);h.photos.splice(0);h.resolveDecode();await until(()=>!h.sandbox.PosePreparation.working);assert.equal(h.persisted.length,0);pass('removed reference cannot be resurrected by late work');}finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.mode('hang');const p=h.add('removed-fast');await until(()=>h.inference().length&&h.sandbox.PosePreparation.statusOf(p).active);
   const late=h.inference()[0],before=h.cancels();h.photos.splice(0);h.sandbox.PosePreparation.remove(p.id);
   assert.equal(h.cancels().mask,before.mask+1);assert.equal(h.cancels().pose,before.pose+1);
   assert(!h.el('prepDetail').textContent.includes('removed-fast'));
   late.resolve({width:4,height:4});await until(()=>!h.sandbox.PosePreparation.working);
   assert.equal(h.persisted.length,0);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'cancelled');
   pass('removing active fast reference terminates owned workers and stale result cannot persist');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.detailMode('hang');const p=h.add('removed-detail');
   await until(()=>p.prep?.ready&&h.inference().length&&h.sandbox.PosePreparation.statusOf(p).active);
   const before=h.cancels(),persisted=h.persisted.length;h.photos.splice(0);h.sandbox.PosePreparation.remove(p.id);
   assert.equal(h.cancels().mask,before.mask+1);assert.equal(h.cancels().pose,before.pose);
   assert(!h.el('prepDetail').textContent.includes('removed-detail'));
   await until(()=>!h.sandbox.PosePreparation.working);
   assert.equal(h.persisted.length,persisted);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'cancelled');
   pass('removing active detail reference terminates only its mask work');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.mode('hang');const active=h.add('active'),queued=h.add('queued');
   await until(()=>h.inference().length&&h.sandbox.PosePreparation.statusOf(active).active);
   const before=h.cancels();h.photos.splice(h.photos.indexOf(queued),1);h.sandbox.PosePreparation.remove(queued.id);
   assert.deepEqual(h.cancels(),before);assert.equal(h.inference().length,1);
   assert.equal(h.sandbox.PosePreparation.statusOf(active).active,true);
   h.photos.splice(0);h.sandbox.PosePreparation.remove(active.id);await until(()=>!h.sandbox.PosePreparation.working);
   pass('removing queued unrelated reference does not cancel active workers');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{h.storage('hang');h.mode('fail');const p=h.add('hung-cache');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.status==='error');assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'failed');pass('hung cache after inference failure cannot hold preparation queue indefinitely');}finally{h.cleanup();}
 h=harness();await wait(2);try{h.storage('fail');const p=h.add('rejected-cache');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);assert.match(p.prep.warning,/cache write failed/i);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'ready-with-warning');pass('rejected cache preserves usable guide and terminal warning');}finally{h.cleanup();}
 h=harness();await wait(2);try{const p=h.add('decode-retry');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);h.sandbox.PosePreparation.remove(p.id);h.decode('hang');await assert.rejects(h.sandbox.PosePreparation.prime(p),/could not be decoded/);h.decode('success');assert(await h.sandbox.PosePreparation.prime(p));pass('failed decoded asset cache can recover without changing the guide revision');}finally{h.cleanup();}
 h=harness();await wait(2);try{const p=h.add('manual-deadline');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);const oldMask=p.mask;h.decode('hang');await assert.rejects(h.sandbox.PosePreparation.repair(p,new Blob(['replacement'])),/timed out/);assert.equal(p.mask,oldMask);assert(p.prep.ready);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'ready-with-warning');pass('manual correction decode deadline preserves previous mask and terminates with warning');}finally{h.cleanup();}
 h=harness();await wait(2);try{const p=h.add('manual-superseded');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);h.decode('hang');const correction=h.sandbox.PosePreparation.repair(p,new Blob(['old edit']));h.sandbox.PosePreparation.retry(p.id);h.decode('success');h.resolveDecode();await correction;await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);assert.notEqual(p.prep.quality,'manual');assert(!String(p.prep.warning).includes('Corrected guide'));pass('superseded manual correction cannot overwrite automatic retry or publish its failure');}finally{h.cleanup();}
 h=harness();await wait(2);try{const p=h.add('manual-cache-failure');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);h.storage('fail');const corrected=new Blob(['corrected-mask']);await h.sandbox.PosePreparation.repair(p,corrected);assert.equal(p.mask,corrected);assert(p.prep.ready);assert(p.prep.manualMask);assert.match(p.prep.warning,/Corrected guide.*cache write failed/);assert.match(p.prep.persistenceWarning,/cache write failed/);assert.equal(h.sandbox.PosePreparation.statusOf(p).job.terminalState,'ready-with-warning');h.storage('success');await h.sandbox.PosePreparation.repair(p,corrected);assert.equal(p.prep.persistenceWarning,null);pass('failed corrected-mask cache preserves edit and explicitly warns it is session-only');}finally{h.cleanup();}
 h=harness();await wait(2);try{
   const manual=h.add('manual-ready'),warned=h.add('warnings-ready');
   await until(()=>!h.sandbox.PosePreparation.working&&manual.prep?.quality==='detail'&&warned.prep?.quality==='detail');
   await h.sandbox.PosePreparation.repair(manual,new Blob(['corrected-mask']));
   const manualMask=manual.mask,manualStamp=manual.prep.updatedAt,warnedStamp=warned.prep.updatedAt;
   assert(manual.prep.warning);assert(warned.prep.warning);
   assert.equal(h.el('prepRetry').hidden,true,'warnings on usable guides do not show bulk retry');
   h.mode('fail');const failed=h.add('failed');await until(()=>!h.sandbox.PosePreparation.working&&failed.prep?.status==='error');
   assert.equal(h.el('prepRetry').hidden,false);
   h.mode('success');h.el('prepRetry').click();
   await until(()=>!h.sandbox.PosePreparation.working&&failed.prep?.ready);
   assert.equal(manual.mask,manualMask);assert.equal(manual.prep.updatedAt,manualStamp);assert.equal(manual.prep.quality,'manual');
   assert.equal(warned.prep.updatedAt,warnedStamp);assert.equal(warned.prep.quality,'detail');
   pass('bulk retry targets failed guides and preserves completed warnings and corrected masks');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.detailFail(true);const p=h.add('detail-failed');
   await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.detailRetryable);
   const mask=p.mask,stamp=p.prep.updatedAt;assert(p.prep.ready);assert.equal(p.prep.quality,'fast');
   assert.equal(p.prep.maskSelection.status,'failed');assert.equal(p.prep.maskSelection.normal.status,'error');
   assert.match(p.prep.maskSelection.normal.error,/controlled detail failure/);
   assert.equal(h.el('prepRetry').hidden,false);
   h.detailFail(false);h.el('prepRetry').click();
   assert.equal(p.prep.ready,true,'usable fast guide stays selected during detail retry');
   assert.equal(p.mask,mask,'detail retry does not replace the fast mask before success');
   await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
   assert(p.prep.updatedAt>=stamp);assert.equal(p.prep.detailRetryable,undefined);
   assert.equal(h.el('prepRetry').hidden,true,'generic completed warning does not trigger another retry');
   pass('failed detail retries separately without making fast-ready guide unavailable');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   const p=h.add('legacy-detail-failed');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
   Object.assign(p.prep,{status:'ready-fast',quality:'fast',warning:'Detail refinement unavailable: old failure'});
   delete p.prep.detailRetryable;h.sandbox.PosePreparation.status();
   assert.equal(h.el('prepRetry').hidden,false);
   h.el('prepRetry').click();assert.equal(p.prep.ready,true);
   await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail'&&!p.prep.warning.includes('Detail refinement unavailable'));
   assert.equal(h.el('prepRetry').hidden,true);
   pass('older cached detail failure can retry without a stored retry flag');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.candidateChecks({normal:{score:.58,rawScore:.98,coverage:.47,components:{borderSpillRisk:true,borderRuns:{bottom:.63},bottomEdgeOccupancy:.4662,bottomBandOccupancy:.5671,islandCount:14,isolatedRatio:.01}},
     enhanced:{score:.86,rawScore:.86,coverage:.39,components:{borderSpillRisk:false,borderRuns:{bottom:0}}}});
   const p=h.add('enhanced-wins');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail-enhanced');
   const s=p.prep.maskSelection;assert.equal(s.status,'complete');assert.equal(s.selected,'enhanced');assert.equal(s.reason,'enhanced-score-gain');
   assert.equal(s.normal.metrics.score,.58);assert.equal(s.normal.metrics.rawScore,.98);assert.equal(s.enhanced.metrics.score,.86);
   assert.equal(s.normal.metrics.bottomEdgeOccupancy,.4662);assert.equal(s.normal.metrics.bottomBandOccupancy,.5671);
   assert.equal(s.normal.metrics.islandCount,14);
   assert(s.retryReasons.includes('broad-edge-contact'));assert.equal(s.final.score,.86);
   assert.equal(JSON.parse(JSON.stringify(p.prep)).maskSelection.enhanced.metrics.score,.86);
   pass('winning enhanced candidate retains both scores, uncapped score and selection reason in serializable preparation');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.candidateChecks({normal:{score:.58,rawScore:.99,coverage:.47,components:{borderSpillRisk:true,borderRuns:{bottom:.63}}},
     enhanced:{score:.58,rawScore:.87,coverage:.42,components:{borderSpillRisk:true,borderRuns:{bottom:.57}}}});
   const p=h.add('capped-tie');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
   const s=p.prep.maskSelection;assert.equal(s.selected,'normal');assert.equal(s.reason,'normal-insufficient-enhanced-gain');
   assert.equal(s.enhanced.metrics.rawScore,.87);assert.equal(s.enhanced.metrics.borderRuns.bottom,.57);
   pass('capped-score tie keeps normal and records both uncapped scores and edge runs');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.candidateChecks({normal:{score:.58,rawScore:.99,coverage:.47,components:{borderSpillRisk:true,borderRuns:{bottom:.63}}}});
   h.enhancedFail(true);const p=h.add('enhanced-error');await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.quality==='detail');
   const s=p.prep.maskSelection;assert.equal(s.selected,'normal');assert.equal(s.enhanced.status,'error');
   assert.match(s.enhanced.error,/controlled enhanced failure/);assert.equal(s.reason,'normal-enhanced-error');
   pass('enhanced retry failure is recorded while normal detail remains ready');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.warm('hang');const p=h.add('slow-cold-load');await until(()=>p.prep?.stage==='Loading person model');
   await wait(40);assert.equal(p.prep.stage,'Loading person model');assert.equal(h.cancels().mask,0);
   h.warm('success');h.resolveWarm();await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);
   pass('cold model load outlives old 9s/24s inference gates without cancellation, then guide becomes ready');
 }finally{h.cleanup();}
 h=harness();await wait(2);try{
   h.warm('hang');const p={id:'imported-correction',name:'imported-correction',blob:h.blob,mask:new Blob(['manual mask'])};
   h.photos.push(p);h.sandbox.PosePreparation.enqueue(p);
   await until(()=>!h.sandbox.PosePreparation.working&&p.prep?.ready);
   assert.equal(h.warmCalls(),0);assert.equal(p.prep.quality,'manual');
   pass('imported corrected mask becomes ready without forcing model loading');
 }finally{h.cleanup();}
 fs.writeFileSync('evidence-reliability/scheduler.json',JSON.stringify({level:'L2',environment:'Node VM, mocked canvas/model/storage',passed:tests.length,tests},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
