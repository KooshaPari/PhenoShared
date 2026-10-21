/* L2: exercise the app's actual preparation export function with private metadata. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const page=fs.readFileSync('public/index.html','utf8');
const source=page.match(/  async function exportPreparation\(prep\) \{[\s\S]*?\n  \}/)?.[0];
assert(source,'exportPreparation handler changed location');
const context={Blob,toDataURL:async()=>"data:image/png;base64,AA=="};vm.createContext(context);
vm.runInContext(source+'\nthis.exportPreparation=exportPreparation;',context);
(async()=>{
 const maskSelection={schema:1,status:'complete',normal:{status:'ok',metrics:{score:.58,rawScore:.99,bottomEdgeOccupancy:.4662,bottomBandOccupancy:.5671,islandCount:14}},
   enhanced:{status:'error',error:'controlled failure'},selected:'normal',reason:'normal-enhanced-error'};
 const exported=await context.exportPreparation({ready:true,mask:new Blob(['private mask']),maskSelection});
 const parsed=JSON.parse(JSON.stringify(exported));
 assert.equal(parsed.mask,'data:image/png;base64,AA==');
 assert.equal(parsed.maskSelection.normal.metrics.rawScore,.99);
 assert.equal(parsed.maskSelection.normal.metrics.bottomEdgeOccupancy,.4662);
 assert.equal(parsed.maskSelection.normal.metrics.bottomBandOccupancy,.5671);
 assert.equal(parsed.maskSelection.normal.metrics.islandCount,14);
 assert.equal(parsed.maskSelection.enhanced.error,'controlled failure');
 assert.equal(parsed.maskSelection.reason,'normal-enhanced-error');
 console.log('PASS L2 private deck preparation export retains candidate scores, failure and selection reason');
})().catch(e=>{console.error(e);process.exitCode=1;});
