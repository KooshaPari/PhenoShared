/* L2: real camera persistence and editor apply, controlled asynchronous encoder. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/camera.js','utf8');
const persistSource=source.slice(source.indexOf('  async function persistMask(){'),source.indexOf('  function changeGuide(){'));
const applySource=source.slice(source.indexOf('  async function applyEditor(){'),source.indexOf('  function paintBrush('));
function harness(){
 const old={id:'old',mask:'old-mask'},next={id:'next',mask:'next-mask'},mask={};
 const S={pose:old,baseMask:mask,active:true,generation:1,sourceVersion:1,maskVersion:1};
 let resolve,reject;const events=[],els={guideMode:{value:'outline'}};
 const h={S,E:{mask},PoseMasks:{serialize:()=>new Promise((a,b)=>{resolve=a;reject=b;})},window:{dispatchEvent:e=>events.push(e)},CustomEvent:function(type,options){Object.assign(this,{type,...options});},$:id=>els[id],cancelMask(){S.maskVersion++;},processMask(){},closeEditor(){h.closed=(h.closed||0)+1;},changeGuide(){h.changed=(h.changed||0)+1;}};
 vm.createContext(h);vm.runInContext(persistSource+applySource,h);
 return {h,S,old,next,mask,events,resolve:blob=>resolve(blob),reject:e=>reject(e)};
}
(async()=>{
 let x=harness(),task=x.h.persistMask();x.S.pose=x.next;x.S.sourceVersion++;x.resolve('serialized-old');await task;
 assert.equal(x.next.mask,'next-mask','old mask must never be assigned to newly selected pose');
 assert.equal(x.old.mask,'old-mask');assert.equal(x.events.length,0,'stale save must not dispatch');
 for(const invalidate of [x=>x.S.active=false,x=>x.S.generation++,x=>x.S.sourceVersion++,x=>x.S.maskVersion++,x=>x.S.baseMask={}]){
  x=harness();task=x.h.persistMask();invalidate(x);x.resolve('stale');assert.equal(await task,false);assert.equal(x.events.length,0);assert.equal(x.old.mask,'old-mask');
 }
 x=harness();task=x.h.persistMask();x.resolve('current');assert.equal(await task,true);assert.equal(x.old.mask,'old-mask','event candidate must not mutate canonical pose before validation');assert.equal(x.events[0].detail.id,'old');assert.equal(x.events[0].detail.blob,'current');
 x=harness();task=x.h.applyEditor();x.S.pose=x.next;x.S.sourceVersion++;x.resolve('old-edit');await task;assert.equal(x.h.closed||0,0,'stale apply must not close a newer editor');assert.equal(x.h.changed||0,0);
 x=harness();task=x.h.applyEditor();x.resolve('edit');await task;assert.equal(x.h.closed,1);assert.equal(x.h.changed,1);
 x=harness();task=x.h.persistMask();x.reject(Error('encoder failed'));await assert.rejects(task,/encoder failed/);assert.equal(x.old.mask,'old-mask');assert.equal(x.events.length,0);
 console.log('PASS L2 camera mask persistence rejects stale selection/session/source/operation/mask and preserves current editor');
})().catch(e=>{console.error(e);process.exitCode=1;});
