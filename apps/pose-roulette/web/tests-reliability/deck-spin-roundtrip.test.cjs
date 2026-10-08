/* L2: execute the real deck export/import handlers and recap match across empty profiles. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const page=fs.readFileSync('public/index.html','utf8');
const start=page.indexOf('  function deckSpin('),end=page.indexOf("  $('spinBtn').addEventListener('click', spin);",start);
assert(start>=0&&end>start,'deck handlers moved');
const handlers=page.slice(start,end);
const recap=fs.readFileSync('public/recap.js','utf8');
let nextId=0;
function profile(initial={}){
  const events=[],downloads=[],saves=[],elements=new Map();
  const element=id=>{if(!elements.has(id))elements.set(id,{value:'',textContent:'',hidden:true});return elements.get(id);};
  const state={photos:[],lastId:null,lastSpin:null,round:1,noRepeats:true,busy:false,...initial};
  const listeners=new Map(),window={addEventListener(name,fn){(listeners.get(name)||listeners.set(name,[]).get(name)).push(fn);},dispatchEvent(event){events.push(event);for(const fn of listeners.get(event.type)||[])fn(event);}};
  class CustomEvent{constructor(type,{detail}={}){this.type=type;this.detail=detail;}}
  const h={state,window,CustomEvent,Blob,Uint8Array,Date,Math,Number,Promise,
    TAU:Math.PI*2,MAX_DECK_BYTES:150*1024*1024,MAX_PHOTOS:200,MAX_FILE_BYTES:40*1024*1024,
    hydrationPromise:Promise.resolve(),$:element,blocked:()=>false,render:()=>{},closeDialog:()=>{},note:()=>{},toast:()=>{},
    titleOf:p=>p.name||'Untitled pose',toDataURL:async()=>"data:image/png;base64,AA==",exportPreparation:async()=>undefined,
    preparePhoto:async(blob,name)=>({id:'imported-'+(++nextId),name,blob,used:false}),cacheThumb:async()=>{},
    importPreparation:async()=>null,save:async()=>{saves.push({lastId:state.lastId,lastSpin:state.lastSpin,round:state.round,photos:state.photos.map(p=>({id:p.id,used:p.used}))});return true;},
    document:{createElement:()=>({click(){},remove(){}}),body:{append(){}}},
    URL:{createObjectURL(blob){downloads.push(blob);return 'blob:deck'},revokeObjectURL(){}},
    setTimeout:()=>0,atob:s=>Buffer.from(s,'base64').toString('binary')};
  vm.createContext(h);vm.runInContext(recap+'\n'+handlers+'\nthis.exportDeck=exportDeck;this.importDeck=importDeck;',h);
  return {h,state,events,downloads,saves};
}
const wheel='data:image/png;base64,AA==';
const first={id:'first-id',name:'Pose 0',blob:new Blob(['first'],{type:'image/png'}),used:true};
const original={id:'original-id',name:'Pose A',blob:new Blob(['image'],{type:'image/png'}),used:true};
(async()=>{
  const source=profile({photos:[first,original],lastId:original.id,round:3,lastSpin:{winnerId:original.id,name:'Pose A',wheel,start:.3,travel:32,target:1.2,duration:3400}});
  await source.h.exportDeck();
  assert.equal(source.downloads.length,1);
  const data=JSON.parse(await source.downloads[0].text());
  assert.equal(data.version,1);assert.equal(data.lastIndex,1);assert.equal(data.photos[1].used,true);
  assert.deepEqual(Object.keys(data.lastSpin).sort(),['duration','start','target','travel','wheel']);
  assert.equal(data.lastSpin.wheel,wheel);

  const target=profile();
  await target.h.importDeck(new Blob([JSON.stringify(data)],{type:'application/json'}));
  assert.equal(target.state.photos.length,2);assert.equal(target.state.round,3);
  assert.equal(target.state.photos[1].used,true);assert.equal(target.state.lastId,target.state.photos[1].id);
  assert.notEqual(target.state.lastId,original.id,'new profile must use a fresh photo ID');
  assert.equal(target.state.lastSpin.winnerId,target.state.lastId,'spin must map to the imported ID');
  assert.equal(target.h.window.PoseRecap.match(target.state.lastId)?.wheel,wheel,'recap must recognize restored last pick');
  assert.equal(target.h.window.PoseRecap.match(original.id),null);
  assert.equal(target.events.filter(e=>e.type==='pose-spin').length,1);
  assert.equal(target.saves.at(-1).lastSpin.winnerId,target.state.lastId,'restored spin must persist on import');

  const resetSource=profile({photos:[{...original,used:false}],lastId:original.id,round:4,lastSpin:{winnerId:original.id,name:'Pose A',wheel,start:.3,travel:32,target:1.2,duration:3400}});
  await resetSource.h.exportDeck();
  const resetData=JSON.parse(await resetSource.downloads[0].text());
  assert(resetData.lastSpin,'a reset round must not discard its previous last pick');
  const resetTarget=profile();
  await resetTarget.h.importDeck(new Blob([JSON.stringify(resetData)],{type:'application/json'}));
  assert.equal(resetTarget.state.round,4);assert.equal(resetTarget.state.photos[0].used,false);
  assert(resetTarget.h.window.PoseRecap.match(resetTarget.state.lastId),'recap must survive round reset');

  const legacy=profile();delete data.lastSpin;
  await legacy.h.importDeck(new Blob([JSON.stringify(data)],{type:'application/json'}));
  assert.equal(legacy.state.photos[1].used,true);assert.equal(legacy.state.lastId,legacy.state.photos[1].id);
  assert.equal(legacy.state.lastSpin,null);assert.equal(legacy.h.window.PoseRecap.match(legacy.state.lastId),null);

  const corrupt=profile();data.lastSpin={wheel:'data:text/html;base64,AA==',start:0,travel:32,target:1,duration:3400};
  await corrupt.h.importDeck(new Blob([JSON.stringify(data)],{type:'application/json'}));
  assert.equal(corrupt.state.lastSpin,null);assert.equal(corrupt.events.filter(e=>e.type==='pose-spin').length,0);

  const noPick=profile();data.lastSpin={wheel,start:.3,travel:32,target:1.2,duration:3400};data.lastIndex=8;
  await noPick.h.importDeck(new Blob([JSON.stringify(data)],{type:'application/json'}));
  assert.equal(noPick.state.lastId,null);assert.equal(noPick.state.lastSpin,null);
  data.lastIndex=1;

  const existing=profile({photos:[{...original,id:'existing',used:true}],lastId:'existing',round:7,lastSpin:{winnerId:'existing',wheel,start:0,travel:32,target:1,duration:3400}});
  await existing.h.importDeck(new Blob([JSON.stringify(data)],{type:'application/json'}));
  assert.equal(existing.state.photos.length,3);assert.equal(existing.state.photos[1].used,false);assert.equal(existing.state.photos[2].used,false);
  assert.equal(existing.state.lastId,'existing');assert.equal(existing.state.round,7);
  assert.equal(existing.state.lastSpin.winnerId,'existing');assert.equal(existing.events.filter(e=>e.type==='pose-spin').length,0);

  console.log('PASS L2 post-spin deck roundtrip remaps recap; legacy, invalid, and additive imports stay bounded');
})().catch(e=>{console.error(e);process.exitCode=1;});
