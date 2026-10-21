const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {Jobs}=require('../public/job-lifecycle.js'),{EvidenceState}=require('../public/tracking-state.js'),M=require('../public/mesh-safety.js'),O=require('../public/reference-orientation.js'),R=require('../public/registration.js');
let tests=[];function test(name,f){f();tests.push(name);console.log('PASS L1',name);}
test('superseded job cannot transition or overwrite terminal result',()=>{let at=0;const j=new Jobs({now:()=>at});const a=j.start('p',{generation:1,sourceRevision:1});at=10;const b=j.start('p',{generation:2,sourceRevision:1});assert.equal(a.terminalState,'superseded');assert(!j.finish(a,'ready',1));assert(j.owns('p',b));});
test('actual elapsed stage duration and deadline, no percentage',()=>{let at=10;const j=new Jobs({now:()=>at}),a=j.start('p',{generation:1,sourceRevision:1,budgetMs:20});at=25;j.stage(a,'segmentation');assert.equal(a.stages[0].durationMs,15);at=31;assert(j.snapshot('p').overBudget);assert(!('progress' in a));j.finish(a,'failed');assert(!j.snapshot('p').overBudget);});
test('all five terminal states are final',()=>{for(const state of ['ready','ready-with-warning','failed','cancelled','superseded']){const j=new Jobs(),a=j.start('p');assert(j.finish(a,state));assert(!j.stage(a,'working'));assert(!j.finish(a,'ready'));}});
test('three watchdog ticks of one observation cannot acquire BODY',()=>{const t=new EvidenceState();for(const now of [0,100,200])t.update({body:true,id:'same',observedAt:0},now);assert.equal(t.state,'SEARCH');});
test('three fast frames cannot skip persistence duration',()=>{const t=new EvidenceState();for(const now of [0,1,2])t.update({shape:true,id:now,observedAt:now},now);assert.equal(t.state,'SEARCH');});
test('fresh mask acquires SHAPE without any joints or anatomical score',()=>{const t=new EvidenceState();let r;for(const now of [0,100,200])r=t.update({shape:true,id:now,observedAt:now},now);assert.equal(r.state,'SHAPE');assert(!r.canCoach);});
test('BODY transient loss retains state but immediately disables stale coaching',()=>{const t=new EvidenceState();for(const now of [0,100,200])t.update({body:true,id:now,observedAt:now},now);const r=t.update({shape:true,id:300,observedAt:300},300);assert.equal(r.state,'BODY');assert(!r.canCoach);for(const now of [500,700])t.update({shape:true,id:now,observedAt:now},now);assert.equal(t.state,'SHAPE');});
test('expired and future evidence cannot coach',()=>{const t=new EvidenceState();for(const now of [0,100,200])t.update({body:true,id:now,observedAt:now},now);assert.equal(t.update({body:true,id:900,observedAt:200},900).state,'SEARCH');assert(!t.update({body:true,id:1000,observedAt:2000},1000).canCoach);});
test('lock resets after long observation gap and rejects duplicate timestamps',()=>{const l=new R.Lock(),r={valid:true,matrix:R.IDENTITY,angle:0};l.update(r,0);l.update(r,100);assert(!l.update(r,100));assert(l.update(r,200));assert(!l.update(r,2000));});
const src=[[0,0],[100,0],[0,100],[100,100]],defaults={src,dst:src,imageWidth:100,imageHeight:100,width:100,height:100,rigid:R.IDENTITY};
test('identity mesh passes and reports separate residual metrics',()=>{const r=M.validate({...defaults,evaluate:p=>p});assert(r.valid,JSON.stringify(r));assert(r.maxDisplacement<1e-12);assert.equal(r.canonicalMismatch,0);assert.equal(r.adaptedResidual,0);});
test('legitimate mirrored rigid baseline does not count as inversion',()=>{const r=M.validate({...defaults,rigid:R.mirror,dst:src.map(([x,y])=>[100-x,y]),evaluate:([x,y])=>[100-x,y]});assert(r.valid,JSON.stringify(r));});
test('mesh inversion rejected against unmirrored rigid baseline',()=>assert.equal(M.validate({...defaults,evaluate:([x,y])=>[100-x,y]}).reason,'mesh-inversion'));
test('excessive displacement rejected',()=>assert.equal(M.validate({...defaults,evaluate:([x,y])=>[x+20,y]}).reason,'excessive-displacement'));
test('nonfinite output and missing baseline rejected',()=>{assert.equal(M.validate({...defaults,evaluate:()=>[NaN,0]}).reason,'nonfinite-mesh');assert.equal(M.validate({...defaults,rigid:null,evaluate:p=>p}).reason,'rigid-baseline-required');});
test('invalid dimensions, anchors and safety bounds fail closed',()=>{for(const change of [{width:NaN},{height:0},{imageWidth:Infinity},{src:[]},{dst:[]},{dst:[[NaN,0],[0,0],[0,1],[1,1]]},{maxShift:NaN},{maxBending:Infinity},{minAreaRatio:0}])assert.equal(M.validate({...defaults,evaluate:p=>p,...change}).valid,false);});
test('malformed solver output cannot bypass mesh rejection',()=>{for(const q of [null,[],[0],[0,0,0]])assert.equal(M.validate({...defaults,evaluate:()=>q}).reason,'nonfinite-mesh');});
test('nonfinite anchor residual rejected even when sampled mesh is valid',()=>{const anchors=[[13,17],[83,19],[23,89]],r=M.validate({...defaults,src:anchors,dst:anchors,evaluate:p=>anchors.some(a=>a[0]===p[0]&&a[1]===p[1])?[NaN,0]:p});assert.equal(r.reason,'nonfinite-anchor');});
for(const q of [0,1,2,3])test('quarter-turn '+q+' inverse coordinates and asymmetric mask',()=>{const p={x:.2,y:.7};let r=p;for(let i=0;i<q;i++)r={x:1-r.y,y:r.x};const z=O.inversePoint(r,q);assert(Math.abs(z.x-p.x)<1e-10&&Math.abs(z.y-p.y)<1e-10);let m={width:3,height:2,alpha:new Float32Array([1,2,3,4,5,6]).buffer};for(let i=0;i<q;i++)m=O.inverseMask(m,3);m=O.inverseMask(m,q);assert.deepEqual(Array.from(new Float32Array(m.alpha)),[1,2,3,4,5,6]);assert.equal(m.width,3);});
test('missing pose points never count as confident rotation rescue',()=>{assert.equal(O.support([]),0);assert.equal(O.support([Array(33).fill({x:.5,y:.5})]),0);});
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../public/pose-semantics.js'),'utf8'),ctx);
test('semantic state explicitly retains unknown posture and occluded wrists',()=>{const p=ctx.window.PoseSemantics.describe([]);assert(p.unknown.includes('physical-posture'));assert(p.unknown.includes('wrist-placement'));assert.equal(p.observed.screenOrientation,null);assert.equal(p.flexibleFeatures.length,0);});
const maskCtx={window:{}};vm.createContext(maskCtx);vm.runInContext(fs.readFileSync(require.resolve('../public/masks.js'),'utf8'),maskCtx);
function personRaster(){const w=100,h=200,a=new Uint8Array(w*h),rect=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)a[y*w+x]=255;};rect(37,24,63,95);rect(30,90,70,112);rect(24,108,46,154);rect(54,108,76,154);rect(8,47,38,60);rect(62,47,92,60);return {w,h,a,rect};}
test('mask-only human-shape score accepts connected plausible silhouette without landmarks',()=>{const {w,h,a}=personRaster(),r=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);assert(!r.hasJointEvidence);assert(r.score>.82,JSON.stringify(r));assert.equal(r.components.islandCount,0);});
test('landmark evidence is sampled safely and improves torso-supported mask score',()=>{const {w,h,a}=personRaster(),good=[];for(const i of [11,12,23,24])good[i]={x:.5,y:.5,visibility:.95,presence:.95};const supported=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,good);assert(supported.hasJointEvidence);assert(supported.coreSupport>.99);const bad=[];for(const i of [11,12,23,24])bad[i]={x:.05,y:.05,visibility:.95,presence:.95};assert(maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,bad).score<supported.score);});
test('mask scorer penalizes disconnected foreground islands',()=>{const {w,h,a,rect}=personRaster(),clean=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);rect(1,160,22,181);const fragmented=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);assert(fragmented.components.islandCount>=1);assert(fragmented.components.connectivity<clean.components.connectivity);assert(fragmented.score<clean.score);});
test('mask scorer rejects frame-filling scenic blob without landmarks',()=>{const w=100,h=160,a=new Uint8Array(w*h);a.fill(255);const r=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);assert(!r.hasJointEvidence);assert(r.score<.30,JSON.stringify(r));});
test('connected foreground spanning bottom edge triggers review and enhanced retry score',()=>{
 const {w,h,a,rect}=personRaster(),clean=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
 rect(31,148,70,190);rect(17,186,99,200);
 const contaminated=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
 assert.equal(clean.components.borderSpillRisk,false);assert.equal(contaminated.components.borderSpillRisk,true,JSON.stringify(contaminated));
 assert(contaminated.components.borderRuns.bottom>.55);assert(contaminated.score<.62);
});
test('narrow frame-edge contact does not trigger broad foreground warning',()=>{
 const {w,h,a,rect}=personRaster();rect(40,150,53,200);
 const r=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
 assert.equal(r.components.borderSpillRisk,false,JSON.stringify(r));assert(r.score>.8);
});
test('fragmented broad bottom contact triggers review when no one run is broad',()=>{
 const {w,h,a,rect}=personRaster();rect(24,147,76,198);rect(8,190,93,199);
 for(let x=8;x<93;x++)if(x%4!==1)a[(h-1)*w+x]=255;
 const r=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
 assert(r.coverage>.18&&r.bbox.w*r.bbox.h>.50,JSON.stringify(r));
 assert(r.components.borderRuns.bottom<.55,JSON.stringify(r));
 assert(r.components.bottomEdgeOccupancy>.40&&r.components.bottomBandOccupancy>.50,JSON.stringify(r));
 assert.equal(r.components.borderSpillRisk,true);assert(r.score<.62);
});
test('wide one-row edge contact without broad band does not trigger review',()=>{
 const {w,h,a}=personRaster();for(let x=8;x<93;x++)if(x%4!==1)a[(h-1)*w+x]=255;
 const r=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
 assert(r.components.bottomEdgeOccupancy>.40);assert(r.components.bottomBandOccupancy<.50);
 assert.equal(r.components.borderSpillRisk,false,JSON.stringify(r));
});
test('unmeasured or invalid landmarks cannot penalize a usable mask-only silhouette',()=>{
  const {w,h,a}=personRaster(),baseline=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]);
  for(const point of [{x:.05,y:.05},{x:.05,y:.05,visibility:Infinity,presence:.9},{x:.05,y:.05,visibility:1.1,presence:.9},{x:.05,y:.05,visibility:.9,presence:NaN},{x:-.2,y:.5,visibility:.9,presence:.9},{x:.5,y:1.2,visibility:.9,presence:.9}]){
    const points=[];for(const i of [11,12,23,24])points[i]=point;
    const result=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,points);assert.equal(result.hasJointEvidence,false);assert.equal(result.score,baseline.score);assert.equal(result.components.connectivity,baseline.components.connectivity);
  }
});
test('partial limb evidence weights measured support without inventing torso evidence',()=>{
 const {w,h,a}=personRaster(),baseline=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,[]),points=[];
 points[15]={x:.20,y:.27,visibility:.95,presence:.95};
 const supported=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,points);
 assert(supported.hasJointEvidence);assert.equal(supported.coreSupport,0);assert(supported.score>.85,JSON.stringify(supported));
 points[15]={x:.02,y:.02,visibility:.95,presence:.95};
 const unsupported=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,points);
 assert(unsupported.score<supported.score-.20,JSON.stringify(unsupported));assert(unsupported.score<baseline.score);
 for(const point of [{x:.20,y:.27,visibility:.34,presence:.95},{x:.20,y:.27,visibility:.95,presence:.34},{x:-.1,y:.27,visibility:.95,presence:.95}]){
  points[15]=point;const neutral=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,points);
  assert.equal(neutral.hasJointEvidence,false);assert.equal(neutral.score,baseline.score);assert.equal(neutral.coreSupport,0);
 }
 points[15]={x:.20,y:.27,visibility:.95,presence:.95};
 for(const i of [11,12,23,24])points[i]={x:.02,y:.02,visibility:.95,presence:.95};
 const rejected=maskCtx.window.PoseMasks.scoreMaskRaster(a,w,h,points);
 assert.equal(rejected.coreSupport,0);assert(rejected.score<.6,JSON.stringify(rejected));
});
fs.writeFileSync('evidence-reliability/core.json',JSON.stringify({level:'L1',passed:tests.length,tests},null,2));

