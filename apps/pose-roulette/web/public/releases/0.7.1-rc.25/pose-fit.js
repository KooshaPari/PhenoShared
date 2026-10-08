/* Pose-fit estimator, not calibrated accuracy or a health/fitness assessment.
 * v4.3: staged person-presence gating, spread-sensitive geometry, silhouette
 * width/height checks, and explicit full-body requirements for wide poses.
 * A scene/no-person frame receives NO numeric score rather than a plausible
 * number based on hallucinated landmarks.
 */
(function(root){'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const BODY=[11,12,13,14,15,16,23,24,25,26,27,28];
  const CORE=[11,12,23,24];
  const EXTREMITIES=[15,16,27,28];
  const BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
  const ANGLES=[[11,13,15],[12,14,16],[13,11,23],[14,12,24],[11,23,25],[12,24,26],[23,25,27],[24,26,28]];
  const SWAP={1:4,4:1,2:5,5:2,3:6,6:3,7:8,8:7,9:10,10:9};
  for(let i=11;i<=31;i+=2){SWAP[i]=i+1;SWAP[i+1]=i;}
  const confidence=p=>[p?.visibility,p?.presence].every(v=>Number.isFinite(v)&&v>=0&&v<=1)?Math.min(p.visibility,p.presence):0;
  const visible=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&confidence(p)>=.55&&p.x>=-.05&&p.x<=1.05&&p.y>=-.05&&p.y<=1.05;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const mean=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const ratioError=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>0?Math.abs(Math.log(a/b)):null;
  function framing(points,checked=true){
    if(checked&&CORE.some(i=>!visible(points[i])))return null;
    if(!points[11]||!points[12]||!points[23]||!points[24])return null;
    const shoulders=mean(points[11],points[12]),hips=mean(points[23],points[24]);
    return {center:mean(shoulders,hips),scale:Math.max(.025,dist(shoulders,hips)),shoulders,hips};
  }
  function bounds(points,ids=BODY){
    const ps=ids.filter(i=>visible(points[i])).map(i=>points[i]);
    if(!ps.length)return null;
    const x0=Math.min(...ps.map(p=>p.x)),x1=Math.max(...ps.map(p=>p.x)),y0=Math.min(...ps.map(p=>p.y)),y1=Math.max(...ps.map(p=>p.y));
    return {x:x0,y:y0,w:x1-x0,h:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2};
  }
  function angle(a,b,c){
    const ab={x:a.x-b.x,y:a.y-b.y},cb={x:c.x-b.x,y:c.y-b.y};
    return Math.acos(clamp((ab.x*cb.x+ab.y*cb.y)/(Math.hypot(ab.x,ab.y)*Math.hypot(cb.x,cb.y)||1),-1,1));
  }
  function transform(reference,{sourceWidth,sourceHeight,frameWidth,frameHeight,x=0,y=0,scale=1,angle=0,mirror=false,previewMirror=false}){
    const fit=Math.min(frameWidth/sourceWidth,frameHeight/sourceHeight)*scale;
    const r=angle*Math.PI/180,cos=Math.cos(r),sin=Math.sin(r),out=[];
    reference.forEach((p,i)=>{
      const px=(p.x-.5)*sourceWidth*fit*(mirror?-1:1),py=(p.y-.5)*sourceHeight*fit;
      const index=(mirror!==previewMirror)?(SWAP[i]??i):i;
      out[index]={...p,x:(frameWidth*(.5+x)+px*cos-py*sin)/frameWidth,
        y:(frameHeight*(.5+y)+px*sin+py*cos)/frameHeight};
    });return out;
  }
  function poseMetrics(points,aspect=1){
    if(!Number.isFinite(aspect)||aspect<=0)return null;
    if(!framing(points||[]))return null;
    const ids=BODY.filter(i=>visible(points[i]));
    const p=(points||[]).map(q=>q&&({...q,x:q.x*aspect})),f=framing(p,false);
    const value=(a,b)=>visible(points[a])&&visible(points[b])?dist(p[a],p[b])/f.scale:null;
    // Visibility is assessed in normalized image coordinates, before metric
    // aspect scaling. A wide preview must not discard its right-side joints.
    const ps=ids.map(i=>p[i]);
    const body=ps.length?{w:Math.max(...ps.map(q=>q.x))-Math.min(...ps.map(q=>q.x)),h:Math.max(...ps.map(q=>q.y))-Math.min(...ps.map(q=>q.y))}:null;
    return {
      armSpan:value(15,16),elbowSpan:value(13,14),stance:value(27,28),kneeSpan:value(25,26),
      shoulderWidth:value(11,12),hipWidth:value(23,24),
      leftHandOut:visible(points[15])?Math.abs(p[15].x-f.center.x)/f.scale:null,
      rightHandOut:visible(points[16])?Math.abs(p[16].x-f.center.x)/f.scale:null,
      leftFootOut:visible(points[27])?Math.abs(p[27].x-f.center.x)/f.scale:null,
      rightFootOut:visible(points[28])?Math.abs(p[28].x-f.center.x)/f.scale:null,
      bodyAspect:body&&body.h>.02?body.w/body.h:null,bodyBounds:body,torsoScale:f.scale
    };
  }
  function average(values){const v=values.filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;}
  function presenceGate(target,live,quality){
    const refCount=BODY.filter(i=>visible(target[i])).length;
    const liveCount=BODY.filter(i=>visible(live[i])).length;
    if(refCount<6)return {valid:false,reasonCode:'reference',reason:'Reference body landmarks are too uncertain. Use a clearer full-body reference.',score:null};
    if(!live.length||liveCount<4)return {valid:false,reasonCode:'no-person',reason:'No reliable person in view. Point the camera at the person, not the environment.',score:null};
    if(CORE.some(i=>!visible(live[i])))return {valid:false,reasonCode:'core-missing',reason:'Find the person first — keep both shoulders and hips visible.',score:null};
    const coreConfidence=average(CORE.map(i=>confidence(live[i])))??0;
    const bodyConfidence=average(BODY.map(i=>confidence(live[i])))??0;
    if(coreConfidence<.64||bodyConfidence<.52)return {valid:false,reasonCode:'person-uncertain',reason:'Person detection is uncertain. Reframe until your torso is clearly visible.',score:null};
    if(quality){
      if(Number.isFinite(quality.coreConfidence)&&quality.coreConfidence<.62)return {valid:false,reasonCode:'person-uncertain',reason:'The body detector is not confident this is a person. Reframe the camera.',score:null};
      if(quality.maskAvailable){
        if((quality.maskCoverage??0)<.004)return {valid:false,reasonCode:'no-person-mask',reason:'No person silhouette is visible. Point the camera back at the person.',score:null};
        if(Number.isFinite(quality.maskSupport)&&quality.maskSupport<.30)return {valid:false,reasonCode:'mask-mismatch',reason:'The detected joints do not line up with a person silhouette. Reframe the camera.',score:null};
      }
      const b=quality.bodyBounds;
      if(b&&b.w<.07&&b.h<.13)return {valid:false,reasonCode:'too-small',reason:'Person found, but too small to grade. Step closer or zoom in.',score:null};
    }
    return {valid:true,refCount,liveCount,coreConfidence,bodyConfidence};
  }
  function compare(target,live,{aspect=1,previewMirror=false,quality=null,referenceSilhouette=null}={}){
    const t=target||[],l=(live||[]).map(p=>p&&({...p,x:previewMirror?1-p.x:p.x}));
    const gate=presenceGate(t,l,quality);if(!gate.valid)return gate;
    const ids=BODY.filter(i=>visible(t[i])&&visible(l[i]));
    const refCount=gate.refCount,missing=refCount-ids.length;
    if(ids.length<6||ids.length/refCount<.58)return {valid:false,reasonCode:'body-incomplete',reason:'Keep more of the body in frame; the pose cannot be graded from this partial view.',score:null};
    const T=t.map(p=>p&&({...p,x:p.x*aspect})),L=l.map(p=>p&&({...p,x:p.x*aspect}));
    const tf=framing(t),lf=framing(l),tc=framing(T,false),lc=framing(L,false);
    if(!tf||!lf||!tc||!lc)return {valid:false,reasonCode:'core-missing',reason:'Keep both shoulders and hips visible for reliable guidance.',score:null};
    const targetMetrics=poseMetrics(t,aspect),liveMetrics=poseMetrics(l,aspect);
    // A very wide reference explicitly requires the endpoints that define width.
    if(targetMetrics?.armSpan>1.8&&(!visible(l[15])||!visible(l[16])))return {valid:false,reasonCode:'hands-missing',reason:'This pose depends on arm spread. Keep both hands/wrists visible.',score:null};
    if(targetMetrics?.stance>1.15&&(!visible(l[27])||!visible(l[28])))return {valid:false,reasonCode:'feet-missing',reason:'This pose depends on stance width. Keep both feet/ankles visible.',score:null};

    const valid=i=>ids.includes(i);
    let directions=0,dw=0,jointError=0,jw=0;
    const perJoint={};
    for(const [a,b] of BONES){
      if(!valid(a)||!valid(b))continue;
      const ta=Math.atan2(T[b].y-T[a].y,T[b].x-T[a].x),la=Math.atan2(L[b].y-L[a].y,L[b].x-L[a].x);
      const delta=Math.abs(Math.atan2(Math.sin(ta-la),Math.cos(ta-la)))/Math.PI;
      const weight=Math.min(confidence(t[a]),confidence(t[b]),confidence(l[a]),confidence(l[b]));
      directions+=delta*weight;dw+=weight;
    }
    for(const [a,b,c] of ANGLES){if(!valid(a)||!valid(b)||!valid(c))continue;
      jointError+=Math.abs(angle(T[a],T[b],T[c])-angle(L[a],L[b],L[c]))/Math.PI;jw++;
    }
    if(dw<4)return {valid:false,reasonCode:'body-incomplete',reason:'Not enough reliable limbs are visible to grade this pose.',score:null};
    let residual=0;
    for(const i of ids){
      const tx=(T[i].x-tc.center.x)/tc.scale,ty=(T[i].y-tc.center.y)/tc.scale;
      const lx=(L[i].x-lc.center.x)/lc.scale,ly=(L[i].y-lc.center.y)/lc.scale;
      const dx=tx-lx,dy=ty-ly,error=Math.hypot(dx,dy);
      perJoint[i]={dx,dy,error,score:Math.round(100*Math.exp(-1.85*error)),point:l[i]};residual+=Math.min(error,2)/ids.length;
    }
    const spreadPairs=[['armSpan',targetMetrics?.armSpan,liveMetrics?.armSpan],['stance',targetMetrics?.stance,liveMetrics?.stance],
      ['leftHandOut',targetMetrics?.leftHandOut,liveMetrics?.leftHandOut],['rightHandOut',targetMetrics?.rightHandOut,liveMetrics?.rightHandOut],
      ['leftFootOut',targetMetrics?.leftFootOut,liveMetrics?.leftFootOut],['rightFootOut',targetMetrics?.rightFootOut,liveMetrics?.rightFootOut]];
    const spreadErrors=spreadPairs.map(([,a,b])=>ratioError(a,b)).filter(Number.isFinite);
    let spreadError=spreadErrors.length?spreadErrors.reduce((a,b)=>a+Math.min(b,1.6),0)/spreadErrors.length:0;
    // A live person mask adds an independent silhouette-width check. This catches
    // cases where landmark smoothing underestimates a deliberately wide pose.
    let silhouetteError=null;
    const liveSilhouette=quality?.silhouette;
    if(referenceSilhouette&&liveSilhouette){
      const e=[ratioError(referenceSilhouette.widthTorso,liveSilhouette.widthTorso),ratioError(referenceSilhouette.heightTorso,liveSilhouette.heightTorso),ratioError(referenceSilhouette.aspect,liveSilhouette.aspect)].filter(Number.isFinite);
      if(e.length){silhouetteError=e.reduce((a,b)=>a+Math.min(b,1.6),0)/e.length;spreadError=.72*spreadError+.28*silhouetteError;}
    }
    const directionError=directions/dw,angleError=jw?jointError/jw:directionError;
    const shapePenalty=.34*directionError+.20*angleError+.18*residual+.28*spreadError;
    const shape=100*Math.exp(-3.25*shapePenalty);
    const shiftX=tf.center.x-lf.center.x,shiftY=tf.center.y-lf.center.y;
    const sizeRatio=tc.scale/lc.scale;
    const frameError=Math.hypot(shiftX*aspect,shiftY)/.35;
    const framingScore=100*Math.exp(-1.1*frameError-.7*Math.abs(Math.log(sizeRatio)));
    const coverage=ids.length/refCount;
    const score=Math.round(clamp((.78*shape+.22*framingScore)/100)*100);

    // Bounded adaptive guide. This NEVER changes the canonical score above.
    // It only lets the displayed silhouette move part-way toward a near-match
    // after torso/pose-family agreement is already strong enough.
    const familyScore=100*Math.exp(-3.0*(.62*directionError+.38*angleError));
    const ratios=[
      [targetMetrics?.armSpan,liveMetrics?.armSpan,.56],
      [targetMetrics?.stance,liveMetrics?.stance,.44]
    ].filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a>.001&&b>.001);
    let adaptation={enabled:false,xScale:1,yScale:1,pressure:0,family:Math.round(familyScore),residual:Math.round(100*Math.exp(-2*spreadError)),canonicalSpread:Math.round(100*Math.exp(-2*spreadError)),reason:'outside-envelope'};
    if(ratios.length&&familyScore>=62&&framingScore>=35&&coverage>=.62){
      const rawLog=ratios.reduce((sum,[a,b,w])=>sum+Math.log(b/a)*w,0)/ratios.reduce((sum,[,,w])=>sum+w,0);
      const withinEnvelope=Math.abs(rawLog)<=.34; // reject large family drift instead of chasing it
      if(withinEnvelope){
        const bounded=clamp(rawLog*.58,-.095,.095); // about +/-10% display warp maximum
        const xScale=Math.exp(bounded);
        const residuals=ratios.map(([a,b])=>Math.abs(Math.log((a*xScale)/b)));
        const adaptiveError=residuals.reduce((a,b)=>a+b,0)/residuals.length;
        adaptation={enabled:Math.abs(bounded)>.008,xScale,yScale:1,pressure:Math.round(clamp(Math.abs(bounded)/.095)*100),family:Math.round(familyScore),residual:Math.round(100*Math.exp(-2*adaptiveError)),canonicalSpread:Math.round(100*Math.exp(-2*spreadError)),reason:'same-family'};
      }
    }
    const hints=[];
    if(Math.abs(shiftX)>.045)hints.push({priority:5+Math.abs(shiftX),key:shiftX>0?'right':'left',text:shiftX>0?'Move toward → in the preview':'Move toward ← in the preview'});
    if(Math.abs(Math.log(sizeRatio))>.17)hints.push({priority:4.7+Math.abs(Math.log(sizeRatio)),key:sizeRatio>1?'closer':'back',text:sizeRatio>1?'Step closer to fill the guide':'Step back to fit the guide'});
    if(Math.abs(shiftY)>.07)hints.push({priority:4.4+Math.abs(shiftY),key:'framing-y',text:shiftY>0?'Frame your body lower in the preview ↓':'Frame your body higher in the preview ↑'});
    function spreadHint(key,label,targetValue,liveValue,threshold=.13){
      if(!Number.isFinite(targetValue)||!Number.isFinite(liveValue))return;
      const d=Math.log((targetValue+.001)/(liveValue+.001));
      if(Math.abs(d)<threshold)return;
      hints.push({priority:6+Math.abs(d)*2,key:`spread-${key}-${Math.sign(d)}`,text:d>0?`Widen your ${label} ↔`:`Bring your ${label} in slightly ↔`});
    }
    spreadHint('arms','arms',targetMetrics?.armSpan,liveMetrics?.armSpan,.10);
    spreadHint('stance','stance',targetMetrics?.stance,liveMetrics?.stance,.12);
    for(const [i,kind] of [[15,'hand'],[16,'hand'],[25,'knee'],[26,'knee'],[27,'foot'],[28,'foot']]){
      const e=perJoint[i];if(!e||e.error<.24)continue;
      const side=l[i].x<lf.center.x?'left':'right';let text;
      if(Math.abs(e.dy)>Math.abs(e.dx)*.85)text=`${e.dy<0?'Raise':'Lower'} the ${kind} on the ${side} of the preview ${e.dy<0?'↑':'↓'}`;
      else text=`Move the ${kind} on the ${side} toward ${e.dx<0?'←':'→'}`;
      hints.push({priority:2+e.error,key:`joint-${i}-${Math.abs(e.dy)>Math.abs(e.dx)*.85?'y':'x'}-${Math.sign(Math.abs(e.dy)>Math.abs(e.dx)*.85?e.dy:e.dx)}`,text});
    }
    if(visible(t[7])&&visible(t[8])&&visible(l[7])&&visible(l[8])){
      const a=Math.atan2(T[8].y-T[7].y,T[8].x-T[7].x),b=Math.atan2(L[8].y-L[7].y,L[8].x-L[7].x);
      const delta=Math.atan2(Math.sin(a-b),Math.cos(a-b));
      if(Math.abs(delta)>.16&&Math.abs(delta)<1)hints.push({priority:2.5,key:'head-'+Math.sign(delta),text:`Tilt your head a little ${delta>0?'clockwise ↻':'counterclockwise ↺'} in the preview`});
    }
    hints.sort((a,b)=>b.priority-a.priority);
    if(!hints.length)hints.push({priority:0,key:'hold',text:score>=88?'Hold that pose. Ready when you are.':'Fine-tune your arms and stance against the guide.'});
    if(missing>0)hints.push({priority:0,key:'missing',text:`${missing} reference joint${missing===1?' is':'s are'} hidden; the score covers visible joints only.`});
    return {valid:true,stage:'pose',score,grade:score>=90?'A':score>=75?'B':score>=55?'C':'D',shape:Math.round(shape),framing:Math.round(framingScore),spread:Math.round(100*Math.exp(-2.0*spreadError)),silhouette:silhouetteError===null?null:Math.round(100*Math.exp(-2.0*silhouetteError)),coverage,visible:ids.length,total:refCount,hints,perJoint,displayPoints:l,targetMetrics,liveMetrics,adaptation,presence:{core:gate.coreConfidence,body:gate.bodyConfidence,maskCoverage:quality?.maskCoverage??null,maskSupport:quality?.maskSupport??null}};
  }

  function silhouetteAlign(reference,live,{sourceWidth=1,sourceHeight=1,frameWidth=1,frameHeight=1}={}){
    if(!reference?.bbox||!live?.bbox||!live.present)return {valid:false,reason:'No independent person silhouette.'};
    const fit=Math.min(frameWidth/sourceWidth,frameHeight/sourceHeight);
    const imageW=sourceWidth*fit/frameWidth,imageH=sourceHeight*fit/frameHeight;
    const rb=reference.bbox,lb=live.bbox;
    const refW=Math.max(.001,rb.w*imageW),refH=Math.max(.001,rb.h*imageH);
    const liveW=Math.max(.001,lb.w),liveH=Math.max(.001,lb.h);
    const uniform=Math.sqrt((liveW/refW)*(liveH/refH));
    const xScale=clamp((liveW/refW)/Math.max(.001,liveH/refH),.90,1.10);
    const refC=reference.centroid||{x:rb.x+rb.w/2,y:rb.y+rb.h/2};
    const liveC=live.centroid||{x:lb.x+lb.w/2,y:lb.y+lb.h/2};
    const baseCx=.5+(refC.x-.5)*imageW,baseCy=.5+(refC.y-.5)*imageH;
    const dx=clamp(liveC.x-baseCx,-.30,.30),dy=clamp(liveC.y-baseCy,-.30,.30);
    let delta=0;if(Number.isFinite(reference.principalAngle)&&Number.isFinite(live.angle)){delta=live.angle-reference.principalAngle;while(delta>Math.PI/2)delta-=Math.PI;while(delta<-Math.PI/2)delta+=Math.PI;}
    delta=clamp(delta,-Math.PI/7,Math.PI/7);
    const aspectErr=Math.abs(Math.log((lb.w/lb.h)/Math.max(.001,rb.w/rb.h)));
    const coverageErr=Math.abs(Math.log((live.coverage+.001)/(reference.coverage+.001)));
    const confidence=clamp(1-.38*aspectErr-.18*coverageErr);
    return {valid:confidence>=.28,confidence,adaptation:{enabled:true,dx,dy,scale:clamp(uniform,.65,1.45),angle:delta*180/Math.PI,xScale,pressure:Math.round(clamp(Math.abs(Math.log(xScale))/.095)*100),mode:'silhouette-lock'},residual:Math.round(confidence*100)};
  }

  class Stabilizer{
    constructor(){this.reset();}
    reset(){this.smoothed=null;this.adaptX=1;this.lastTime=0;this.hint=null;this.candidate=null;this.count=0;this.lastGood=0;this.validCount=0;this.invalidCount=0;}
    update(result,now){
      if(!result.valid){this.reset();return result;}
      this.invalidCount=0;this.validCount++;
      const dt=this.lastTime?Math.min(1000,now-this.lastTime):1000,alpha=1-Math.exp(-dt/300);
      this.smoothed=this.smoothed===null?result.score:this.smoothed+alpha*(result.score-this.smoothed);
      const targetAdapt=result.adaptation?.enabled?result.adaptation.xScale:1;this.adaptX+=Math.min(.35,alpha)*(targetAdapt-this.adaptX);
      this.lastTime=now;this.lastGood=now;
      const h=result.hints[0];
      if(this.candidate?.key===h.key)this.count++;else{this.candidate=h;this.count=1;}
      if(!this.hint||this.count>=2)this.hint=h;
      const score=Math.round(this.smoothed);
      return {...result,score,grade:score>=90?'A':score>=75?'B':score>=55?'C':'D',primaryHint:this.hint,stable:this.validCount>=2,adaptation:result.adaptation?{...result.adaptation,xScale:this.adaptX}:null};
    }
  }
  root.PoseFit={compare,transform,visible,framing,bounds,poseMetrics,presenceGate,silhouetteAlign,Stabilizer,BONES,BODY,CORE,EXTREMITIES,SWAP};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.PoseFit;
})(typeof window!=='undefined'?window:globalThis);
