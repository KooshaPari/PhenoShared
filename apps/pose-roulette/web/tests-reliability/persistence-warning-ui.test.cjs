/* L2 actual preparation-event camera handler; mocked camera state and DOM. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(){
  let handler,visible='',reloads=0;const baseMask={existing:'guide'},S={active:true,pose:{id:'p'},baseMask};
  const ctx={S,window:{addEventListener(name,fn){assert.equal(name,'pose-preparation');handler=fn;}},setGuideGate(){},status(text){visible=text;},$:()=>({hidden:true}),loadPose(){reloads++;return Promise.resolve();},guideGate:{hidden:true}};
  vm.createContext(ctx);const source=fs.readFileSync('public/camera.js','utf8'),start=source.indexOf("  window.addEventListener('pose-preparation',event=>{");vm.runInContext(source.slice(start,source.indexOf('\n\n  async function refreshLenses',start)),ctx);
  return {S,baseMask,fire:detail=>handler({detail}),get visible(){return visible;},get reloads(){return reloads;}};
}
test('L2 active corrected-mask save failure visibly warns while retaining current guide',()=>{
  const h=harness(),warning='Corrected guide is usable for this session; cache write failed. Save or retry before reloading.';
  h.fire({id:'p',ready:true,persistenceWarning:warning});assert.equal(h.visible,warning);assert.equal(h.S.baseMask,h.baseMask);assert.equal(h.reloads,0);
});
test('L2 unrelated pose or inactive camera cannot display persistence warning',()=>{
  const h=harness();h.fire({id:'other',ready:true,persistenceWarning:'wrong pose'});assert.equal(h.visible,'');h.S.active=false;h.fire({id:'p',ready:true,persistenceWarning:'closed camera'});assert.equal(h.visible,'');assert.equal(h.reloads,0);
});
