/* Pose Roulette: rigid 2D registration, never an anatomical grader.
 * Coordinate contract: normalized source-image -> normalized camera-image.
 * Physical computations use image-height units (x *= actual aspect ratio).
 * Coarse baseline = binary moments/PCA, bounded hypothesis search and IoU.
 * Joint fit = closed-form weighted similarity (no anisotropic scaling/reflection).
 * OpenCV reference/oracle: moments + estimateAffinePartial2D; see docs/REUSE-v48.md.
 */
(function(root){'use strict';
  const finite=Number.isFinite,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const IDENTITY=[1,0,0,1,0,0];
  function apply(m,p){return {...p,x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]};}
  function compose(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
  function inverse(m){const d=m[0]*m[3]-m[1]*m[2];if(!finite(d)||Math.abs(d)<1e-9)return null;return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];}
  function normalized(scale,angle,tx,ty,sourceAspect,liveAspect){const a=scale*Math.cos(angle),b=scale*Math.sin(angle);return [a*sourceAspect/liveAspect,b*sourceAspect,-b/liveAspect,a,tx/liveAspect,ty];}
  const mirror=[-1,0,0,1,1,0];
  function describe(input,{aspect=1,mirrorX=false}={}){
    if(!input||!finite(aspect)||aspect<=0)return null;
    const w=input.width|0,h=input.height|0;
    if(w<2||h<2||w*h>1048576)return null;
    const src=input.alpha instanceof ArrayBuffer?new Float32Array(input.alpha):input.alpha;
    if(!src||src.length!==w*h)return null;
    const bit=new Uint8Array(w*h);let n=0,mx=0,my=0,mxx=0,myy=0,mxy=0,conf=0;
    let x0=w,x1=-1,y0=h,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,ox=mirrorX?w-1-x:x,v=src[y*w+ox];
      if(!finite(v)||v<.60)continue;
      const px=(x+.5)/w*aspect,py=(y+.5)/h;bit[i]=1;n++;conf+=v;
      mx+=px;my+=py;mxx+=px*px;myy+=py*py;mxy+=px*py;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const coverage=n/(w*h);
    if(n<18||coverage<.003||coverage>.88)return {valid:false,reason:n<18||coverage<.003?'no-silhouette':'foreground-fills-frame',coverage};
    const cx=mx/n,cy=my/n,xx=mxx/n-cx*cx,yy=myy/n-cy*cy,xy=mxy/n-cx*cy;
    const trace=xx+yy,disc=Math.sqrt((xx-yy)**2+4*xy*xy),major=(trace+disc)/2,minor=Math.max(1e-7,(trace-disc)/2);
    if(trace<.00005)return {valid:false,reason:'too-small',coverage};
    // Only analyse component ambiguity; never edit the user's stored mask.
    const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),sizes=[];
    for(let i=0;i<bit.length;i++)if(bit[i]&&!seen[i]){
      let head=0,tail=1;queue[0]=i;seen[i]=1;
      while(head<tail){const at=queue[head++],x=at%w;
        for(const next of [x>0?at-1:-1,x<w-1?at+1:-1,at-w,at+w])if(next>=0&&next<bit.length&&bit[next]&&!seen[next]){seen[next]=1;queue[tail++]=next;}
      }sizes.push(tail);
    }
    sizes.sort((a,b)=>b-a);
    const ambiguous=(sizes[1]||0)>n*.24&&(sizes[0]||0)<n*.70;
    return {valid:!ambiguous,reason:ambiguous?'multiple-regions':null,w,h,bit,n,aspect,coverage,confidence:conf/n,
      cx,cy,trace,major,minor,axis:.5*Math.atan2(2*xy,xx-yy),anisotropy:disc/trace,
      box:{x:x0/w,y:y0/h,w:(x1-x0+1)/w,h:(y1-y0+1)/h},mirrorX};
  }
  function overlap(ref,live,m){
    const inv=inverse(m);if(!inv)return 0;
    let hit=0,predicted=0;
    for(let y=0;y<live.h;y++)for(let x=0;x<live.w;x++){
      const nx=(x+.5)/live.w,ny=(y+.5)/live.h;
      const u=inv[0]*nx+inv[2]*ny+inv[4],v=inv[1]*nx+inv[3]*ny+inv[5];
      const ix=Math.floor(u*ref.w),iy=Math.floor(v*ref.h);
      if(ix>=0&&ix<ref.w&&iy>=0&&iy<ref.h&&ref.bit[iy*ref.w+ix]){predicted++;if(live.bit[y*live.w+x])hit++;}
    }
    // Account for source foreground projected outside the camera (not a free crop).
    const determinant=Math.abs(m[0]*m[3]-m[1]*m[2]);
    const expected=ref.n/ref.bit.length*determinant*live.bit.length;
    return hit/Math.max(1,Math.max(predicted,expected)+live.n-hit);
  }
  function maskFit(ref,live,{preferredAngle=0}={}){
    if(!ref?.valid)return {valid:false,reason:ref?.reason||'reference-mask-unavailable'};
    if(!live?.valid)return {valid:false,reason:live?.reason||'no-silhouette'};
    const s0=Math.sqrt(live.trace/ref.trace);
    if(!finite(s0)||s0<.10||s0>8)return {valid:false,reason:'scale-unreliable'};
    const delta=wrap(live.axis-ref.axis),angles=[delta,wrap(delta+Math.PI),preferredAngle];
    const candidates=[];
    for(const a0 of angles)for(const da of [-.20,0,.20])for(const ds of [.88,1,1.12]){
      const angle=wrap(a0+da),scale=s0*ds,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
      const tx=live.cx-c*ref.cx+s*ref.cy,ty=live.cy-s*ref.cx-c*ref.cy;
      const m=normalized(scale,angle,tx,ty,ref.aspect,live.aspect);
      const iou=overlap(ref,live,m);candidates.push({matrix:m,scale,angle,iou,tx,ty});
    }
    candidates.sort((a,b)=>b.iou-a.iou);
    let best=candidates[0];
    // A small local translation refinement, not an unbounded nonrigid optimizer.
    for(const dx of [-.015,0,.015])for(const dy of [-.015,0,.015]){
      const m=[...best.matrix];m[4]+=dx;m[5]+=dy;const iou=overlap(ref,live,m);
      if(iou>candidates[0].iou)candidates.unshift({...best,matrix:m,iou});
    }
    candidates.sort((a,b)=>b.iou-a.iou);best=candidates[0];
    const rival=candidates.find(v=>Math.abs(wrap(v.angle-best.angle))>1.0);
    if(best.iou<.48)return {valid:false,reason:'different-silhouette',similarity:Math.round(best.iou*100)};
    if(rival&&best.iou-rival.iou<.035&&Math.abs(wrap(best.angle-preferredAngle))>.7){
      return {valid:false,reason:'orientation-ambiguous',similarity:Math.round(best.iou*100)};
    }
    // Optional bounded display deformation. Rigid IoU stays canonical evidence.
    // Compare principal-axis aspect after uniform registration, then apply a
    // small area-preserving stretch in the REFERENCE principal-axis frame.
    // This is a display registration aid, not an anatomical score.
    const refRatio=Math.sqrt(ref.major/ref.minor),liveRatio=Math.sqrt(live.major/live.minor);
    const ratio=liveRatio/refRatio;
    const logRatio=finite(ratio)&&ratio>0?Math.log(ratio):0;
    const bounded=clamp(logRatio*.50,-Math.log(1.10),Math.log(1.10));
    const majorScale=Math.exp(bounded/2),minorScale=1/majorScale;
    const ca=Math.cos(ref.axis),sa=Math.sin(ref.axis),sm=majorScale,sn=minorScale;
    const A00=ca*ca*sm+sa*sa*sn,A01=ca*sa*(sm-sn),A10=A01,A11=sa*sa*sm+ca*ca*sn;
    const aspect=ref.aspect,txPhys=ref.cx-(A00*ref.cx+A01*ref.cy),ty=ref.cy-(A10*ref.cx+A11*ref.cy);
    const adapt=[A00,A10*aspect,A01/aspect,A11,txPhys/aspect,ty];
    const adaptedCandidate=compose(best.matrix,adapt),adaptedIou=overlap(ref,live,adaptedCandidate),improvement=adaptedIou-best.iou;
    const pressure=clamp(Math.abs(bounded)/Math.log(1.10),0,1),useAdapt=improvement>=.008&&pressure>.07;
    let matrix=useAdapt?adaptedCandidate:best.matrix;
    let rigidMatrix=best.matrix;
    if(ref.mirrorX){matrix=compose(matrix,mirror);rigidMatrix=compose(rigidMatrix,mirror);}
    return {valid:true,kind:'silhouette',matrix,rigidMatrix,angle:best.angle,scale:best.scale,
      similarity:Math.round(best.iou*100),residualSimilarity:Math.round((useAdapt?adaptedIou:best.iou)*100),canonicalScore:null,coverage:live.coverage,
      adaptation:{enabled:useAdapt,majorScale:useAdapt?majorScale:1,minorScale:useAdapt?minorScale:1,pressure:Math.round(pressure*100),
        improvement:Math.round(Math.max(0,improvement)*100),mode:'bounded-principal-axis-warp'},reason:null};
  }
  const core=[11,12,23,24];
  const pointOK=p=>p&&finite(p.x)&&finite(p.y)&&finite(p.visibility)&&finite(p.presence)&&p.visibility>=.65&&p.visibility<=1&&p.presence>=.65&&p.presence<=1;
  function jointFit(ref,live,{sourceAspect=1,liveAspect=1,mirrorX=false}={}){
    if(!finite(sourceAspect)||!finite(liveAspect)||sourceAspect<=0||liveAspect<=0)return null;
    const pairs=core.filter(i=>pointOK(ref?.[i])).map(i=>{
      const r=ref[i],j=mirrorX?(i%2===1?i+1:i-1):i,l=live[j];if(!pointOK(l))return null;
      return {rx:(mirrorX?1-r.x:r.x)*sourceAspect,ry:r.y,lx:l.x*liveAspect,ly:l.y,w:Math.min(r.visibility,r.presence,l.visibility,l.presence)};
    }).filter(Boolean);
    if(pairs.length<3)return null;
    const sum=pairs.reduce((s,p)=>s+p.w,0),avg=k=>pairs.reduce((s,p)=>s+p[k]*p.w,0)/sum;
    const rx=avg('rx'),ry=avg('ry'),lx=avg('lx'),ly=avg('ly');
    let dot=0,cross=0,den=0;
    for(const p of pairs){const ax=p.rx-rx,ay=p.ry-ry,bx=p.lx-lx,by=p.ly-ly;dot+=(ax*bx+ay*by)*p.w;cross+=(ax*by-ay*bx)*p.w;den+=(ax*ax+ay*ay)*p.w;}
    if(den<1e-5)return null;
    const a=dot/den,b=cross/den,scale=Math.hypot(a,b),angle=Math.atan2(b,a);
    if(scale<.1||scale>8)return null;
    let m=normalized(scale,angle,lx-a*rx+b*ry,ly-b*rx-a*ry,sourceAspect,liveAspect);
    if(mirrorX)m=compose(m,mirror);
    return {valid:true,kind:'body',matrix:m,scale,angle,canonicalScore:null};
  }

  const warpIndices=[0,11,12,13,14,15,16,23,24,25,26,27,28];
  const pairIndex=i=>i%2===1?i+1:i-1;
  function boundedWarpAnchors(refPoints,livePoints,registration,{mirrorX=false,strength=.58,maxShift=.065}={}){
    if(!registration?.valid||!registration.matrix||!Array.isArray(refPoints)||!Array.isArray(livePoints))return {valid:false,reason:'body-lock-unavailable'};
    const src=[],dst=[],raw=[];
    for(const i of warpIndices){
      const r=refPoints[i],j=mirrorX&&i!==0?pairIndex(i):i,l=livePoints[j];
      if(!pointOK(r)||!pointOK(l))continue;
      const canonical=apply(registration.matrix,{x:r.x,y:r.y}),dx=l.x-canonical.x,dy=l.y-canonical.y,mag=Math.hypot(dx,dy);
      raw.push(mag);
      const gain=mag>maxShift?maxShift/Math.max(mag,1e-9):1;
      src.push([r.x,r.y]);dst.push([canonical.x+dx*gain*strength,canonical.y+dy*gain*strength]);
    }
    if(src.length<6)return {valid:false,reason:'insufficient-warp-anchors'};
    const avg=raw.reduce((a,b)=>a+b,0)/raw.length,max=Math.max(...raw),capped=raw.filter(v=>v>maxShift).length/raw.length;
    if(avg>.11||max>.22||capped>.60)return {valid:false,reason:'pose-outside-adaptation-family',avg,max,capped};
    // Guard the body-handle hull so TPS remains local instead of extrapolating
    // through the whole image. Guards follow the rigid solution exactly.
    const xs=src.map(p=>p[0]),ys=src.map(p=>p[1]),pad=.08,x0=clamp(Math.min(...xs)-pad,0,1),x1=clamp(Math.max(...xs)+pad,0,1),y0=clamp(Math.min(...ys)-pad,0,1),y1=clamp(Math.max(...ys)+pad,0,1);
    for(const g of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]){const d=apply(registration.matrix,{x:g[0],y:g[1]});src.push(g);dst.push([d.x,d.y]);}
    return {valid:true,src,dst,rigidMatrix:registration.matrix.slice(),pressure:Math.round(clamp(avg/maxShift,0,1)*100),rawAverage:avg,rawMax:max,mode:'bounded-tps-handles'};
  }
  // Stable transforms: interpolate physical similarity parameters, not arbitrary
  // affine entries (which can shrink through zero when rotating by 180 degrees).
  class Lock {
    constructor(){this.reset();}
    reset(){this.result=null;this.pending=null;this.count=0;this.at=0;this.firstAt=0;this.observedAt=-Infinity;}
    update(result,now){
      if(!Number.isFinite(now)||now<=this.observedAt)return this.result;
      // Negative detector results obey the same observation ordering as hits.
      // A late miss must not destroy a newer lock; a fresh miss must also prevent
      // older positive frames from starting acquisition again.
      if(!result?.valid){this.reset();this.observedAt=now;return null;}
      if(now-this.observedAt>650)this.reset();
      const candidate=this.pending;
      const stable=candidate&&Math.hypot(candidate.matrix[4]-result.matrix[4],candidate.matrix[5]-result.matrix[5])<.18&&Math.abs(wrap(candidate.angle-result.angle))<.40;
      this.count=stable?this.count+1:1;if(!stable)this.firstAt=now;this.observedAt=now;this.pending=result;
      if(this.count<3||now-this.firstAt<180)return null;
      // Use a bounded exponential average of matrix for small-angle updates only.
      const old=this.result,alpha=clamp((now-this.at)/450,.12,.65);this.at=now;
      this.result=old&&Math.abs(wrap(old.angle-result.angle))<.4?{...result,matrix:result.matrix.map((v,i)=>old.matrix[i]+alpha*(v-old.matrix[i]))}:result;
      return this.result;
    }
  }
  const api={IDENTITY,apply,compose,inverse,normalized,mirror,describe,maskFit,jointFit,boundedWarpAnchors,Lock};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PoseRegistration=api;
})(typeof self!=='undefined'?self:globalThis);
