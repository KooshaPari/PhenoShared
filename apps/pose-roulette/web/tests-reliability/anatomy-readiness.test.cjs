const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('public/pose-semantics.js','utf8'),ctx);
const S=ctx.window.PoseSemantics,F=require('../public/pose-fit.js');
const p=(x,y)=>({x,y,visibility:.95,presence:.95}),full=[];
for(const [i,x,y] of [[11,.35,.3],[12,.65,.3],[13,.25,.45],[14,.75,.45],[15,.15,.6],[16,.85,.6],[23,.4,.6],[24,.6,.6],[25,.4,.75],[26,.6,.75],[27,.4,.95],[28,.6,.95]])full[i]=p(x,y);
assert.equal(S.readiness([]).state,'none');
const partial=full.slice();partial[15]=null;partial[16]=null;partial[25]=null;
const r=S.readiness(partial);assert.equal(r.count,9);assert.equal(r.regions.leftArm.complete,false);assert.equal(r.regions.rightLeg.complete,true);assert.deepEqual(Array.from(r.measurableAngles),['rightKnee']);
assert.equal(S.describe(partial).metrics.leftElbow,null);assert.equal(S.describe(partial).anatomy.count,9);
for(const value of [undefined,NaN,Infinity,1.1,-1]){const bad=full.slice();bad[11]={x:.35,y:.3,visibility:value,presence:value};assert.equal(S.readiness(bad).state,'partial');assert.equal(F.compare(bad,full).valid,false);}
const sparse=full.slice();sparse[15]=null;sparse[16]=null;assert.doesNotThrow(()=>F.compare(full,sparse));
for(const aspect of [.5,1,2,3]){const m=F.poseMetrics(full,aspect);assert(Number.isFinite(m.armSpan));assert(Number.isFinite(m.rightHandOut));const fit=F.compare(full,full,{aspect});assert.equal(fit.valid,true,JSON.stringify(fit));assert.equal(fit.score,100);}
assert.equal(F.poseMetrics(full,NaN),null);
const html=fs.readFileSync('public/index.html','utf8'),formatter=html.match(/  function readyGuideLabel\(prep\) \{[\s\S]*?\n  \}/)[0];
vm.runInContext(formatter+';this.label=readyGuideLabel',ctx);
assert.match(ctx.label({landmarks:partial}),/9\/12 joints/);assert.equal(ctx.label({landmarks:[p(.5,.5)]}),'Outline only · no body joints');
console.log('PASS observed regional anatomy, missing angle evidence, safe confidences, sparse live joints, aspect-correct metrics and truthful tile status');
const coach=fs.readFileSync('public/coach.js','utf8');
const start=coach.indexOf('  function displayShape('),end=coach.indexOf('  function mappedReference(',start);
assert(start>=0&&end>start);
const elements=Object.fromEntries(['fitScore','fitGrade','fitHint','fitDetail','shapeScore','spreadScore','framingScore','visibleScore'].map(id=>[id,{textContent:''}]));
const hudCtx={$:id=>elements[id],hud:{classList:{remove(){}}},stabilizer:{reset(){}},clearSkeleton(){},signal(){},window:{PoseCameraAdaptiveGuide(){}},console};
vm.createContext(hudCtx);vm.runInContext(coach.slice(start,end)+';this.shape=displayShape',hudCtx);
hudCtx.shape({similarity:88},true,'Reference has no observed body joints · use a clearer reference and retry preparation.');
assert.equal(elements.fitGrade.textContent,'SHAPE');assert.equal(elements.fitScore.textContent,'—');assert.match(elements.fitDetail.textContent,/Reference has no observed body joints/);
hudCtx.shape({similarity:87},false,'Joint tracking unavailable · Retry tracking.');assert.match(elements.fitDetail.textContent,/Retry tracking/);assert.equal(elements.fitScore.textContent,'—');
assert(coach.includes("if(poseError&&!mask){invalid('Joint tracking unavailable · Retry tracking')"));
console.log('PASS real SHAPE HUD retains anatomy recovery and never emits a partial anatomical score');

const anatomyStart=coach.indexOf('  function anatomyLine('),anatomyEnd=coach.indexOf('  function mappedReference(',anatomyStart);
const anatomyElements={referenceAnatomy:{textContent:''},liveAnatomy:{textContent:''}};
const anatomyCtx={window:{PoseSemantics:S},mode:{value:'coach'},$:id=>anatomyElements[id]};vm.createContext(anatomyCtx);vm.runInContext(coach.slice(anatomyStart,anatomyEnd)+';this.line=anatomyLine;this.update=updateAnatomy',anatomyCtx);
anatomyCtx.update(partial,full,{referenceAspect:2,liveAspect:2});
assert.match(anatomyElements.referenceAnatomy.textContent,/elbow L unknown \/ R unknown/);assert.match(anatomyElements.referenceAnatomy.textContent,/left arm, right arm, left leg/);assert.match(anatomyElements.liveAnatomy.textContent,/12\/12 joints observed/);assert(!anatomyElements.liveAnatomy.textContent.includes('unknown'));
anatomyCtx.update([],partial);assert.match(anatomyElements.referenceAnatomy.textContent,/no observed body joints/);assert.match(anatomyElements.liveAnatomy.textContent,/9\/12 joints observed/);
anatomyCtx.update(full,null,{error:'graphics error'});assert.equal(anatomyElements.liveAnatomy.textContent,'Live: joint tracking unavailable. Retry tracking.');
const before=anatomyElements.liveAnatomy.textContent;anatomyCtx.mode.value='standard';anatomyCtx.update([],[]);assert.equal(anatomyElements.liveAnatomy.textContent,before);
assert(coach.includes("$('fitAnatomy').hidden=mode.value!=='coach'||hud.hidden"));
console.log('PASS Coach-only observed reference/live angle detail, partial and missing regions, wide frame, no-joint recovery and error state');

const outside=full.slice();outside[15]={...full[15],x:2};assert.equal(S.describe(outside).metrics.leftElbow,null);assert.match(anatomyCtx.line(outside,'Reference'),/elbow L unknown/);
console.log('PASS out-of-frame triples cannot emit measured anatomy angles');
