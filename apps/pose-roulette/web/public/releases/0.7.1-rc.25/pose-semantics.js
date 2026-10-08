/* Geometric descriptors, not physical-posture inference or medical ROM.
 * Camera roll cannot tell whether someone is standing, lying or supported.
 * Missing joints stay unknown. Optional SLM interpretations remain advisory.
 */
(()=>{'use strict';
 const V=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&[p.visibility,p.presence].every(c=>Number.isFinite(c)&&c>=.55&&c<=1);
 const mid=(a,b)=>V(a)&&V(b)?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:null;
 const d=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.y-b.y):NaN;
 const safe=v=>Number.isFinite(v)?v:null;
 const angle=(a,b,c)=>{if(!V(a)||!V(b)||!V(c))return null;const ux=a.x-b.x,uy=a.y-b.y,vx=c.x-b.x,vy=c.y-b.y,n=Math.hypot(ux,uy)*Math.hypot(vx,vy);return n>1e-6?Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/n)))*180/Math.PI:null;};
 const BODY=[11,12,13,14,15,16,23,24,25,26,27,28];
 const names={11:'left shoulder',12:'right shoulder',13:'left elbow',14:'right elbow',15:'left wrist',16:'right wrist',23:'left hip',24:'right hip',25:'left knee',26:'right knee',27:'left ankle',28:'right ankle'};
 function readiness(raw=[]){
  const usable=i=>V(raw[i])&&raw[i].x>=-.05&&raw[i].x<=1.05&&raw[i].y>=-.05&&raw[i].y<=1.05;
  const observed=BODY.filter(usable),missing=BODY.filter(i=>!usable(i));
  const groups={torso:[11,12,23,24],leftArm:[11,13,15],rightArm:[12,14,16],leftLeg:[23,25,27],rightLeg:[24,26,28]};
  const regions=Object.fromEntries(Object.entries(groups).map(([name,ids])=>[name,{observed:ids.filter(usable),missing:ids.filter(i=>!usable(i)),complete:ids.every(usable)}]));
  const angles=Object.entries({leftElbow:[11,13,15],rightElbow:[12,14,16],leftKnee:[23,25,27],rightKnee:[24,26,28]}).filter(([,ids])=>ids.every(usable)).map(([name])=>name);
  const state=!observed.length?'none':regions.torso.complete&&observed.length>=6?'candidate':'partial';
  return {state,count:observed.length,total:BODY.length,observed,missing,missingNames:missing.map(i=>names[i]),regions,measurableAngles:angles,
   summary:!observed.length?'No observed body joints':`${observed.length}/${BODY.length} observed body joints · ${angles.length}/4 limb angles`,
   recovery:!observed.length?'Use a clearer reference with the person visible, then retry preparation.':!regions.torso.complete?'Keep both shoulders and hips visible.':missing.length?'Keep missing limbs visible to extend joint guidance.':'All body joints observed; live tracking still needs qualification.'};
 }
 function describe(raw=[],{aspect=1}={}){
  if(!Number.isFinite(aspect)||aspect<=0)aspect=1;
  const p=raw.map(q=>V(q)&&q.x>=-.05&&q.x<=1.05&&q.y>=-.05&&q.y<=1.05?({...q,x:q.x*aspect}):null);
  const [ls,rs,le,re,lw,rw,lh,rh,lk,rk,la,ra,nose]=[11,12,13,14,15,16,23,24,25,26,27,28,0].map(i=>p[i]);
  const sh=mid(ls,rs),hip=mid(lh,rh),sw=V(ls)&&V(rs)?d(ls,rs):NaN,hw=V(lh)&&V(rh)?d(lh,rh):NaN,torso=d(sh,hip);
  const axis=sh&&hip?{x:(sh.x-hip.x)/torso,y:(sh.y-hip.y)/torso}:null;
  const lateral=axis&&Number.isFinite(axis.x)?{x:-axis.y,y:axis.x}:null;
  const dot=(a,b)=>lateral?((a.x-b.x)*lateral.x+(a.y-b.y)*lateral.y):NaN;
  const span=(a,b,n)=>V(a)&&V(b)&&Number.isFinite(n)&&n>1e-4?d(a,b)/n:null;
  const armSpan=span(lw,rw,sw),stance=span(la,ra,hw);
  const elbowsWide=V(le)&&V(re)&&Number.isFinite(sw)?d(le,re)>sw*1.35:null;
  const wristsVisible=V(lw)&&V(rw),handsByHead=wristsVisible&&V(nose)&&Number.isFinite(torso)?d(lw,nose)<torso*.95&&d(rw,nose)<torso*.95:null;
  let arms='unknown';
  if(elbowsWide&&handsByHead)arms='hands-near-head / elbows-open';
  else if(elbowsWide&&!wristsVisible)arms='elbows-open / hands-occluded';
  else if(armSpan!==null)arms=armSpan<1.25?'compact':'spread';
  let legs='unknown';
  if(stance!==null&&V(lh)&&V(rh)&&lateral){const crossed=dot(la,ra)*dot(lh,rh)<0;legs=crossed?'crossed':stance>2.1?'wide':stance<.8?'narrow':'neutral';}
  const critical=[11,12,23,24].filter(i=>V(p[i])).map(i=>({11:'leftShoulder',12:'rightShoulder',23:'leftHip',24:'rightHip'})[i]);
  if(elbowsWide)critical.push('leftElbow','rightElbow');
  if(wristsVisible&&armSpan>1.2)critical.push('leftWrist','rightWrist');
  if(legs!=='unknown')for(const [i,name] of [[25,'leftKnee'],[26,'rightKnee'],[27,'leftAnkle'],[28,'rightAnkle']]){if(V(p[i]))critical.push(name);}
  const observed={screenOrientation:axis?safe(Math.atan2(axis.x,-axis.y)*180/Math.PI):null,elbows:elbowsWide===null?'unknown':elbowsWide?'open':'not-open',wrists:wristsVisible?'visible':'occluded-or-low-confidence'};
  const unknown=['physical-support','physical-posture'];if(!wristsVisible)unknown.push('wrist-placement');if(legs==='unknown')unknown.push('leg-configuration');if(!V(lk))unknown.push('left-knee-geometry');if(!V(rk))unknown.push('right-knee-geometry');
  const confidence=Object.fromEntries([11,12,13,14,15,16,23,24,25,26,27,28].map(i=>[i,V(p[i])?Math.min(p[i].visibility??0,p[i].presence??0):0]));
  return {anatomy:readiness(raw),observed,inferred:{armConfiguration:arms,legConfiguration:legs},unknown,confidence,definingFeatures:critical,flexibleFeatures:[],family:`unknown|${arms}|${legs}`,posture:'unknown',arms,legs,critical,
   metrics:{imageTorsoAngle:axis?safe(Math.atan2(axis.x,-axis.y)*180/Math.PI):null,armSpan,stance,leftElbow:angle(ls,le,lw),rightElbow:angle(rs,re,rw),leftKnee:angle(lh,lk,la),rightKnee:angle(rh,rk,ra)},
   freedom:{translation:'framing-only',globalScale:'framing-only',rotationDeg:12,adaptiveWidthPct:0,torsoTiltDeg:8,elbowDeg:12,kneeDeg:12,stancePct:12,qualified:false},
   description:`Physical posture unknown; ${arms}; ${legs} legs`,source:'geometry-uncertainty-v2',
   note:'Tolerance defaults are unqualified visual-template budgets, not anatomical ranges of motion.'};
 }
 window.PoseSemantics={describe,readiness};
})();
