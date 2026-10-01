/* L2: execute the real save queue against a stalled IndexedDB transaction. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/index.html','utf8');
const source=html.slice(html.indexOf('  function save('),html.indexOf('  function loadImage('));
let calls=0,aborts=0,toasts=0;
const db={transaction(){
  const n=++calls;
  const tx={objectStore:()=>({put(){},delete(){},clear(){}}),abort(){aborts++;}};
  if(n>1)setTimeout(()=>tx.oncomplete(),1);
  return tx;
}};
const ctx={db,state:{},saveCount:0,saveChain:Promise.resolve(),storageFailed:false,storageStatus(){},toast(){toasts++;},setTimeout:(fn)=>setTimeout(fn,10),clearTimeout,Error,Promise};
vm.createContext(ctx);vm.runInContext(source,ctx);
(async()=>{
  const first=ctx.save([{id:'first'}]),second=ctx.save([{id:'second'}]);
  assert.equal(await first,false);assert.equal(await second,true);
  assert.equal(aborts,1);assert.equal(toasts,1);assert.equal(ctx.saveCount,0);
  console.log('PASS L2 stalled IndexedDB write aborts and later save can complete');
  fs.writeFileSync('evidence-reliability/storage.json',JSON.stringify({level:'L2',environment:'Node VM, real save function, mocked IndexedDB',passed:1,tests:['stalled write aborts; queued next write completes; save count releases']},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
