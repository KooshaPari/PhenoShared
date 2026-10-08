/* Pose-only masks, refinement and local ONNX client. No inference server. */
(()=>{'use strict';
  const WORKER_URL=typeof document!=='undefined'&&document.currentScript?.src?new URL('./mask-worker.js',document.currentScript.src).href:'./mask-worker.js';
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const BODY=[11,12,13,14,15,16,23,24,25,26,27,28],CORE=[11,12,23,24];
  let worker=null,job=0,pending=null,warmPromise=null,warmOwner=null,modelReady=false;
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
    return {coverage,bbox,jointSupport:support,coreSupport:core,hasJointEvidence,rawScore,score,
      components:{connectivity:connectivityScore,largestComponentRatio,islandCount:Math.max(0,sizes.length-1),isolatedRatio,coverage:coverageScore,geometry:geometryScore,foregroundFill:fillScore,borderRuns,bottomEdgeOccupancy,bottomBandOccupancy,borderSpillRisk}};
  }
  function maskStats(mask,points=[]){
    const w=mask.width,h=mask.height,ctx=mask.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
    for(let i=0;i<alpha.length;i++)alpha[i]=im[i*4+3];
    return scoreMaskRaster(alpha,w,h,points);
  }
  function pruneNoise(mask,points=[]){
    const w=mask.width,h=mask.height,ctx=mask.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,w,h),d=im.data,n=w*h;
    // A fragmented matte can contain hundreds of thousands of islands. Keep
    // component membership in typed rasters instead of one JS array per island.
    const labels=new Int32Array(n),queue=new Int32Array(n),areas=new Int32Array(n+1),nearJoint=new Uint8Array(n+1);
    const jointPixels=[];for(const i of BODY){const p=points?.[i];if(visible(p))jointPixels.push(Math.max(0,Math.min(h-1,Math.round(p.y*(h-1))))*w+Math.max(0,Math.min(w-1,Math.round(p.x*(w-1)))));}
    const jointNeighborhood=jointPixels.length?new Uint8Array(n):null;
    if(jointNeighborhood)for(const j of jointPixels){const x=j%w,y=(j/w)|0;
      for(let yy=Math.max(0,y-5);yy<=Math.min(h-1,y+5);yy++)for(let xx=Math.max(0,x-5);xx<=Math.min(w-1,x+5);xx++)jointNeighborhood[yy*w+xx]=1;
    }
    let count=0,total=0,largestId=0,largestArea=0;
    for(let i=0;i<n;i++){
      if(labels[i]||d[i*4+3]<105)continue;const id=++count;let head=0,tail=1,area=0;queue[0]=i;labels[i]=id;
      while(head<tail){const q=queue[head++],x=q%w;area++;if(jointNeighborhood?.[q])nearJoint[id]=1;
        let j=q-1;if(x&& !labels[j]&&d[j*4+3]>=105){labels[j]=id;queue[tail++]=j;}
        j=q+1;if(x<w-1&&!labels[j]&&d[j*4+3]>=105){labels[j]=id;queue[tail++]=j;}
        j=q-w;if(j>=0&&!labels[j]&&d[j*4+3]>=105){labels[j]=id;queue[tail++]=j;}
        j=q+w;if(j<n&&!labels[j]&&d[j*4+3]>=105){labels[j]=id;queue[tail++]=j;}
      }
      areas[id]=area;total+=area;if(area>largestArea){largestArea=area;largestId=id;}
    }
    if(!count)return mask;
    const minArea=Math.max(48,total*.012);
    for(let i=0;i<n;i++){const id=labels[i];if(id&&id!==largestId&&areas[id]<minArea&&!nearJoint[id])d[i*4+3]=0;}
    ctx.putImageData(im,0,0);return mask;
  }

  function cancel(owner='reference',reason='cancelled'){
    if(!pending||pending.owner!==owner)return false;
    if(worker)worker.terminate();worker=null;modelReady=false;
    const p=pending;clearTimeout(p.timer);pending=null;
    const e=new Error(reason==='timeout'?p.stage==='load'?'Portrait model loading timed out.':'Mask inference timed out.':'Mask generation cancelled.');
    e.stage=reason==='timeout'?p.stage+'-timeout':'cancelled';p.reject(e);
    return true;
  }
  function failWorker(error,stage){
    const p=pending;pending=null;
    if(p)clearTimeout(p.timer);
    if(worker)worker.terminate();worker=null;modelReady=false;
    if(p){
      const e=new Error(error?.message||String(error||'The local model worker failed.'));
      e.stage=stage||p.stage;p.reject(e);
    }
  }
  function ensureWorker(){
    if(worker)return;
    worker=new Worker(WORKER_URL);
    const current=worker;
    worker.onmessage=({data})=>{
      if(worker!==current)return;
      if(!pending||pending.id!==data.id)return;
      if(data.type==='progress'){pending.progress(data.message,data.progress,data.stage);return;}
      if(data.type!=='error'&&data.type!=='result'){
        failWorker(new Error('Unexpected local model worker message.'),pending.stage+'-message');return;
      }
      if(data.type==='result'&&pending.stage==='load'&&data.ready!==true){
        failWorker(new Error('The local model did not become ready.'),'load-result');return;
      }
      if(data.type==='result'&&pending.stage==='infer'){
        const valid=Number.isInteger(data.width)&&Number.isInteger(data.height)&&data.width>=1&&data.height>=1&&
          data.width<=1024&&data.height<=1024&&Object.prototype.toString.call(data.alpha)==='[object ArrayBuffer]'&&
          data.alpha.byteLength===data.width*data.height*Float32Array.BYTES_PER_ELEMENT;
        if(!valid){failWorker(new Error('The local model returned an invalid matte.'),'infer-result');return;}
      }
      const p=pending;pending=null;clearTimeout(p.timer);
      if(data.type==='error'){const e=new Error(data.message);e.stage=data.stage||p.stage;p.reject(e);}else p.resolve(data);
    };
    worker.onerror=e=>{if(worker===current)failWorker(new Error(e.message||'The local model worker could not start.'));};
    worker.onmessageerror=()=>{if(worker===current)failWorker(new Error('The local model response could not be read.'),'worker-message');};
  }
  function warm(progress=()=>{},owner='reference'){
    if(modelReady)return Promise.resolve(true);
    if(warmPromise)return warmOwner===owner?warmPromise:Promise.reject(new Error('Mask model is busy with another guide.'));
    if(pending)return Promise.reject(new Error('A mask is already being generated.'));
    try{ensureWorker();}catch(e){return Promise.reject(e);}
    warmOwner=owner;
    warmPromise=new Promise((resolve,reject)=>{
      const id=++job;
      pending={id,resolve,reject,progress,owner,stage:'load',timer:setTimeout(()=>cancel(owner,'timeout'),210000)};
      try{worker.postMessage({id,kind:'warm'});}catch(e){failWorker(e,'load-send');}
    }).then(()=>{modelReady=true;return true;}).finally(()=>{warmPromise=null;warmOwner=null;});
    return warmPromise;
  }
  async function infer(source,roi,quality='detail',progress=()=>{},options={}){
    const owner=options.owner||'reference';
    await warm(progress,owner);
    if(pending)throw new Error('A mask is already being generated.');
    roi=roi||{x:0,y:0,w:source.width,h:source.height};
    const max=quality==='detail'?768:384,k=max/Math.max(roi.w,roi.h);
    const w=Math.max(32,Math.round(roi.w*k/32)*32),h=Math.max(32,Math.round(roi.h*k/32)*32);
    const input=precondition(source,roi,w,h,options.variant||'normal'),ctx=input.getContext('2d',{willReadFrequently:true});
    progress(options.variant==='enhanced'?'Enhanced subject crop prepared…':'Subject crop prepared…',8,'crop-ready');
    progress('Reading the subject crop locally…',null,'pixel-read');
    const rgba=ctx.getImageData(0,0,w,h).data,n=w*h,tensor=new Float32Array(n*3);
    for(let i=0;i<n;i++){tensor[i]=rgba[i*4]/127.5-1;tensor[n+i]=rgba[i*4+1]/127.5-1;tensor[n*2+i]=rgba[i*4+2]/127.5-1;}
    progress('Subject crop converted for local inference…',null,'tensor-ready');
    input.width=1;input.height=1;
    const result=await new Promise((resolve,reject)=>{const id=++job;pending={id,resolve,reject,progress,owner,stage:'infer',timer:setTimeout(()=>cancel(owner,'timeout'),quality==='detail'?60000:20000)};try{worker.postMessage({id,width:w,height:h,pixels:tensor.buffer},[tensor.buffer]);}catch(e){failWorker(e,'infer-send');return;}progress('Subject crop sent to the local model…',null,'worker-sent');});
    progress('Building the cutout from the local matte…',92,'postprocess');
    const a=new Float32Array(result.alpha),small=canvas(result.width,result.height),sctx=small.getContext('2d'),image=sctx.createImageData(result.width,result.height);
    for(let i=0;i<a.length;i++){image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=255;image.data[i*4+3]=Math.round(clamp(a[i])*255);}
    sctx.putImageData(image,0,0);
    const full=canvas(source.width,source.height);full.getContext('2d').drawImage(small,0,0,small.width,small.height,roi.x,roi.y,roi.w,roi.h);
    const refined=refine(source,full);pruneNoise(refined,options.points||[]);progress('Checking human-shape consistency…',97,'complete');return refined;
  }
  // O(n) separable box means; bounded arrays, independent of the radius.
  function mean(a,w,h,r){
    const tmp=new Float32Array(a.length),out=new Float32Array(a.length);
    for(let y=0;y<h;y++){
      let sum=0,left=0,right=-1;
      for(let x=0;x<w;x++){
        const end=Math.min(w-1,x+r),start=Math.max(0,x-r);
        while(right<end)sum+=a[y*w+(++right)];while(left<start)sum-=a[y*w+(left++)];
        tmp[y*w+x]=sum/(right-left+1);
      }
    }
    for(let x=0;x<w;x++){
      let sum=0,top=0,bottom=-1;
      for(let y=0;y<h;y++){
        const end=Math.min(h-1,y+r),start=Math.max(0,y-r);
        while(bottom<end)sum+=tmp[(++bottom)*w+x];while(top<start)sum-=tmp[(top++)*w+x];
        out[y*w+x]=sum/(bottom-top+1);
      }
    }return out;
  }
  function refine(source,mask){
    const w=source.width,h=source.height,n=w*h,s=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
    const m=mask.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h),I=new Float32Array(n),p=new Float32Array(n),ip=new Float32Array(n),ii=new Float32Array(n);
    for(let i=0;i<n;i++){I[i]=(.2126*s[i*4]+.7152*s[i*4+1]+.0722*s[i*4+2])/255;p[i]=m.data[i*4+3]/255;ip[i]=I[i]*p[i];ii[i]=I[i]*I[i];}
    const r=Math.max(2,Math.round(Math.max(w,h)/260)),mi=mean(I,w,h,r),mp=mean(p,w,h,r),mip=mean(ip,w,h,r),mii=mean(ii,w,h,r);
    for(let i=0;i<n;i++){ip[i]=(mip[i]-mi[i]*mp[i])/(Math.max(0,mii[i]-mi[i]*mi[i])+.002);ii[i]=mp[i]-ip[i]*mi[i];}
    const ma=mean(ip,w,h,r),mb=mean(ii,w,h,r);
    for(let i=0;i<n;i++){let q=clamp(ma[i]*I[i]+mb[i]);if(p[i]<.005)q=0;if(p[i]>.995)q=1;m.data[i*4+3]=Math.round(q*255);}
    mask.getContext('2d').putImageData(m,0,0);return mask;
  }
  function guides(source,base,{threshold=.45,softness=.08,internal=false,lineWidth=3}={}){
    const w=source.width,h=source.height,mask=canvas(w,h),mc=mask.getContext('2d',{willReadFrequently:true});mc.drawImage(base,0,0,w,h);
    const m=mc.getImageData(0,0,w,h),a=new Float32Array(w*h),low=threshold-softness,high=threshold+softness;
    let count=0;
    for(let i=0;i<a.length;i++){const raw=m.data[i*4+3]/255,t=clamp((raw-low)/Math.max(.01,high-low));a[i]=t*t*(3-2*t);m.data[i*4]=m.data[i*4+1]=m.data[i*4+2]=255;m.data[i*4+3]=Math.round(a[i]*255);if(a[i]>.5)count++;}
    mc.putImageData(m,0,0);
    const outline=canvas(w,h),oc=outline.getContext('2d');oc.lineWidth=lineWidth;oc.strokeStyle='#e9c0ff';oc.lineJoin=oc.lineCap='round';oc.beginPath();
    // Marching squares at 0.5: sub-pixel contours retain arm/torso holes.
    const table={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],5:[[3,0],[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[2,0]],10:[[0,1],[2,3]],11:[[2,1]],12:[[1,3]],13:[[1,0]],14:[[0,3]]};
    const lerp=(v0,v1)=>clamp((.5-v0)/(v1-v0||1));
    for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
      const i=y*w+x,v=[a[i],a[i+1],a[i+w+1],a[i+w]],c=(v[0]>.5?1:0)|(v[1]>.5?2:0)|(v[2]>.5?4:0)|(v[3]>.5?8:0);
      if(!table[c])continue;
      const pts=[[x+lerp(v[0],v[1]),y],[x+1,y+lerp(v[1],v[2])],[x+lerp(v[3],v[2]),y+1],[x,y+lerp(v[0],v[3])]];
      for(const [u,vv] of table[c]){oc.moveTo(...pts[u]);oc.lineTo(...pts[vv]);}
    }oc.stroke();
    if(internal){
      const rgb=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,gray=new Float32Array(a.length),im=oc.createImageData(w,h);
      for(let i=0;i<a.length;i++)gray[i]=.2126*rgb[i*4]+.7152*rgb[i*4+1]+.0722*rgb[i*4+2];
      for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x;if(a[i]<.95||a[i-2]<.95||a[i+2]<.95||a[i-2*w]<.95||a[i+2*w]<.95)continue;
        const gx=-gray[i-w-1]+gray[i-w+1]-2*gray[i-1]+2*gray[i+1]-gray[i+w-1]+gray[i+w+1],gy=-gray[i-w-1]-2*gray[i-w]-gray[i-w+1]+gray[i+w-1]+2*gray[i+w]+gray[i+w+1];
        const alpha=clamp((Math.hypot(gx,gy)-110)/240)*.45;im.data[i*4]=233;im.data[i*4+1]=192;im.data[i*4+2]=255;im.data[i*4+3]=Math.round(alpha*255);
      }const hints=canvas(w,h);hints.getContext('2d').putImageData(im,0,0);oc.drawImage(hints,0,0);
    }
    const cutout=canvas(w,h),cx=cutout.getContext('2d');cx.drawImage(source,0,0);cx.globalCompositeOperation='destination-in';cx.drawImage(mask,0,0);
    return {mask,outline,cutout,coverage:count/(w*h)};
  }
  function keepComponent(mask,x,y){
    const w=mask.width,h=mask.height,ctx=mask.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,w,h),start=Math.floor(y)*w+Math.floor(x);
    if(start<0||start>=w*h||im.data[start*4+3]<100)return false;
    const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=1;queue[0]=start;seen[start]=1;
    while(head<tail){const i=queue[head++],xx=i%w;for(const j of [xx?i-1:-1,xx<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&!seen[j]&&im.data[j*4+3]>=100){seen[j]=1;queue[tail++]=j;}}
    for(let i=0;i<w*h;i++)if(!seen[i])im.data[i*4+3]=0;ctx.putImageData(im,0,0);return true;
  }
  function serialize(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('Cannot encode the guide.')),'image/png'));}
  window.PoseMasks={infer,warm,cancel,guides,refine,keepComponent,serialize,canvas,maskStats,scoreMaskRaster,pruneNoise,precondition};
})();

