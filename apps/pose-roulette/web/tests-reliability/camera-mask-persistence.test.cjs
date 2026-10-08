/* L2: real camera persistence and editor apply, controlled asynchronous encoder. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/camera.js','utf8');
const persistSource=source.slice(source.indexOf('  async function persistMask(mask=S.baseMask){'),source.indexOf('  function changeGuide(){'));
const applySource=source.slice(source.indexOf('  async function applyEditor(){'),source.indexOf('  function paintBrush('));
function harness(){
 const old={id:'old',mask:'old-mask'},next={id:'next',mask:'next-mask'},mask={};
 const S={pose:old,baseMask:mask,active:true,generation:1,sourceVersion:1,maskVersion:1};
 let resolve,reject;const events=[],els={guideMode:{value:'outline'},applyMask:{disabled:false},editorStatus:{textContent:''}};let completion=Promise.resolve({applied:true,durable:true});
 const h={S,E:{mask},PoseMasks:{serialize:()=>new Promise((a,b)=>{resolve=a;reject=b;})},window:{dispatchEvent:e=>{events.push(e);e.detail.completion=completion;}},CustomEvent:function(type,options){Object.assign(this,{type,...options});},$:id=>els[id],cancelMask(){S.maskVersion++;},processMask(){h.processed=(h.processed||0)+1;},closeEditor(){h.closed=(h.closed||0)+1;},changeGuide(){h.changed=(h.changed||0)+1;},status(text){h.status=text;}};
 vm.createContext(h);vm.runInContext(persistSource+applySource,h);
 return {h,S,old,next,mask,events,resolve:blob=>resolve(blob),reject:e=>reject(e),els,completion(promise){completion=promise;}};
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
 x=harness();let acknowledge;x.completion(new Promise(r=>acknowledge=r));task=x.h.applyEditor();x.resolve('pending-edit');await new Promise(r=>setImmediate(r));
 assert.equal(x.h.closed||0,0,'editor stays open until validation completes');assert.equal(x.els.applyMask.disabled,true);
 acknowledge({applied:false});await task;assert.equal(x.h.closed||0,0);assert.equal(x.h.E.mask,x.mask);assert.equal(x.els.applyMask.disabled,false);
 x=harness();const invalidDraft={};x.h.E.mask=invalidDraft;x.completion(Promise.reject(Error('invalid mask')));task=x.h.applyEditor();x.resolve('invalid-edit');await task;
 assert.equal(x.h.closed||0,0);assert.match(x.els.editorStatus.textContent,/invalid mask/);assert.equal(x.h.E.mask,invalidDraft);assert.equal(x.S.baseMask,x.mask,'invalid draft never replaces active guide');assert.equal(x.h.processed||0,0);
 x=harness();x.completion(Promise.resolve({applied:true,durable:false,warning:'Usable for this session; cache write failed.'}));task=x.h.applyEditor();x.resolve('session-edit');await task;
 assert.equal(x.h.closed,1);assert.match(x.h.status,/session/);
 x=harness();let late;x.completion(new Promise(r=>late=r));task=x.h.applyEditor();x.resolve('late-edit');await new Promise(r=>setImmediate(r));x.S.maskVersion++;x.h.E.mask={};late({applied:true});await task;assert.equal(x.h.closed||0,0,'late validation must not close another editor');
 x=harness();task=x.h.persistMask();x.reject(Error('encoder failed'));await assert.rejects(task,/encoder failed/);assert.equal(x.old.mask,'old-mask');assert.equal(x.events.length,0);
 console.log('PASS L2 camera mask persistence rejects stale selection/session/source/operation/mask and preserves current editor');
})().catch(e=>{console.error(e);process.exitCode=1;});
