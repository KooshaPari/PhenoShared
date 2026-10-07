/* Pose-only masks, refinement and local ONNX client. No inference server. */
(()=>{'use strict';
  const WORKER_URL=typeof document!=='undefined'&&document.currentScript?.src?new URL('./mask-worker.js',document.currentScript.src).href:'./mask-worker.js';
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const BODY=[11,12,13,14,15,16,23,24,25,26,27,28],CORE=[11,12,23,24];
  let worker=null,job=0,pending=null;
  const visible=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&Number.isFinite(p.visibility)&&Number.isFinite(p.presence)&&p.visibility>=.35&&p.visibility<=1&&p.presence>=.35&&p.presence<=1;
  function precondition(source,roi,w,h,variant='normal'){
    const input=canvas(w,h),ctx=input.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(variant==='enhanced')ctx.filter='contrast(1.14) brightness(1.035) saturate(.92)';
    ctx.drawImage(source,roi.x,roi.y,roi.w,roi.h,0,0,w,h);ctx.filter='none';
    if(variant!=='enhanced')return input;
    // Mild unsharp mask after superscaling. Deliberately bounded so JPEG/noise edges
    // are not amplified into a fake person boundary.
    const blur=canvas(w,h),bc=blur.getContext('2d');bc.filter='blur(0.7px)';bc.drawImage(input,0,0);bc.filter='none';
    const a=ctx.getImageData(0,0,w,h),b=bc.getImageData(0,0,w,h);const strength=.34;
    for(let i=0;i<a.data.length;i+=4)for(let c=0;c<3;c++)a.data[i+c]=Math.max(0,Math.min(255,a.data[i+c]+strength*(a.data[i+c]-b.data[i+c])));
    ctx.putImageData(a,0,0);blur.width=1;blur.height=1;return input;
  }
  function scoreMaskRaster(alpha,w,h,points=[],threshold=90){
    if(!alpha||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||alpha.length!==w*h)throw new Error('Invalid mask raster.');
    // A bounded, aspect-preserving occupancy grid makes connectivity scoring
    // predictable even for multi-megapixel source images.
    const step=Math.max(2,Math.ceil(Math.max(w,h)/256)),gw=Math.ceil(w/step),gh=Math.ceil(h/step),grid=new Uint8Array(gw*gh);
    let fg=0,x0=gw,y0=gh,x1=-1,y1=-1;
    for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++){
      const x=Math.min(w-1,gx*step+Math.floor(step/2)),y=Math.min(h-1,gy*step+Math.floor(step/2));
      if(alpha[y*w+x]<threshold)continue;grid[gy*gw+gx]=1;fg++;x0=Math.min(x0,gx);x1=Math.max(x1,gx);y0=Math.min(y0,gy);y1=Math.max(y1,gy);
    }
    const sampled=gw*gh,coverage=fg/Math.max(1,sampled),bbox=x1>=x0?{x:x0*step/w,y:y0*step/h,w:Math.min(w,(x1+1)*step)/w-x0*step/w,h:Math.min(h,(y1+1)*step)/h-y0*step/h}:null;
    const seen=new Uint8Array(sampled),queue=new Int32Array(sampled),sizes=[];
    for(let i=0;i<sampled;i++)if(grid[i]&&!seen[i]){let head=0,tail=1;queue[0]=i;seen[i]=1;while(head<tail){const q=queue[head++],x=q%gw;for(const j of [x?q-1:-1,x<gw-1?q+1:-1,q-gw,q+gw])if(j>=0&&j<sampled&&grid[j]&&!seen[j]){seen[j]=1;queue[tail++]=j;}}sizes.push(tail);}
    sizes.sort((a,b)=>b-a);const largestComponentRatio=fg?(sizes[0]||0)/fg:0;
    const isolatedCells=sizes.slice(1).reduce((sum,n)=>sum+(n<Math.max(3,fg*.01)?n:0),0),isolatedRatio=fg?isolatedCells/fg:0;
    const rawConnectivityScore=fg?Math.max(0,Math.min(1,.72*largestComponentRatio+.28*(1-isolatedRatio))):0;
    const coverageScore=coverage>.015&&coverage<.72?1:coverage>.006&&coverage<.9?.55:.12;
    const boxArea=bbox?bbox.w*bbox.h:0,fillRatio=bbox?coverage/Math.max(.001,boxArea):0;
    // Wide reclining poses remain valid. Geometry only penalizes empty slivers,
    // frame-filling boxes and near-solid rectangles, not orientation.
    const geometryScore=!bbox?.w||!bbox?.h?0:(bbox.w<.025||bbox.h<.025||boxArea<.006||boxArea>.94)?.15:1;
    const fillScore=fillRatio<.10?.25:fillRatio<.16?.65:fillRatio>.96?.35:1;
    const connectivityScore=rawConnectivityScore*(coverage>=.90?.25:boxArea>.92?.45:1);
    // A connected pavement/room blob can pass connectivity and fill checks.
    // Broad contact with an image boundary is a review signal, never permission
    // to erase pixels: a deliberately cropped portrait can look the same.
    const longestRun=(length,at)=>{let run=0,best=0;for(let i=0;i<length;i++){run=at(i)?run+1:0;best=Math.max(best,run);}return best/length;};
    const borderRuns={top:longestRun(gw,x=>grid[x]),bottom:longestRun(gw,x=>grid[(gh-1)*gw+x]),
      left:longestRun(gh,y=>grid[y*gw]),right:longestRun(gh,y=>grid[y*gw+gw-1])};
    // A noisy edge can have short separated runs while the last few rows are
    // broadly occupied. Measure this on the full alpha raster, since one grid
    // sample per cell can miss the gaps or the occupied pixels entirely.
    let bottomEdgePixels=0,bottomBandPixels=0;
    const bottomBandRows=Math.max(1,Math.ceil(h*.05));
    for(let y=h-bottomBandRows;y<h;y++)for(let x=0;x<w;x++)if(alpha[y*w+x]>=threshold){
      bottomBandPixels++;if(y===h-1)bottomEdgePixels++;
    }
    const bottomEdgeOccupancy=bottomEdgePixels/w,bottomBandOccupancy=bottomBandPixels/(w*bottomBandRows);
    const broadBottomContact=bottomEdgeOccupancy>.40&&bottomBandOccupancy>.50;
    const borderSpillRisk=coverage>.18&&boxArea>.50&&(Math.max(...Object.values(borderRuns))>.55||broadBottomContact);
    const jointVals=[];for(const i of BODY){const p=points?.[i];if(!visible(p))continue;const x=Math.max(0,Math.min(w-1,Math.round(p.x*(w-1)))),y=Math.max(0,Math.min(h-1,Math.round(p.y*(h-1))));jointVals.push(alpha[y*w+x]/255);}
    const coreVals=[];for(const i of CORE){const p=points?.[i];if(!visible(p))continue;const x=Math.max(0,Math.min(w-1,Math.round(p.x*(w-1)))),y=Math.max(0,Math.min(h-1,Math.round(p.y*(h-1))));coreVals.push(alpha[y*w+x]/255);}
    const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
    const support=avg(jointVals),core=avg(coreVals),hasJointEvidence=jointVals.length>0||coreVals.length>0;
    // Missing pose is explicitly neutral: it removes anatomy terms instead of
    // requiring joints for a usable silhouette. Mask-only evidence still checks
    // coverage, connectivity, bounds and foreground fill.
    // Weight anatomical terms only when that term has measured samples.
    // A visible wrist cannot establish missing torso support.
    const rawScore=hasJointEvidence
      ?((coreVals.length?.30*core:0)+(jointVals.length?.20*support:0)+.20*connectivityScore+.13*coverageScore+.12*geometryScore+.05*fillScore)/(.50+(coreVals.length?.30:0)+(jointVals.length?.20:0))
      :.34*connectivityScore+.30*coverageScore+.22*geometryScore+.14*fillScore;
    const score=borderSpillRisk?Math.min(rawScore,.58):rawScore;
    return {coverage,bbox,jointSupport:support,coreSupport:core,hasJointEvidence,score,
      components:{connectivity:connectivityScore,largestComponentRatio,islandCount:Math.max(0,sizes.length-1),isolatedRatio,coverage:coverageScore,geometry:geometryScore,foregroundFill:fillScore,borderRuns,bottomEdgeOccupancy,bottomBandOccupancy,borderSpillRisk}};
  }
  function maskStats(mask,points=[]){
    const w=mask.width,h=mask.height,ctx=mask.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
    for(let i=0;i<alpha.length;i++)alpha[i]=im[i*4+3];
    return scoreMaskRaster(alpha,w,h,points);
  }
  function pruneNoise(mask,points=[]){
    const w=mask.width,h=mask.height,ctx=mask.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,w,h),d=im.data,n=w*h;
    const seen=new Uint8Array(n),queue=new Int32Array(n),components=[];
    for(let i=0;i<n;i++){
      if(seen[i]||d[i*4+3]<105)continue;let head=0,tail=1,area=0;const ids=[];queue[0]=i;seen[i]=1;
      while(head<tail){const q=queue[head++],x=q%w;ids.push(q);area++;const ys=[x?q-1:-1,x<w-1?q+1:-1,q-w,q+w];for(const j of ys)if(j>=0&&j<n&&!seen[j]&&d[j*4+3]>=105){seen[j]=1;queue[tail++]=j;}}
      components.push({ids,area});
    }
    if(!components.length)return mask;components.sort((a,b)=>b.area-a.area);const total=components.reduce((a,c)=>a+c.area,0),keep=new Set();
    const jointPixels=[];for(const i of BODY){const p=points?.[i];if(visible(p))jointPixels.push(Math.max(0,Math.min(h-1,Math.round(p.y*(h-1))))*w+Math.max(0,Math.min(w-1,Math.round(p.x*(w-1)))));}
    for(const comp of components){
      if(comp===components[0]||comp.area>=Math.max(48,total*.012)){keep.add(comp);continue;}
      if(jointPixels.some(j=>comp.ids.some(q=>Math.abs((q%w)-(j%w))<=5&&Math.abs(((q/w)|0)-((j/w)|0))<=5)))keep.add(comp);
    }
    for(const comp of components)if(!keep.has(comp))for(…4489 tokens truncated… const logRatio=finite(ratio)&&ratio>0?Math.log(ratio):0;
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
