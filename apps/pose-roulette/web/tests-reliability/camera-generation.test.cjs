/* Camera generation controls and cancellation ownership, with mocked DOM/model APIs. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/camera.js','utf8');
const section=source.slice(source.indexOf('  function updateGuideControls(){'),source.indexOf('  const makeCanvas='))+'\n'
  +source.slice(source.indexOf('  async function buildMask('),source.indexOf('  const E='))+'\n'
  +source.slice(source.indexOf('  function openEditor(){'),source.indexOf('  function closeEditor()'));
const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{disabled:false,hidden:false,title:'',textContent:''});return elements.get(id);};
const cancelOwners=[],inferenceCalls=[];
let finishInference;
const S={source:null,maskBusy:false,maskVersion:0,sourceVersion:1,active:true};
const h={S,$:el,PoseMasks:{
  cancel(owner){cancelOwners.push(owner);},
  infer(...args){inferenceCalls.push(args);return new Promise(resolve=>{finishInference=resolve;});}
},status:t=>{el('guideStatus').textContent=t;}};
vm.createContext(h);vm.runInContext(section+'\nthis.controls=updateGuideControls;this.cancel=cancelMask;this.build=buildMask;this.edit=openEditor;',h);

h.controls();
assert(el('buildGuide').disabled&&el('editMask').disabled&&el('editorAI').disabled);
assert.match(el('editMask').title,/still loading/);
Promise.resolve().then(async()=>{
  await h.build();
  assert.match(el('guideStatus').textContent,/still loading/);
  h.edit();
  assert.match(el('guideStatus').textContent,/still loading/);
  h.cancel();
  assert.equal(cancelOwners.length,0,'idle camera must not cancel preprocessing model work');
  S.source={width:4,height:4};h.controls();
  assert(!el('buildGuide').disabled&&!el('editMask').disabled&&!el('editorAI').disabled);
  const pending=h.build();
  assert.equal(inferenceCalls.length,1);
  assert.equal(inferenceCalls[0][4].owner,'camera','camera inference must claim its worker owner');
  assert.equal(S.maskBusy,true);
  assert(el('buildGuide').disabled&&!el('editMask').disabled&&el('editorAI').disabled);
  h.cancel();
  assert.deepEqual(cancelOwners,['camera'],'camera cancel must target only its worker owner');
  finishInference({width:4,height:4});await pending;
  assert(!el('buildGuide').disabled&&!el('editorAI').disabled);
  console.log('PASS L2 camera generation waits for source and isolates camera worker ownership');
}).catch(e=>{console.error(e);process.exitCode=1;});
