const assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../public/registration.js');let tests=[];
function check(name,fn){fn();tests.push(name);console.log('PASS',name);}
const capsule=(x,y,ax,ay,bx,by,r)=>{const t=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2)));return (x-ax-t*(bx-ax))**2+(y-ay-t*(by-ay))**2<r*r;};
function body(x,y){return ((x-.48)/.075)**2+((y-.17)/.08)**2<1 || capsule(x,y,.49,.29,.49,.57,.09)||capsule(x,y,.42,.30,.29,.21,.045)||capsule(x,y,.29,.21,.42,.12,.038)||capsule(x,y,.56,.31,.70,.23,.045)||capsule(x,y,.70,.23,.57,.15,.038)||capsule(x,y,.44,.58,.23,.88,.065)||capsule(x,y,.54,.58,.69,.82,.06);}
function raster({aspect=1,m=R.IDENTITY,w=96,h=96,shape=body}={}){let alpha=new Float32Array(w*h),inv=R.inverse(m);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=R.apply(inv,{x:(x+.5)/w,y:(y+.5)/h});alpha[y*w+x]=shape(p.x,p.y)?1:0;}return {width:w,height:h,alpha};}
function validPose(){const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:0,presence:0}));for(const [i,x,y] of [[11,.35,.3],[12,.62,.3],[23,.39,.59],[24,.58,.59],[15,.20,.19],[16,.75,.21],[27,.20,.91],[28,.75,.9]])p[i]={x,y,visibility:1,presence:1};return p;}
check('empty mask has no shape lock',()=>assert.equal(R.describe(raster({shape:()=>false})).valid,false));
check('all-foreground mask rejected',()=>assert.equal(R.describe(raster({shape:()=>true})).reason,'foreground-fills-frame'));
check('invalid dimensions and NaN do not become foreground',()=>{assert.equal(R.describe({width:-1,height:5,alpha:[]}),null);assert.equal(R.describe({width:4,height:5,alpha:new Float32Array(20).fill(NaN)}).valid,false);});
check('two comparable disconnected people are ambiguous',()=>{const shape=(x,y)=>body(x*2,y)||body(x*2-1,y);assert.equal(R.describe(raster({shape})).reason,'multiple-regions');});
check('describe does not mutate accepted reference',()=>{const a=raster(),copy=new Float32Array(a.alpha);R.describe(a);assert.deepEqual(a.alpha,copy);});
const ref=R.describe(raster());
for(const [name,scale,angle,tx,ty,liveAspect] of [['translation',1,0,.12,-.04,1],['rotation',.80,.5,.24,.03,1],['landscape',.80,-.4,.3,.25,1.7]]){
 check('recover coarse '+name,()=>{const m=R.normalized(scale,angle,tx,ty,1,liveAspect),live=R.describe(raster({m}),{aspect:liveAspect}),res=R.maskFit(ref,live,{preferredAngle:angle});assert(res.valid,JSON.stringify(res));assert(res.similarity>78,JSON.stringify(res));const a=R.apply(m,{x:.49,y:.5}),b=R.apply(res.matrix,{x:.49,y:.5});assert(Math.hypot(a.x-b.x,a.y-b.y)<.05,JSON.stringify({a,b,res}));});
}
check('similarity transform does not normalize away changed legs',()=>{const wide=(x,y)=>body(x,y)||capsule(x,y,.53,.58,.90,.8,.06);const res=R.maskFit(ref,R.describe(raster({shape:wide})));assert(res.valid);assert(res.similarity<95,JSON.stringify(res));assert.equal(res.canonicalScore,null);});
check('unrelated circle is not a pose match',()=>{const res=R.maskFit(ref,R.describe(raster({shape:(x,y)=>(x-.5)**2+(y-.5)**2<.16})));assert.equal(res.valid,false,JSON.stringify(res));});
check('manual mirror is represented in matrix, never silently invented',()=>{const reflected=R.describe(raster(),{mirrorX:true}),target=R.describe(raster({m:R.mirror})),res=R.maskFit(reflected,target);assert(res.valid,JSON.stringify(res));assert(res.matrix[0]*res.matrix[3]-res.matrix[1]*res.matrix[2]<0);});
check('core joint registration is exact across aspect ratios',()=>{const p=validPose(),m=R.normalized(.65,.42,.25,.13,.75,1.4),live=p.map(q=>R.apply(m,q));const fit=R.jointFit(p,live,{sourceAspect:.75,liveAspect:1.4});assert(fit);for(let i=0;i<6;i++)assert(Math.abs(fit.matrix[i]-m[i])<1e-9);});
check('missing core joints do not fabricate fit',()=>assert.equal(R.jointFit([],validPose()),null));
check('wider limbs remain an error after torso alignment',()=>{const p=validPose(),live=p.map(q=>({...q}));live[27].x-=.12;live[28].x+=.12;const fit=R.jointFit(p,live);assert(fit);const a=R.apply(fit.matrix,p[27]);assert(Math.abs(a.x-live[27].x)>.1);});
check('round trip coordinate transform',()=>{const m=R.normalized(1.1,-.75,.2,-.3,.55,1.5),p={x:.1,y:.6},r=R.apply(R.inverse(m),R.apply(m,p));assert(Math.hypot(r.x-p.x,r.y-p.y)<1e-10);});
check('shape lock needs three independent consistent observations',()=>{const l=new R.Lock(),r=R.maskFit(ref,ref);assert(!l.update(r,100));assert(!l.update(r,200));assert(l.update(r,300));assert(!l.update({valid:false},400));assert(!l.update(r,500));});
check('bounded mask deformation improves a near silhouette without changing canonical evidence',()=>{
  const wider=(x,y)=>body((x-.5)/1.08+.5,y);
  const live=R.describe(raster({shape:wider})),res=R.maskFit(ref,live);
  assert(res.valid,JSON.stringify(res));
  assert.equal(res.canonicalScore,null);
  assert(res.adaptation&&typeof res.adaptation.enabled==='boolean');
  assert(res.adaptation.majorScale>=.90&&res.adaptation.majorScale<=1.10,JSON.stringify(res));
  assert(res.adaptation.minorScale>=.90&&res.adaptation.minorScale<=1.10,JSON.stringify(res));
  assert(res.residualSimilarity>=res.similarity,JSON.stringify(res));
});
check('bounded mask deformation never chases a large family change',()=>{
  const bizarre=(x,y)=>body((x-.5)/1.45+.5,y);
  const live=R.describe(raster({shape:bizarre})),res=R.maskFit(ref,live);
  if(res.valid){
    assert(res.adaptation.majorScale>=.90&&res.adaptation.majorScale<=1.10,JSON.stringify(res));
    assert(res.adaptation.minorScale>=.90&&res.adaptation.minorScale<=1.10,JSON.stringify(res));
    assert(res.similarity<92,JSON.stringify(res));
  }
});

