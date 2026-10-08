/* Pose Roulette 4.9 — FAST-FIRST, non-blocking upload preparation.
 *
 * Design:
 *  1) Every upload is accepted immediately and queued.
 *  2) A fast reference worker gets pose landmarks + MediaPipe's person mask.
 *     As soon as that exists the pose is READY for selection/coaching.
 *  3) A separate low-priority quality queue refines the silhouette with MODNet.
 *     It never makes a fast-ready pose unavailable.
 *  4) Live camera coaching uses a different worker, so background preprocessing
 *     never pauses the camera and the camera never pauses the upload queue.
 *  5) If the user reaches a pose before its fast pass completes, that pose is
 *     moved to the front of the queue; the normal reference remains usable.
 */
(()=>{'use strict';
  const VERSION='4.9.0-human-aware-preprocess';
  const $=id=>document.getElementById(id),canvas=PoseMasks.canvas;
  const fastQueue=[],qualityQueue=[];
  let fastRunning=false,qualityRunning=false,stopped=false,currentFast=null,currentQuality=null;
  const versions=new Map(),decoded=new Map(),fastStarted=new Map(),jobs=new PoseJobs.Jobs(),attempts=new Map(),sources=new Map();
  const owns=(p,revision)=>versions.get(p.id)===revision;
  const persist=async(p,revision)=>{
    if(!owns(p,revision))return false;
    try{
      const result=await within(Promise.resolve().then(()=>owns(p,revision)?window.PoseDeck.persist(p):false),5000,'Guide cache write timed out.');
      return owns(p,revision)&&result!==false;
    }catch(_){return false;}
  };
  const yieldUI=()=>new Promise(r=>setTimeout(r,0));
  const idle=(ms=180)=>new Promise(r=>setTimeout(r,ms));
  const valid=p=>p.prep?.version===VERSION;
  // A stage marker is not a percentage. Inference has no granular progress API.
  const progressOf=p=>p?.prep?.ready?100:null;
  const fmtEta=ms=>`~${Math.max(1,Math.round(ms/1000))}s`;
  function estimateEta(p){return null;} // Until per-model cold/warm timing cohorts are calibrated.
  function snapshot(p){
    const active=!!p&&(currentFast?.id===p.id||currentQuality?.id===p.id);
    const elapsed=fastStarted.has(p?.id)?Date.now()-fastStarted.get(p.id):null;
    const eta=estimateEta(p),position=fastQueue.indexOf(p?.id);
    return {...(p?.prep||{}),job:jobs.snapshot(p?.id),progress:progressOf(p),elapsedMs:elapsed,active,
      queuePosition:position<0?null:position+1,etaRange:eta,etaMs:null,
      paused:stopped&&!active,progressKind:p?.prep?.ready?'complete':'indeterminate'};
  }
  function notify(p){
    const job=jobs.current.get(p?.id);if(job&&!job.terminalState)jobs.stage(job,p.prep?.stage||job.stage);
    window.PoseDeck?.refresh();
    window.dispatchEvent(new CustomEvent('pose-preparation',{detail:{id:p?.id,...snapshot(p)}}));
    renderStatus();
  }
  function record(p,status,stage,note=''){
    p.prep={...(valid(p)?p.prep:{}),version:VERSION,status,stage,note,
      progress:status.startsWith('ready')?100:null,updatedAt:Date.now()};notify(p);
  }
  async function within(promise,ms,message,onTimeout=()=>{}){
    let timer;
    try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>{
      onTimeout();reject(new Error(message));
    },ms);})]);}finally{clearTimeout(timer);}
  }
  async function source(blob,max=1280){
    const url=URL.createObjectURL(blob);
    try{
      const im=new Image();im.src=url;await im.decode();
      const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));
      const c=canvas(Math.max(1,Math.round(im.naturalWidth*k)),Math.max(1,Math.round(im.naturalHeight*k)));
      c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0,c.width,c.height);return c;
    }finally{URL.revokeObjectURL(url);}
  }
  function clone(c){const n=canvas(c.width,c.height);n.getContext('2d').drawImage(c,0,0);return n;}
  function edges(c){
    const k=Math.min(1,760/Math.max(c.width,c.height)),out=canvas(Math.round(c.width*k),Math.round(c.height*k)),ctx=out.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(c,0,0,out.width,out.height);const w=out.width,h=out.height,im=ctx.getImageData(0,0,w,h),gray=new Float32Array(w*h),data=ctx.createImageData(w,h);
    for(let i=0;i<gray.length;i++)gray[i]=.2126*im.data[i*4]+.7152*im.data[i*4+1]+.0722*im.data[i*4+2];
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x,gx=gray[i+1]-gray[i-1],gy=gray[i+w]-gray[i-w],a=Math.max(0,Math.min(255,(Math.hypot(gx,gy)-25)*3));
      data.data.set([255,237,180,a],i*4);
    }ctx.putImageData(data,0,0);return out;
  }
  function alphaCanvas(m,w,h){
    const c=canvas(m.width,m.height),ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height),a=new Float32Array(m.alpha);
    for(let i=0;i<a.length;i++){im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=255;im.data[i*4+3]=Math.round(Math.max(0,Math.min(1,a[i]))*255);}ctx.putImageData(im,0,0);
    const out=canvas(w,h);out.getContext('2d').drawImage(c,0,0,w,h);return out;
  }
  function bounds(points){
    const ps=(points||[]).filter(PoseFit.visible);if(!ps.length)return null;
    const x=Math.max(0,Math.min(...ps.map(p=>p.x))-.06),y=Math.max(0,Math.min(...ps.map(p=>p.y))-.05);
    return {x,y,w:Math.min(1,Math.max(...ps.map(p=>p.x))+.06)-x,h:Math.min(1,Math.max(...ps.map(p=>p.y))+.05)-y};
  }
  function silhouetteStats(mask,points,width,height){
    if(!mask)return null;
    const ctx=mask.getContext('2d',{willReadFrequently:true}),data=ctx.getImageData(0,0,mask.width,mask.height).data;
    let count=0,x0=mask.width,y0=mask.height,x1=-1,y1=-1,sx=0,sy=0,sxx=0,syy=0,sxy=0;
    for(let y=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){
      if(data[(y*mask.width+x)*4+3]<90)continue;count++;sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    }
    if(x1<x0)return null;
    const bbox={x:x0/mask.width,y:y0/mask.height,w:(x1-x0+1)/mask.width,h:(y1-y0+1)/mask.height};
    const cx=sx/count,cy=sy/count,cxx=sxx/count-cx*cx,cyy=syy/count-cy*cy,cxy=sxy/count-cx*cy;
    const principalAngle=.5*Math.atan2(2*cxy,cxx-cyy),centroid={x:cx/mask.width,y:cy/mask.height};
    const core=[11,12,23,24].map(i=>points?.[i]);let widthTorso=null,heightTorso=null,aspect=null;
    if(core.every(PoseFit.visible)){
      const shoulders={x:(core[0].x+core[1].x)/2,y:(core[0].y+core[1].y)/2},hips={x:(core[2].x+core[3].x)/2,y:(core[2].y+core[3].y)/2};
      const torso=Math.max(1,Math.hypot((shoulders.x-hips.x)*width,(shoulders.y-hips.y)*height));
      const pixelW=bbox.w*width,pixelH=bbox.h*height;widthTorso=pixelW/torso;heightTorso=pixelH/torso;aspect=pixelH?pixelW/pixelH:null;
    }
    return {bbox,centroid,principalAngle,widthTorso,heightTorso,aspect:aspect??(bbox.h?bbox.w/bbox.h:null),coverage:count/(mask.width*mask.height)};
  }
  function renderStatus(){
    const photos=window.PoseDeck?.photos()||[],el=$('prepPanel');if(!el)return;
    el.hidden=!photos.length;
    const ready=photos.filter(p=>p.prep?.ready).length,failed=photos.filter(p=>!p.prep?.ready&&['error','cancelled'].includes(p.prep?.status)).length;
    const review=photos.filter(p=>p.prep?.ready&&p.prep?.warning).length;
    const done=ready+failed,remaining=photos.length-done,pct=photos.length?Math.round(100*done/photos.length):0;
    $('prepTitle').textContent=stopped?'Queue paused · current step may finish':remaining?`Preparing · ${ready}/${photos.length} guides usable`:`${ready}/${photos.length} guides prepared${review?' · '+review+' to review':''}${failed?' · '+failed+' need attention':''}`;
    const p=currentFast||currentQuality,v=snapshot(p);
    $('prepDetail').textContent=p?`${p.name} · ${p.prep?.stage||'Processing'}${v.elapsedMs!=null?' · '+Math.round(v.elapsedMs/1000)+'s elapsed':''}${p.prep?.ready?' · guide usable now':''}`:
      failed?'Retry failed guides, edit a mask, or continue without one.':remaining?'References queued. You can keep using the wheel.':review?`${review} guide${review===1?' needs':'s need'} review. Check the labels below; edit a cutout if needed.`:'No blocking preparation work.';
    $('prepProgress').max=100;$('prepProgress').value=pct;
    $('prepProgress').setAttribute('aria-valuetext',`${done}/${photos.length} processed; ${ready} guides usable; ${review} to review; ${failed} failed`);
    $('prepPct').textContent=`${pct}% processed`;
    $('prepEta').textContent=v.etaRange?`ETA ${fmtEta(v.etaRange.low)}–${fmtEta(v.etaRange.high)}`:remaining?'Timing not yet calibrated':review?`${review} to review`:done?'Processing ended':'';
    $('prepRetry').hidden=!photos.some(needsRetry);
    $('prepPause').textContent=stopped?'Resume preparation':'Pause queue';
  }
  function enqueueUnique(list,id,front=false){
    const old=list.indexOf(id);if(old>=0)list.splice(old,1);front?list.unshift(id):list.push(id);
  }
  function needsRetry(p){
    return !p.prep?.ready&&['error','cancelled'].includes(p.prep?.status)||
      !!(p.prep?.ready&&!p.prep.manualMask&&p.prep.status==='ready-fast'&&
        (p.prep.detailRetryable||String(p.prep.warning||'').includes('Detail refinement unavailable:'))&&
        currentQuality?.id!==p.id&&!qualityQueue.includes(p.id));
  }
  function enqueue(p,{force=false,front=false}={}){
    if(!p)return;
    const prior=sources.get(p.id);if(!prior||prior.blob!==p.blob)sources.set(p.id,{blob:p.blob,revision:(prior?.revision||0)+1});
    if(!force&&valid(p)&&p.prep?.ready)return;
    jobs.finish(jobs.current.get(p.id),'superseded');
    versions.set(p.id,(versions.get(p.id)||0)+1);decoded.delete(p.id);
    if(force&&currentFast?.id===p.id){PoseReferenceEngine.destroy('Superseded by retry');PoseMasks.cancel();}
    if(force&&p.prep)p.prep.ready=false;
    if(p.mask instanceof Blob&&!p.prep?.version)p.maskSource='imported';
    record(p,'queued','Queued for fast pass','You can keep using the app while this runs.');
    enqueueUnique(fastQueue,p.id,front);if(currentQuality)PoseMasks.cancel();pumpFast();
  }
  function prioritize(id){
    const p=window.PoseDeck?.photos().find(p=>p.id===id);if(!p)return;
    if(!p.prep?.ready&&currentFast?.id!==id&&currentQuality?.id!==id){enqueueUnique(fastQueue,id,true);record(p,'queued','Next in fast queue','You reached this pose before preprocessing finished; it now has priority.');}
    else if(p.prep?.quality!=='detail'&&!p.prep?.manualMask){enqueueUnique(qualityQueue,id,true);}
    pumpFast();pumpQuality();
  }
  async function derived(p,c,mask){
    const generated=PoseMasks.guides(c,mask,{threshold:.45,softness:.08,internal:false,lineWidth:Math.max(2,Math.max(c.width,c.height)/350)});
    const edge=edges(c);await yieldUI();
    const poster=canvas(720,960),pc=poster.getContext('2d');pc.fillStyle='#16121e';pc.fillRect(0,0,720,960);
    const k=Math.min(720/c.width,960/c.height);pc.drawImage(c,(720-c.width*k)/2,(960-c.height*k)/2,c.width*k,c.height*k);
    const background=canvas(90,160),bc=background.getContext('2d'),scale=Math.max(90/c.width,160/c.height);
    bc.drawImage(c,(90-c.width*scale)/2,(160-c.height*scale)/2,c.width*scale,c.height*scale);
    const names=['source','mask','cutout','outline','edges','poster','background'];
    const blobs=await Promise.all([c,generated.mask,generated.cutout,generated.outline,edge,poster,background].map(PoseMasks.serialize));
    return {...Object.fromEntries(names.map((n,i)=>[n,blobs[i]])),coverage:generated.coverage,width:c.width,height:c.height};
  }
  function roiFromBounds(b,c,pad=.18){
    if(!b)return null;
    const x=Math.max(0,b.x-pad*b.w),y=Math.max(0,b.y-pad*b.h),
      x2=Math.min(1,b.x+b.w+pad*b.w),y2=Math.min(1,b.y+b.h+pad*b.h);
    if(x2-x<.08||y2-y<.08)return null;
    return {x:Math.round(x*c.width),y:Math.round(y*c.height),w:Math.max(1,Math.round((x2-x)*c.width)),h:Math.max(1,Math.round((y2-y)*c.height))};
  }
  async function persistFastReady(p,c,base,points,worldPoints,bbox,warning,revision,preserveMask,referenceFailure){
    record(p,'working','mask-validation');
    const assets=await derived(p,c,base);if(versions.get(p.id)!==revision)return false;
    if(assets.coverage<.005||assets.coverage>.96)warning.push('Fast mask coverage looks suspicious; background refinement or Edit can improve it.');
    if(!points.length)warning.push('Reference joints unavailable; approximate silhouette alignment remains available.');
    jobs.stage(jobs.current.get(p.id),'cache-write');
    const encodedMask=await PoseMasks.serialize(base);if(versions.get(p.id)!==revision)return false;p.mask=encodedMask;
    p.prep={version:VERSION,status:'ready-fast',stage:'Usable now',ready:true,quality:preserveMask?'manual':'fast',...assets,landmarks:points,worldLandmarks:worldPoints||[],
      silhouette:silhouetteStats(base,points,c.width,c.height),poseSemantics:window.PoseSemantics?.describe(points)||null,
      normalized:{bounds:bbox,center:PoseFit.framing(points),coordinateSpace:'normalized image; aspect corrected when comparing'},
      warning:warning.join(' · '),note:preserveMask?'Using saved corrected mask':'Fast local guide ready; detail refinement continues in background.',manualMask:preserveMask,referenceFailure,modelFailure:p.prep?.modelFailure||null,updatedAt:Date.now()};
    const cached=await persist(p,revision);if(!owns(p,revision))return false;
    if(!cached)p.prep.warning=[p.prep.warning,'Guide usable for this session; cache write failed.'].filter(Boolean).join(' · ');
    notify(p);prime(p).catch(()=>{});return true;
  }
  async function fastOne(p,revision,warmFailure=null){
    record(p,'working','decode','Fast mask and body landmarks start in parallel.');
    const c=await source(p.blob);await yieldUI();if(versions.get(p.id)!==revision)return;
    let detection=null,warning=[],base=null;
    const preserveMask=p.mask instanceof Blob&&(p.prep?.manualMask||p.maskSource==='imported');
    if(preserveMask){
      record(p,'working','Use corrected mask','Saved manual mask remains authoritative.');base=await source(p.mask);if(!owns(p,revision))return;
    }

    // Do not make segmentation wait for the pose model. First-use MediaPipe load can
    // be the slowest operation in Safari; the user should still get a usable mask.
    const posePromise=PoseReferenceEngine.detect(p.blob,(t)=>{
      if(versions.get(p.id)===revision)record(p,'working','Body model',t);
    }).then(v=>({ok:true,v})).catch(e=>({ok:false,e}));
    const quickMaskPromise=preserveMask?Promise.resolve({ok:true,v:base}):warmFailure?Promise.resolve({ok:false,e:warmFailure}):PoseMasks.infer(
      c,null,'fast',(t,q)=>{if(versions.get(p.id)===revision)record(p,'working','Quick person matte',t);},
      {variant:'normal',points:[]}
    ).then(v=>({ok:true,v})).catch(e=>({ok:false,e}));

    record(p,'working','Body + quick person mask','Running independently; the first usable guide wins.');
    const quick=await within(quickMaskPromise,9000,'Quick matte exceeded 9 seconds.',()=>{if(owns(p,revision))PoseMasks.cancel();})
      .catch(e=>({ok:false,e}));
    if(versions.get(p.id)!==revision)return;
    if(quick.ok&&quick.v)base=quick.v;else if(!preserveMask)warning.push('Quick matte: '+(quick.e?.message||quick.e||'unavailable'));
    if(!quick.ok&&quick.e?.stage)p.prep.modelFailure={stage:String(quick.e.stage).slice(0,40),message:String(quick.e.message||quick.e).slice(0,240)};

    // Give body landmarks a short grace period. They enrich coaching/validation but
    // no longer block mask readiness.
    let poseResult=await within(posePromise,4500,'Body model still warming; continuing without landmarks.',
      ()=>{if(owns(p,revision))PoseReferenceEngine.destroy('Reference skeleton timed out; mask remains independent.');}).catch(e=>({ok:false,e}));
    if(poseResult.ok)detection=poseResult.v;else warning.push('Body pass: '+(poseResult.e?.message||poseResult.e));
    const referenceFailure=poseResult.ok?null:poseResult.e?.diagnostic||null;
    if(versions.get(p.id)!==revision)return;
    const candidates=detection?.landmarks||[];let chosen=0;
    candidates.forEach((points,i)=>{const a=bounds(points),b=bounds(candidates[chosen]);if(a&&(!b||a.w*a.h>b.w*b.h))chosen=i;});
    if(candidates.length>1)warning.push('Multiple people found; using the largest visible body.');
    const points=candidates[chosen]||[],worldPoints=detection?.worldLandmarks?.[chosen]||[],bbox=bounds(points);

    if(!base&&detection?.masks?.[chosen])base=PoseMasks.refine(c,alphaCanvas(detection.masks[chosen],c.width,c.height));
    if(base){
      if(!preserveMask)PoseMasks.pruneNoise(base,points);
      const check=PoseMasks.maskStats(base,points);
      if(check.score<.46||check.coverage<.008||check.coverage>.82){
        warning.push(`Fast mask confidence is low (${Math.round(check.score*100)}%). Retrying an enhanced subject crop in background.`);
      }
      if(check.components?.borderSpillRisk)warning.push('The mask covers a broad image edge; check for attached background in Edit mask.');
      const ready=await persistFastReady(p,c,base,points,worldPoints,bbox,warning,revision,preserveMask,referenceFailure);
      if(ready&&!preserveMask)enqueueUnique(qualityQueue,p.id,false);
      return;
    }

    // No mask yet. Do not park forever at a fake percentage: move to an explicit
    // quality fallback state that has its own deadline and retry path.
    p.prep={version:VERSION,status:'working',stage:'Quality fallback',ready:false,quality:'none',progress:null,landmarks:points,worldLandmarks:worldPoints,referenceFailure,modelFailure:p.prep?.modelFailure||null,
      normalized:{bounds:bbox,center:PoseFit.framing(points),coordinateSpace:'normalized image; aspect corrected when comparing'},
      warning:warning.join(' · '),note:'Fast guide unavailable. Enhanced subject matting is now running with a hard deadline.',updatedAt:Date.now()};
    await persist(p,revision);if(!owns(p,revision))return;notify(p);enqueueUnique(qualityQueue,p.id,true);
  }
  async function pumpFast(){
    if(fastRunning||qualityRunning||stopped||document.hidden)return;fastRunning=true;
    try{
      while(fastQueue.length&&!stopped&&!document.hidden){
        const id=fastQueue.shift(),p=window.PoseDeck.photos().find(p=>p.id===id);if(!p)continue;
        const revision=versions.get(id),job=jobs.start(id,{generation:revision,sourceRevision:sources.get(id)?.revision??p.sourceRevision??1,stage:'decode',budgetMs:230000,attempt:(attempts.get(id)||0)+1});
        attempts.set(id,job.attempt);p.prep.attempt=job.attempt;let expired=false;currentFast=p;fastStarted.set(id,Date.now());
        try{
          let warmFailure=null;
          const preserveMask=p.mask instanceof Blob&&(p.prep?.manualMask||p.maskSource==='imported');
          if(!preserveMask){
            record(p,'working','Loading person model','Preparing the local portrait model before guide processing.');
            try{await within(PoseMasks.warm(message=>{if(owns(p,revision))record(p,'working','Loading person model',message);}),210000,'Portrait model loading exceeded 210 seconds.',()=>{if(owns(p,revision))PoseMasks.cancel();});}
            catch(e){warmFailure=e;p.prep.modelFailure={stage:String(e.stage||'load').slice(0,40),message:String(e.message||e).slice(0,240)};}
          }
          if(!owns(p,revision))continue;
          await within(fastOne(p,revision,warmFailure),18000,'Fast preparation exceeded 18 seconds.',()=>{
          if(versions.get(id)===revision){expired=true;versions.set(id,revision+1);PoseReferenceEngine.destroy('Fast reference deadline exceeded.');PoseMasks.cancel();}
        });
        }
        catch(e){
          if(owns(p,revision)||(expired&&versions.get(id)===revision+1&&jobs.current.get(id)===job&&!p.prep?.manualMask)){
            if(String(e?.message||'').includes('exceeded 18 seconds')){
              PoseReferenceEngine.destroy('Fast reference deadline exceeded.');PoseMasks.cancel();
            }
            // A failed fast pass is not terminal. Detailed matting may still make the pose usable.
            p.prep={...(p.prep||{}),version:VERSION,status:p.prep?.ready?'ready-fast':'working',stage:'Taking longer than usual · trying quality fallback',ready:!!p.prep?.ready,quality:p.prep?.quality||'none',progress:null,warning:e.message,note:'The fast path was abandoned instead of waiting indefinitely.',updatedAt:Date.now()};
            const fallbackRevision=versions.get(id);await persist(p,fallbackRevision);if(!owns(p,fallbackRevision)||jobs.current.get(id)!==job)continue;notify(p);enqueueUnique(qualityQueue,id,true);
          }
        }finally{jobs.finish(job,p.prep?.ready?(p.prep.warning?'ready-with-warning':'ready'):'failed',p.prep?.ready?revision:null);fastStarted.delete(id);currentFast=null;renderStatus();}
        await yieldUI();
      }
    }finally{fastRunning=false;renderStatus();pumpQuality();}
  }
  async function qualityOne(p,revision){
    if(p.prep?.manualMask)return;
    if(p.prep?.detailRetryable)p.prep.detailRetryable=false;
    currentQuality=p;renderStatus();
    const wasReady=!!p.prep?.ready,previousWarning=p.prep?.warning||'',points=p.prep?.landmarks||[],worldPoints=p.prep?.worldLandmarks||[],bbox=p.prep?.normalized?.bounds||bounds(points),referenceFailure=p.prep?.referenceFailure||null,modelFailure=p.prep?.modelFailure||null;
    const candidateMetrics=check=>({score:check.score,rawScore:Number.isFinite(check.rawScore)?check.rawScore:null,
      coverage:check.coverage,bbox:check.bbox||null,hasJointEvidence:!!check.hasJointEvidence,
      jointSupport:check.jointSupport??null,coreSupport:check.coreSupport??null,
      connectivity:check.components?.connectivity??null,foregroundFill:check.components?.foregroundFill??null,
      geometry:check.components?.geometry??null,largestComponentRatio:check.components?.largestComponentRatio??null,
      islandCount:check.components?.islandCount??null,isolatedRatio:check.components?.isolatedRatio??null,
      borderSpillRisk:!!check.components?.borderSpillRisk,borderRuns:check.components?.borderRuns||null,
      bottomEdgeOccupancy:check.components?.bottomEdgeOccupancy??null,
      bottomBandOccupancy:check.components?.bottomBandOccupancy??null});
    const selection={schema:1,normal:{status:'pending'},enhanced:{status:'not-attempted'},retryReasons:[],selected:'normal',reason:'normal-passed-gate',requiredScoreGain:.025};
    try{
      const c=await source(p.blob);if(!owns(p,revision))return;
      const roi=roiFromBounds(bbox,c,.28);
      let detail=await within(PoseMasks.infer(c,roi,'detail',(t)=>{
        if(versions.get(p.id)!==revision)return;
        p.prep={...(p.prep||{}),version:VERSION,status:wasReady?'ready-fast':'working',stage:'Background detail',progress:null,note:t,updatedAt:Date.now()};notify(p);
      },{variant:'normal',points}),24000,'Detailed matte exceeded 24 seconds.',()=>{if(owns(p,revision))PoseMasks.cancel();});
      if(versions.get(p.id)!==revision)return;
      if(!detail)throw new Error('Detailed matte returned no mask.');
      let check=PoseMasks.maskStats(detail,points),usedVariant='normal';
      selection.normal={status:'ok',metrics:candidateMetrics(check)};
      // Only spend a second inference on suspicious masks. This is the adaptive
      // superscale/contrast/sharpen branch requested for small, low-contrast or
      // noisy people; easy references remain single-pass.
      if(check.score<.62)selection.retryReasons.push('low-shape-consistency');
      if(check.coverage<.01)selection.retryReasons.push('low-coverage');
      if(check.coverage>.78)selection.retryReasons.push('high-coverage');
      if(check.components?.borderSpillRisk)selection.retryReasons.push('broad-edge-contact');
      if(selection.retryReasons.length){
        selection.enhanced={status:'pending'};
        p.prep={...(p.prep||{}),version:VERSION,status:wasReady?'ready-fast':'working',stage:'Human-shape retry',progress:null,
          note:`Mask consistency ${Math.round(check.score*100)}%; trying enhanced subject crop…`,updatedAt:Date.now()};notify(p);
        try{
          const enhanced=await within(PoseMasks.infer(c,roi,'detail',(t)=>{
            if(versions.get(p.id)!==revision)return;
            p.prep={...(p.prep||{}),version:VERSION,status:wasReady?'ready-fast':'working',stage:'Enhanced matte',progress:null,note:t,updatedAt:Date.now()};notify(p);
          },{variant:'enhanced',points}),18000,'Enhanced matte exceeded 18 seconds.',()=>{if(owns(p,revision))PoseMasks.cancel();});
          if(versions.get(p.id)!==revision)return;
          const enhancedCheck=PoseMasks.maskStats(enhanced,points);
          selection.enhanced={status:'ok',metrics:candidateMetrics(enhancedCheck)};
          if(enhancedCheck.score>check.score+selection.requiredScoreGain){
            detail=enhanced;check=enhancedCheck;usedVariant='enhanced';selection.selected='enhanced';selection.reason='enhanced-score-gain';
          }else selection.reason='normal-insufficient-enhanced-gain';
        }catch(e){selection.enhanced={status:'error',error:String(e?.message||e).slice(0,240)};selection.reason='normal-enhanced-error';}
      }
      if(versions.get(p.id)!==revision)return;
      PoseMasks.pruneNoise(detail,points);
      check=PoseMasks.maskStats(detail,points);
      selection.final=candidateMetrics(check);
      selection.status='complete';
      const assets=await derived(p,c,detail);if(versions.get(p.id)!==revision)return;
      const warnings=[];
      if(assets.coverage<.005||assets.coverage>.96)warnings.push('Detailed mask coverage looks suspicious; use Edit if needed.');
      if(check.score<.48)warnings.push(`Human-shape consistency is low (${Math.round(check.score*100)}%). Check or correct this guide.`);
      if(check.components?.borderSpillRisk)warnings.push('The mask covers a broad image edge; check for attached background in Edit mask.');
      if(!points.length)warnings.push('No confident reference joints; approximate live silhouette alignment remains available.');
      jobs.stage(jobs.current.get(p.id),'cache-write');
      const encodedMask=await PoseMasks.serialize(detail);if(versions.get(p.id)!==revision)return;p.mask=encodedMask;
      p.prep={version:VERSION,status:'ready',stage:'Ready',progress:100,ready:true,quality:usedVariant==='enhanced'?'detail-enhanced':'detail',...assets,landmarks:points,worldLandmarks:worldPoints,
        maskValidation:check,maskSelection:selection,preconditioning:usedVariant,referenceFailure,modelFailure,poseSemantics:window.PoseSemantics?.describe(points)||null,
        silhouette:silhouetteStats(detail,points,c.width,c.height),
        normalized:{bounds:bbox,center:PoseFit.framing(points),coordinateSpace:'normalized image; aspect corrected when comparing'},
        warning:warnings.join(' · '),note:warnings.length?'Check guide':`${usedVariant==='enhanced'?'Enhanced ':''}local matte cached.`,manualMask:false,updatedAt:Date.now()};
      const cached=await persist(p,revision);if(!owns(p,revision))return;if(!cached)p.prep.warning=[p.prep.warning,'Cache write failed; guide available for this session.'].filter(Boolean).join(' · ');decoded.delete(p.id);notify(p);prime(p).catch(()=>{});
    }catch(e){
      if(versions.get(p.id)!==revision)return;
      PoseMasks.cancel();
      selection.status='failed';selection.attemptError=String(e?.message||e).slice(0,240);
      if(selection.normal.status==='pending')selection.normal={status:'error',error:selection.attemptError};
      selection.selected=wasReady||p.prep?.ready?'previous':null;selection.reason='detail-attempt-failed';
      if(wasReady||p.prep?.ready){
        p.prep={...(p.prep||{}),version:VERSION,status:'ready-fast',stage:'Usable now',progress:100,ready:true,quality:p.prep?.quality||'fast',
          maskSelection:selection,modelFailure:e.stage?{stage:String(e.stage).slice(0,40),message:String(e.message||e).slice(0,240)}:modelFailure,detailRetryable:true,warning:[previousWarning,'Detail refinement unavailable: '+e.message].filter(Boolean).join(' · '),note:'Fast guide remains active. Retry detail when convenient.',updatedAt:Date.now()};
      }else{
        p.prep={...(p.prep||{}),version:VERSION,status:'error',stage:'Guide unavailable',progress:100,ready:false,quality:'none',maskSelection:selection,modelFailure:e.stage?{stage:String(e.stage).slice(0,40),message:String(e.message||e).slice(0,240)}:modelFailure,warning:e.message,
          note:'Processing stopped rather than hanging. Retry, crop/trace manually, or continue without a guide.',updatedAt:Date.now()};
      }
      await persist(p,revision);if(!owns(p,revision))return;notify(p);
    }finally{if(currentQuality===p&&versions.get(p.id)===revision)currentQuality=null;renderStatus();}
  }
  async function pumpQuality(){
    if(qualityRunning||stopped||document.hidden||fastRunning||fastQueue.length)return;qualityRunning=true;
    try{
      while(qualityQueue.length&&!stopped&&!document.hidden&&!fastQueue.length){
        await idle();if(stopped||document.hidden||fastQueue.length)break;
        const id=qualityQueue.shift(),p=window.PoseDeck.photos().find(p=>p.id===id);if(!p||p.prep?.manualMask)continue;
        const revision=versions.get(id),job=jobs.start(id,{generation:revision,sourceRevision:sources.get(id)?.revision??p.sourceRevision??1,stage:p.prep?.ready?'quality-refinement':'enhanced-retry',budgetMs:270000,attempt:attempts.get(id)||1});let expired=false;currentQuality=p;
        try{
          p.prep={...(p.prep||{}),stage:'Loading detail model',note:'Preparing the local portrait model before detail processing.',progress:null,updatedAt:Date.now()};notify(p);
          await within(PoseMasks.warm(message=>{if(owns(p,revision)){p.prep={...(p.prep||{}),stage:'Loading detail model',note:message,progress:null,updatedAt:Date.now()};notify(p);}}),210000,'Portrait model loading exceeded 210 seconds.',()=>{if(owns(p,revision))PoseMasks.cancel();});
          if(!owns(p,revision))continue;
          await within(qualityOne(p,revision),52000,'Quality preparation deadline exceeded.',()=>{
          if(versions.get(id)===revision){expired=true;versions.set(id,revision+1);PoseMasks.cancel();}
        });}catch(e){
          if(p.prep?.manualMask||!(owns(p,revision)||(expired&&versions.get(id)===revision+1&&jobs.current.get(id)===job)))continue;
          p.prep={...(p.prep||{}),status:p.prep?.ready?'ready-fast':'error',stage:p.prep?.ready?'Usable now':'Guide unavailable',note:e.message,warning:e.message,progress:p.prep?.ready?100:null,detailRetryable:!!p.prep?.ready,modelFailure:{stage:String(e.stage||'quality').slice(0,40),message:String(e.message||e).slice(0,240)}};
          currentQuality=null;notify(p);window.PoseDeck.persist(p).catch(()=>{});
        }finally{jobs.finish(job,p.prep?.ready?(p.prep.warning?'ready-with-warning':'ready'):'failed',p.prep?.ready?revision:null);if(currentQuality===p)currentQuality=null;}
        await yieldUI();
      }
    }finally{qualityRunning=false;renderStatus();if(fastQueue.length)pumpFast();else if(qualityQueue.length&&!stopped&&!document.hidden)setTimeout(pumpQuality,250);}
  }
  async function prime(p){
    if(!p?.prep?.ready)return null;
    const existing=decoded.get(p.id);if(existing&&existing.stamp===p.prep.updatedAt)return existing.value;
    const prep=p.prep;
    const value=within(Promise.all([...['source','mask','cutout','outline','edges'].map(k=>source(prep[k])),source(p.mask||prep.mask)]).then(([source,mask,cutout,outline,edges,baseMask])=>({source,mask,baseMask,cutout,outline,edges,landmarks:prep.landmarks||[],record:prep})),10000,'Saved guide could not be decoded. Retry guide.').catch(error=>{
      // Failed decodes are not reusable assets. Do not permanently memoize a
      // rejected promise; also do not evict a newer generation's successful cache.
      if(decoded.get(p.id)?.value===value)decoded.delete(p.id);
      throw error;
    });
    decoded.set(p.id,{stamp:prep.updatedAt,value});while(decoded.size>3)decoded.delete(decoded.keys().next().value);return value;
  }
  async function repair(p,maskBlob){
    if(!p)return {applied:false};jobs.finish(jobs.current.get(p.id),'superseded');
    versions.set(p.id,(versions.get(p.id)||0)+1);decoded.delete(p.id);const revision=versions.get(p.id);
    for(const queue of [fastQueue,qualityQueue]){let i;while((i=queue.indexOf(p.id))>=0)queue.splice(i,1);}
    if(currentFast?.id===p.id){PoseReferenceEngine.destroy('Manual mask superseded automatic preparation');PoseMasks.cancel();}
    else if(currentQuality?.id===p.id)PoseMasks.cancel();
    const job=jobs.start(p.id,{generation:revision,sourceRevision:sources.get(p.id)?.revision??1,stage:'manual-mask-validation',budgetMs:30000,attempt:1});
    try{
    const assetsResult=await within((async()=>{const c=await source(p.blob),base=await source(maskBlob);return {c,base,assets:await derived(p,c,base)};})(),15000,'Corrected guide preparation timed out. Retry the edit.');
    if(!owns(p,revision))return {applied:false};const {c,base,assets}=assetsResult;
    if(!Number.isFinite(assets.coverage)||assets.coverage<.005||assets.coverage>.96)throw Error('Corrected mask must include a clear subject and leave some background.');
    p.mask=maskBlob;
    p.prep={...(p.prep||{}),version:VERSION,status:'ready',stage:'Ready',ready:true,quality:'manual',...assets,
      landmarks:p.prep?.landmarks||[],worldLandmarks:p.prep?.worldLandmarks||[],silhouette:silhouetteStats(base,p.prep?.landmarks||[],c.width,c.height),manualMask:true,persistenceWarning:null,warning:'Hand-corrected mask. Body landmarks are unchanged; crop/re-upload if the target person changed.',updatedAt:Date.now()};
    const cached=await persist(p,revision);if(!owns(p,revision))return {applied:false};
    if(!cached){p.prep.persistenceWarning='Corrected guide is usable for this session; cache write failed. Save or retry before reloading.';p.prep.warning=[p.prep.warning,p.prep.persistenceWarning].filter(Boolean).join(' · ');}
    notify(p);
    // Cache priming follows the accepted commit. A later decode failure must not
    // report that an already-saved replacement was rejected.
    let decodeWarning=null;
    try{await prime(p);}catch(error){
      if(!owns(p,revision))return {applied:false};
      decodeWarning='Corrected guide accepted, but its saved preview could not be loaded. The current guide is usable; retry loading it before reloading.';
      p.prep.warning=[p.prep.warning,decodeWarning].filter(Boolean).join(' · ');notify(p);
    }
    if(!owns(p,revision))return {applied:false};
    return {applied:true,durable:cached,warning:[p.prep.persistenceWarning,decodeWarning].filter(Boolean).join(' · ')||null};
    }catch(error){
      if(!owns(p,revision))return {applied:false};
      // Preserve the previous usable guide when only the replacement failed.
      p.prep={...(p.prep||{}),status:p.prep?.ready?'ready-fast':'error',stage:p.prep?.ready?'Usable now':'Could not prepare corrected guide',warning:error.message,note:'Retry the edit or reload its cached guide. Existing usable assets remain available.',updatedAt:Date.now()};notify(p);
      throw error;
    }finally{jobs.finish(job,p.prep?.ready?(p.prep?.warning?'ready-with-warning':'ready'):'failed',p.prep?.ready?revision:null);}
  }
  function mount(){
    const el=document.createElement('section');el.id='prepPanel';el.className='prep-panel';el.hidden=true;
    el.innerHTML='<div class="prep-heading"><strong id="prepTitle">Preparing references in background</strong></div><div class="prep-meter"><progress id="prepProgress" aria-label="Fast reference preparation progress" max="100" value="0"></progress><strong id="prepPct">0%</strong><span id="prepEta"></span></div><p id="prepDetail" role="status"></p><div class="prep-options"><label><input type="checkbox" id="readyOnly"> Only spin poses whose fast pass is ready</label><button id="prepPause" type="button">Pause background preparation</button><button id="prepRetry" type="button" hidden>Retry incomplete</button></div>';
    $('photoGrid').before(el);window.PoseDeck.setPreparedOnly(false);
    $('readyOnly').addEventListener('change',()=>window.PoseDeck.setPreparedOnly($('readyOnly').checked));
    $('prepPause').addEventListener('click',()=>{stopped=!stopped;renderStatus();if(!stopped){pumpFast();pumpQuality();}});
    // A warning can describe a completed guide. Retry failed guides from the
    // original, or rerun only detail when the existing fast guide is usable.
    $('prepRetry').addEventListener('click',()=>{for(const p of window.PoseDeck.photos())if(needsRetry(p)){
      if(p.prep.ready){p.prep.detailRetryable=false;enqueueUnique(qualityQueue,p.id);pumpQuality();}
      else enqueue(p,{force:true});
    }});
  }
  window.PosePreparation={VERSION,enqueue,prime,source,clone,repair,prioritize,get working(){return fastRunning||qualityRunning;},
    pause(v){stopped=!!v;renderStatus();if(!stopped){pumpFast();pumpQuality();}},
    retry(id){const p=window.PoseDeck.photos().find(p=>p.id===id);if(p)enqueue(p,{force:true,front:true});},
    ready(p){return valid(p)&&p.prep.ready;},
    cancel(id){const p=window.PoseDeck.photos().find(p=>p.id===id);if(!p)return;const job=jobs.current.get(id);jobs.finish(job,'cancelled');versions.set(id,(versions.get(id)||0)+1);for(const q of [fastQueue,qualityQueue]){let i;while((i=q.indexOf(id))>=0)q.splice(i,1);}if(currentFast?.id===id){PoseReferenceEngine.destroy('Preparation cancelled');PoseMasks.cancel();}else if(currentQuality?.id===id)PoseMasks.cancel();p.prep={...(p.prep||{}),status:p.prep?.ready?'ready-fast':'cancelled',stage:'Cancelled',note:'Continue without guide or retry.'};window.PoseDeck.persist(p).catch(()=>{});notify(p);},
    diagnostics:()=>({jobs:[...jobs.current.keys()].map(id=>jobs.snapshot(id)),history:jobs.history}),
    remove(id){
      jobs.finish(jobs.current.get(id),'cancelled');versions.set(id,(versions.get(id)||0)+1);
      decoded.delete(id);sources.delete(id);attempts.delete(id);fastStarted.delete(id);
      for(const q of [fastQueue,qualityQueue]){let i;while((i=q.indexOf(id))>=0)q.splice(i,1);}
      if(currentFast?.id===id){
        PoseReferenceEngine.destroy('Reference removed');PoseMasks.cancel();currentFast=null;
      }else if(currentQuality?.id===id){PoseMasks.cancel();currentQuality=null;}
      renderStatus();
    },
    statusOf:snapshot,status:renderStatus
  };
  mount();
  const ticker=setInterval(()=>{if(document.hidden)return;renderStatus();
    const s=window.PoseCameraView?.();if(s?.active){const p=window.PoseDeck?.get(s.pose?.id);
      if(p)window.dispatchEvent(new CustomEvent('pose-preparation-progress',{detail:{id:p.id,...snapshot(p)}}));}
  },500);
  window.addEventListener('pagehide',()=>clearInterval(ticker));
  window.addEventListener('pose-deck-add',e=>{for(const p of e.detail)enqueue(p);});
  window.addEventListener('pose-selected',e=>{const p=window.PoseDeck.photos().find(p=>p.id===e.detail.id);if(!p)return;prioritize(p.id);if(p.prep?.ready)prime(p).catch(()=>{});});
  window.addEventListener('pose-mask-updated',e=>{const p=window.PoseDeck.photos().find(p=>p.id===e.detail.id);const completion=repair(p,e.detail.blob);e.detail.completion=completion;completion.catch(()=>{});});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!stopped){pumpFast();pumpQuality();}renderStatus();});
  window.PoseDeck.hydrated().then(()=>{
    for(const p of window.PoseDeck.photos()){
      if(!valid(p)||(!p.prep?.ready&&!['error','cancelled'].includes(p.prep?.status)))enqueue(p);else if(p.prep?.ready&&p.prep.quality==='fast'&&!p.prep.manualMask)enqueueUnique(qualityQueue,p.id);
    }
    renderStatus();
    // Warm both pipelines after UI is usable. No button waits for this.
    // Live tracking may warm opportunistically; reference preprocessing starts on the first actual upload so a warm request cannot occupy its worker.
    setTimeout(()=>PoseEngine.warm().catch(()=>{}),500);
    pumpFast();pumpQuality();
  });
})();

