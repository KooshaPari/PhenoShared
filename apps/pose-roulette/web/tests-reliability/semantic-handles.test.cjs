const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('public/pose-semantics.js','utf8');
const sandbox={window:{},console};vm.createContext(sandbox);vm.runInContext(src,sandbox);
const p=(x,y)=>({x,y,z:0,visibility:1,presence:1}),pts=[];
pts[0]=p(.5,.12);pts[11]=p(.38,.30);pts[12]=p(.62,.30);pts[13]=p(.28,.25);pts[14]=p(.72,.25);pts[15]=p(.40,.13);pts[16]=p(.60,.13);pts[23]=p(.43,.58);pts[24]=p(.57,.58);pts[25]=p(.44,.75);pts[26]=p(.56,.75);pts[27]=p(.55,.95);pts[28]=p(.45,.95);
const s=sandbox.window.PoseSemantics.describe(pts);
assert(s.family.includes('hands-near-head / elbows-open'));
assert(s.family.includes('crossed'));
assert(s.critical.includes('leftElbow')&&s.critical.includes('leftAnkle'));
assert(s.freedom.adaptiveWidthPct<=10);
console.log('PASS semantic family / DOF profile',s.family);

const missingKnees=pts.slice();missingKnees[25]=null;missingKnees[26]=null;
const withoutKnees=sandbox.window.PoseSemantics.describe(missingKnees);
assert(withoutKnees.family.includes('crossed'));
assert(!withoutKnees.critical.includes('leftKnee')&&!withoutKnees.critical.includes('rightKnee'));
assert(withoutKnees.critical.includes('leftAnkle'));
assert.equal(withoutKnees.metrics.leftKnee,null);
assert(withoutKnees.unknown.includes('left-knee-geometry'));
console.log('PASS L1 ankles can define stance without inventing knee evidence');
for(const value of [NaN,Infinity,1.1,-1]){
 const bad=pts.slice();bad[15]={...pts[15],visibility:value,presence:value};
 const result=sandbox.window.PoseSemantics.describe(bad);
 assert(!result.critical.includes('leftWrist'));
 assert.equal(result.confidence[15],0);
 assert.equal(result.metrics.leftElbow,null);
 assert(result.unknown.includes('wrist-placement'));
}
console.log('PASS L1 invalid confidence cannot create measured joints or coaching handles');
const missingHands=pts.slice();missingHands[15]=null;missingHands[16]=null;
const occluded=sandbox.window.PoseSemantics.describe(missingHands);
assert.equal(occluded.arms,'elbows-open / hands-occluded');
assert(occluded.critical.includes('leftElbow'));
assert(!occluded.critical.includes('leftWrist'));
assert.equal(occluded.posture,'unknown');
console.log('PASS L1 open elbows remain useful with unknown wrists and physical support');