fs.writeFileSync('evidence-v48/registration-tests.json',JSON.stringify({kind:'real numerical algorithm on synthetic masks; no model inference',passed:tests.length,tests},null,2));
check('bounded TPS anchors move part-way toward a near live pose',()=>{
  const refPose=validPose(),live=refPose.map(q=>({...q}));
  live[15].x-=.04;live[16].x+=.04;live[27].x-=.05;live[28].x+=.05;
  const rigid=R.jointFit(refPose,live);assert(rigid);
  const w=R.boundedWarpAnchors(refPose,live,rigid);assert(w.valid,JSON.stringify(w));
  assert(w.src.length>=10);assert(w.pressure>0&&w.pressure<=100);
  const idx=w.src.findIndex(p=>Math.abs(p[0]-refPose[15].x)<1e-9&&Math.abs(p[1]-refPose[15].y)<1e-9);assert(idx>=0);
  const c=R.apply(rigid.matrix,refPose[15]);assert(w.dst[idx][0]<c.x);
  assert(w.dst[idx][0]>live[15].x); // bounded: does not chase the wrist all the way
});
check('bounded TPS anchors reject a materially different family',()=>{
  const refPose=validPose(),live=refPose.map(q=>({...q}));
  for(const i of [11,13,15,23,25,27]){live[i].x-=.25;live[i].y+=.18;}
  for(const i of [12,14,16,24,26,28]){live[i].x+=.25;live[i].y-=.18;}
  const rigid=R.jointFit(refPose,live);assert(rigid);
  const w=R.boundedWarpAnchors(refPose,live,rigid);assert.equal(w.valid,false,JSON.stringify(w));
});
check('nonfinite or out-of-range torso confidence cannot produce a BODY transform',()=>{
  for(const confidence of [Infinity,NaN,1.1,-1]){
    const p=validPose();p[11].visibility=confidence;p[12].presence=confidence;
    assert.equal(R.jointFit(p,validPose()),null);
  }
});
check('mirrored body registration uses visible paired joints rather than same-index visibility',()=>{
  const reference=validPose(),live=reference.map(p=>({...p,x:1-p.x}));
  // Anatomical left/right indices swap under the explicit mirror hypothesis.
  for(const i of [11,23]){[live[i],live[i+1]]=[live[i+1],live[i]];}
  reference[11].visibility=0;live[12].visibility=0;
  const fitted=R.jointFit(reference,live,{mirrorX:true});assert(fitted);
  assert(fitted.matrix.every(Number.isFinite));
});
// Record every executed regression, including the TPS and malformed-evidence cases.
check('late negative observations cannot erase a newer acquired shape lock',()=>{
  const lock=new R.Lock(),fit=R.maskFit(ref,ref);lock.update(fit,100);lock.update(fit,200);const acquired=lock.update(fit,300);assert(acquired);
  assert.equal(lock.update({valid:false},150),acquired);assert.equal(lock.update({valid:false},NaN),acquired);assert.equal(lock.update({valid:false},300),acquired);
  assert.equal(lock.update({valid:false},400),null);assert.equal(lock.update(fit,350),null);assert.equal(lock.count,0);
  assert.equal(lock.update(fit,500),null);assert.equal(lock.update(fit,600),null);assert(lock.update(fit,700));
});
fs.writeFileSync('evidence-v48/registration-tests.json',JSON.stringify({level:'L1',kind:'real numerical algorithm on synthetic masks; no model inference',passed:tests.length,tests},null,2));
