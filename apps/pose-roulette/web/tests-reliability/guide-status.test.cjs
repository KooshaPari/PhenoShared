/* L2: use the app's tile status formatter on observed QA state shapes. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/index.html','utf8');
const source=html.match(/  function readyGuideLabel\(prep\) \{[\s\S]*?\n  \}/)?.[0];
assert(source,'readyGuideLabel source missing');
const context={window:{}};vm.createContext(context);vm.runInContext(source+'\nthis.readyGuideLabel=readyGuideLabel;',context);
const label=context.readyGuideLabel;
const scenic={ready:true,landmarks:[],warning:'No confident reference joints · Mask covers a broad image edge',
 maskValidation:{components:{borderSpillRisk:true}}};
assert.match(label(scenic),/background risk/);
assert.match(label(scenic),/no body joints/);
const outline={ready:true,landmarks:[],warning:'No confident reference joints'};
assert.equal(label(outline),'Outline only · no body joints');
assert.equal(label({ready:true,landmarks:[{x:.5,y:.5}],maskValidation:{hasJointEvidence:false},warning:'Uncertain joints'}),'Outline only · no body joints');
assert.equal(label({ready:true,landmarks:[{x:.5,y:.5}],warning:''}),'Ready · guide + coach');
assert.equal(label({ready:true,landmarks:[{x:.5,y:.5}],warning:'Review this guide'}),'Ready · review guide');
assert(!label({...scenic,manualMask:true}).includes('background risk'),'manual correction cannot inherit stale automatic edge risk');
assert(html.includes('preparation.textContent=guideLabel'),'visible tile uses the formatter');
assert(html.includes("' · '+guideLabel"),'reference button reads the same status');
console.log('PASS L2 tiles distinguish background risk, no-joint outline and corrected mask status');
