/* Capability-based coach. A missing reference skeleton is NOT a live-mask gate.
 * Pose and person segmentation have independent loops; neither awaits the other.
 * A silhouette lock is approximate shape registration, not anatomical accuracy.
 */
(()=>{'use strict';
  const $=id=>document.getElementById(id),stabilizer=new PoseFit.Stabilizer(),lock=new PoseRegistration.Lock(),evidence=new PoseTracking.EvidenceState();
  const hud=document.createElement('section');hud.id='fitHud';hud.className='fit-hud';hud.hidden=true;
  hud.setAttribute('aria-label','Live alignment status');
  hud.innerHTML='<div class="fit-compact"><span class="fit-dot" aria-hidden="true"></span><strong id="fitScore">—</strong><span id="fitGrade">SEARCH</span><p id="fitHint" role="status">Find the person in frame…</p></div><small id="fitDetail"></small><div id="fitBreakdown" hidden><span id="shapeScore"></span><span id="spreadScore"></span><span id="framingScore"></span><span id="visibleScore"></span></div><div id="fitAnatomy" hidden><small>Observed 2D limb angles · image estimates</small><p id="referenceAnatomy"></p><p id="liveAnatomy"></p></div>';
  $('cameraWell').append(hud);
  const skeleton=document.createElement('canvas');skeleton.id='fitSkeleton';skeleton.setAttribute('aria-hidden','true');$('cameraFrame').append(skeleton);
  const settings=document.createElement('div');settings.className='coach-settings';
  settings.innerHTML='<label class="camera-field">Live coach<select id="coachMode"><option value="minimal">Minimal · silhouette color</option><option value="standard" selected>Standard · color + one hint</option><option value="coach">Coach · joints + detail</option><option value="off">Off</option></select></label><span class="coach-disclaimer">Blue = approximate silhouette lock. Green requires usable body landmarks. Neither is measured anatomical accuracy.</span><button class="camera-pill" id="retryTracking" type="button" hidden>Retry tracking</button>';
  $('cameraQuality').after(settings);
  const mode=$('coachMode');try{mode.value=localStorage.getItem('pose-coach-mode')||'standard';}catch(_){}
  if(!['minimal','standard','coach','off'].includes(mode.value))mode.value='standard';
  let generation=0,poseTimer,maskTimer,watchdog,poseResult=null,maskResult=null,lastUpdate=0,poseError='',maskError='',maskStage='',startedAt=0,active=false,replayBusy=false;
  const lanes={pose:{busy:false,lastFrame:-1},mask:{busy:false,lastFrame:-1}};
  const TTL=650;
  const view=()=>window.PoseCameraView?.();
  function enabled(){const s=view();return !!(s?.active&&s.stream&&!document.hidden&&mode.value!=='off'&&$('shotReview').hidden&&$('maskEditor').hidden);}
  function signal(color,state){hud.style.setProperty('--fit-color',color);hud.dataset.state=state;$('cameraFrame').style.setProperty('--pose-fit-color',color);$('cameraFrame').dataset.fitState=state;window.PoseCameraCoachColor?.(color,state);}
  function clearSkeleton(){skeleton.getContext('2d').clearRect(0,0,skeleton.width,skeleton.height);}
  function chrome(){hud.dataset.mode=mode.value;hud.hidden=!enabled();skeleton.hidden=mode.value!=='coach'||hud.hidden;$('fitBreakdown').hidden=mode.value!=='coach';$('fitAnatomy').hidden=mode.value!=='coach'||hud.hidden;if(hud.hidden)clearSkeleton();}
  function invalid(reason,code='wait'){
    stabilizer.reset();clearSkeleton();hud.classList.add('uncertain');signal('#918c9c',code);
    $('fitScore').textContent='—';$('fitGrade').textContent=code==='no-person'?'SEARCH':'WAIT';$('fitHint').textContent=reason;
    $('fitDetail').textContent='No reliable anatomical score.';
    for(const id of ['shapeScore','spreadScore','framingScore','visibleScore'])$(id).textContent='';
    window.PoseCameraAdaptiveGuide?.(null);
  }
  function paint(r){
    if(mode.value!=='coach'){clearSkeleton();return;}
    const box=$('cameraFrame').getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),c=skeleton.getContext('2d');
    skeleton.width=Math.max(1,Math.round(box.width*dpr));skeleton.height=Math.max(1,Math.round(box.height*dpr));
    for(const [a,b] of PoseFit.BONES){const pa=r.displayPoints?.[a],pb=r.displayPoints?.[b];if(!pa||!pb||!r.perJoint[a]||!r.perJoint[b])continue;
      c.beginPath();c.lineCap='round';c.lineWidth=3*dpr;c.strokeStyle=`hsl(${Math.min(r.perJoint[a].score,r.perJoint[b].score)*1.2} 85% 65%)`;
      c.moveTo(pa.x*skeleton.width,pa.y*skeleton.height);c.lineTo(pb.x*skeleton.width,pb.y*skeleton.height);c.stroke();
    }
  }
  function display(raw){
    if(!raw?.valid){invalid(raw?.reason||'Tracking uncertain',raw?.reasonCode);return;}
    const r=stabilizer.update(raw,performance.now());hud.classList.remove('uncertain');signal(`hsl(${r.score*1.2} 82% 59%)`,'pose');
    $('fitScore').textContent=r.score;$('fitGrade').textContent='BODY';$('fitHint').textContent=r.primaryHint?.text||r.hints?.[0]?.text||'Match the guide';
    $('fitDetail').textContent=`Estimated body match · ${r.visible}/${r.total} joints · coarse framing aligned`;
    $('shapeScore').textContent='Pose '+r.shape;$('spreadScore').textContent='Spread '+r.spread;$('framingScore').textContent='Framing '+r.framing;$('visibleScore').textContent=`${r.visible}/${r.total} joints`;
    // Bounded display-only adaptation. Canonical score above is unchanged;
    // this only improves visual registration before coaching the residual.
    window.PoseCameraAdaptiveGuide?.(r.adaptation?.enabled?r.adaptation:null);paint(r);
  }
  function displayShape(r,locked,jointStatus=''){
    stabilizer.reset();clearSkeleton();hud.classList.remove('uncertain');signal('#86d4ed',locked?'silhouette':'acquiring');
    $('fitScore').textContent='—';$('fitGrade').textContent=locked?'SHAPE':'ALIGN';
    $('fitHint').textContent=locked?'Silhouette aligned · approximate pose':'Shape found · hold briefly';
    const adapted=r.adaptation?.enabled;
    $('fitDetail').textContent=adapted
      ?`${r.similarity}% canonical rigid overlap · ${r.residualSimilarity}% after bounded guide deformation — not an anatomical score.`
      :`${r.similarity}% mask overlap after rigid registration — not a body-pose score. Joint guidance unavailable.`;
    if(jointStatus)$('fitDetail').textContent+=' '+jointStatus;
    $('shapeScore').textContent='Canonical mask '+r.similarity;
    $('spreadScore').textContent=adapted?`Guide deformation ${r.adaptation.pressure}%`:'Anatomy not scored';
    $('framingScore').textContent=adapted?'Rigid lock + bounded shape':'Uniform scale + rotation';$('visibleScore').textContent='';
    // maskFit already baked its bounded deformation into the displayed matrix.
    window.PoseCameraAdaptiveGuide?.(null);
  }
  function anatomyLine(points,label,aspect=1){
    const anatomy=window.PoseSemantics?.readiness(points||[]),semantics=window.PoseSemantics?.describe(points||[],{aspect});
    if(!anatomy||!semantics)return `${label}: anatomy not measured.`;
    if(!anatomy.count)return `${label}: no observed body joints. ${anatomy.recovery}`;
    const value=name=>anatomy.measurableAngles.includes(name)&&Number.isFinite(semantics.metrics[name])?`${Math.round(semantics.metrics[name])}°`:'unknown';
    const regions=Object.entries(anatomy.regions).filter(([,region])=>!region.complete).map(([name])=>({torso:'torso',leftArm:'left arm',rightArm:'right arm',leftLeg:'left leg',rightLeg:'right leg'})[name]);
    return `${label}: elbow L ${value('leftElbow')} / R ${value('rightElbow')}; knee L ${value('leftKnee')} / R ${value('rightKnee')}. ${anatomy.count}/12 joints observed.`
      +(regions.length?` Incomplete regions: ${regions.join(', ')}.`:'');
  }
  function updateAnatomy(reference,live,{referenceAspect=1,liveAspect=1,error=''}={}){
    if(mode.value!=='coach')return;
    $('referenceAnatomy').textContent=anatomyLine(reference,'Reference',referenceAspect);
    $('liveAnatomy').textContent=error?'Live: joint tracking unavailable. Retry tracking.':anatomyLine(live,'Live',liveAspect);
  }
  function mappedReference(points,m,referenceMirror,previewMirror){
    const out=[];
    points.forEach((p,i)=>{if(!p)return;let index=i;
      // Anatomical identity swaps for user-requested reference mirroring, not
      // merely because the front-camera preview is displayed mirrored.
      if(referenceMirror){if(i>=11&&i<=32)index=i%2===1?i+1:i-1;else index=({1:4,4:1,2:5,5:2,3:6,6:3,7:8,8:7,9:10,10:9})[i]??i;}
      out[index]=PoseRegistration.apply(m,p);
    });return out;
  }
  function render(now=performance.now()){
    chrome();if(!enabled())return;
    const s=view(),p=window.PoseDeck?.get(s.pose?.id),prep=p?.prep,frame=$('cameraFrame'),previewMirror=$('cameraVideo').classList.contains('selfie');
    if(s.busy||s.counting){invalid('Photo capture takes priority');return;}
    const live=poseResult&&poseResult.poseId===p?.id&&poseResult.sourceRevision===prep?.updatedAt&&now-poseResult.capturedAt<TTL?poseResult.data:null;
    const mask=maskResult&&maskResult.poseId===p?.id&&maskResult.sourceRevision===prep?.updatedAt&&now-maskResult.capturedAt<TTL?maskResult.data.registration:null;
    updateAnatomy(prep?.landmarks,live?.landmarks?.[0],{referenceAspect:(prep?.width||s.source?.width)/(prep?.height||s.source?.height),liveAspect:frame.clientWidth/frame.clientHeight,error:poseError});
    let anatomical=null,registration=null;
    if(prep?.landmarks?.length&&live?.landmarks?.length===1){
      const pts=live.landmarks[0],ratio=(prep.width||s.source?.width)/(prep.height||s.source?.height);
      registration=s.autoAlign?PoseRegistration.jointFit(prep.landmarks,pts,{sourceAspect:ratio,liveAspect:frame.clientWidth/frame.clientHeight,mirrorX:s.mirror}):null;
      const displayMatrix=registration?(previewMirror?PoseRegistration.compose(PoseRegistration.mirror,registration.matrix):registration.matrix):null;
      const target=displayMatrix?mappedReference(prep.landmarks,displayMatrix,s.mirror,previewMirror):PoseFit.transform(prep.landmarks,{sourceWidth:prep.width,sourceHeight:prep.height,frameWidth:frame.clientWidth,frameHeight:frame.clientHeight,x:s.x,y:s.y,scale:s.scale,angle:s.angle,mirror:s.mirror,previewMirror});
      anatomical=PoseFit.compare(target,pts,{aspect:frame.clientWidth/frame.clientHeight,previewMirror,quality:live.summaries?.[0]||null});
      if(anatomical.valid){
        const qualified=evidence.update({body:true,observedAt:poseResult.capturedAt,id:`pose-${poseResult.at}`},now);
        hud.dataset.capability=qualified.state;
        if(!qualified.canCoach){window.PoseCameraSetTPSAnchors?.(null);
          if(mask?.valid){if(!maskResult.processed){maskResult.locked=lock.update(mask,maskResult.at);maskResult.processed=true;}const shape=maskResult.locked;if(shape&&s.autoAlign)window.PoseCameraSetRegistration?.({...shape,matrix:previewMirror?PoseRegistration.compose(PoseRegistration.mirror,shape.matrix):shape.matrix});displayShape(mask,!!shape);}
          else invalid("Body found · hold briefly");return;}
        if(registration&&s.autoAlign){
          window.PoseCameraSetRegistration?.({...registration,matrix:displayMatrix});
          // Optional articulated display warp. It never changes canonical
          // scoring; it only bends the guide part-way toward reliable live
          // joints after the rigid BODY lock has already succeeded.
          const visualLive=previewMirror?pts.map(q=>q&&({...q,x:1-q.x})):pts;
          const bounded=PoseRegistration.boundedWarpAnchors(prep.landmarks,visualLive,{...registration,matrix:displayMatrix},{mirrorX:s.mirror});
          window.PoseCameraSetTPSAnchors?.(bounded?.valid?bounded:null);
        }else window.PoseCameraSetTPSAnchors?.(null);
        display(anatomical);lastUpdate=now;return;
      }
    }
    if(mask?.valid){
      // Lock receives new observations only, never repeated watchdog ticks.
      const entry=maskResult;
      const qualified=evidence.update({shape:true,observedAt:entry.capturedAt,id:`mask-${entry.at}`},now);hud.dataset.capability=qualified.state;
      if(!entry.processed){entry.locked=lock.update(mask,entry.at);entry.processed=true;}
      const r=qualified.qualified?entry.locked:null;
      if(r&&s.autoAlign)window.PoseCameraSetRegistration?.({...r,matrix:previewMirror?PoseRegistration.compose(PoseRegistration.mirror,r.matrix):r.matrix});
      window.PoseCameraSetTPSAnchors?.(null);
      const referenceAnatomy=window.PoseSemantics?.readiness(prep?.landmarks||[]);
      const liveAnatomy=window.PoseSemantics?.readiness(live?.landmarks?.[0]||[]);
      const jointStatus=poseError?'Joint tracking unavailable · Retry tracking.':anatomical?.reason
        ||(referenceAnatomy?.state==='none'?'Reference has no observed body joints · use a clearer reference and retry preparation.':referenceAnatomy?.state==='partial'?`Reference: ${referenceAnatomy.summary}. ${referenceAnatomy.recovery}`:liveAnatomy?.count?`Live: ${liveAnatomy.summary}. ${liveAnatomy.recovery}`:'Joint tracking is looking for a visible torso.');
      displayShape(mask,!!r,jointStatus);lastUpdate=now;return;
    }
    const lost=evidence.update({observedAt:now,id:`loss-${Math.max(poseResult?.at||0,maskResult?.at||0)}`},now);hud.dataset.capability=lost.state;
    lock.reset();window.PoseCameraSetRegistration?.(null);window.PoseCameraSetTPSAnchors?.(null);
    const reasons={'different-silhouette':'Shape differs · align the person with the guide','multiple-regions':'Several regions in view · isolate one subject','orientation-ambiguous':'Shape found · rotate the guide to choose orientation','foreground-fills-frame':'Move back until the subject boundary is visible'};
    if(mask&&!mask.valid){invalid(reasons[mask.reason]||'Find the person in frame','no-person');return;}
    if(poseError&&!mask){invalid('Joint tracking unavailable · Retry tracking');return;}
    if(maskError&&!live){invalid('Shape tracking unavailable · Retry tracking');return;}
    if(maskStage&&!maskResult){invalid(maskStage);$('fitDetail').textContent='Camera works while tracking starts. No reference landmarks are required.';return;}
    if(anatomical){invalid(anatomical.reason,anatomical.reasonCode);return;}
    invalid(now-startedAt<1500?'Starting live alignment…':'Find the person in frame','no-person');
  }
  async function snapshot(video){const max=480,k=Math.min(1,max/Math.max(video.videoWidth,video.videoHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(video.videoWidth*k));c.height=Math.max(1,Math.round(video.videoHeight*k));c.getContext('2d').drawImage(video,0,0,c.width,c.height);const b=await createImageBitmap(c);c.width=c.height=1;return b;}
  function schedule(name,ms){if(name==='mask'){clearTimeout(maskTimer);maskTimer=setTimeout(()=>tick(name),ms);}else{clearTimeout(poseTimer);poseTimer=setTimeout(()=>tick(name),ms);}}
  async function tick(name){
    const lane=lanes[name],s=view(),video=$('cameraVideo');if(!enabled()){return;}
    const p=window.PoseDeck?.get(s.pose?.id),prep=p?.prep;
    const blob=p?.mask instanceof Blob?p.mask:prep?.mask;
    const needed=name==='mask'?blob instanceof Blob:!!prep?.landmarks?.length;
    if(replayBusy||!needed||s.busy||s.counting||lane.busy||video.readyState<2||lane.lastFrame===video.currentTime){schedule(name,180);return;}
    const token=generation,started=performance.now(),sourceRevision=prep?.updatedAt,poseId=p?.id;lane.busy=true;lane.lastFrame=video.currentTime;
    try{
      const bitmap=await snapshot(video);if(token!==generation||!enabled()){bitmap.close();return;}
      let data;
      if(name==='mask'){
        data=await PosePersonEngine.frame(bitmap,{reference:blob,referenceKey:p.id+':'+(prep?.updatedAt||0),referenceAspect:(prep?.width||s.source?.width)/(prep?.height||s.source?.height),mirrorX:s.mirror,preferredAngle:(s.angle||0)*Math.PI/180,timestamp:performance.now()},progress=>{
          if(token!==generation)return;maskStage=progress.stage+(progress.percent==null?'':` · ${progress.percent}%`);render();
        });
      }else data=await PoseEngine.frame(bitmap,performance.now());
      if(token!==generation||!enabled()||view()?.pose?.id!==poseId||window.PoseDeck?.get(poseId)?.prep?.updatedAt!==sourceRevision)return;
      if(name==='mask'){maskResult={data,at:performance.now(),capturedAt:started,sourceRevision,poseId};maskError='';maskStage='';}else{poseResult={data,at:performance.now(),capturedAt:started,sourceRevision,poseId};poseError='';}
      render();
    }catch(e){if(token===generation){if(name==='mask')maskError=e.message;else poseError=e.message;$('retryTracking').hidden=false;render();}}
    finally{if(token===generation){lane.busy=false;const failed=name==='mask'?maskError:poseError;
      // Failed lanes wait for an explicit retry; no repeated automatic downloads.
      if(!failed)schedule(name,Math.max(name==='mask'?120:100,performance.now()-started));
    }}
  }
  function reset(){
    generation++;clearTimeout(poseTimer);clearTimeout(maskTimer);clearInterval(watchdog);
    PosePersonEngine.destroy();PoseEngine.destroy();lock.reset();evidence.reset();stabilizer.reset();poseResult=maskResult=null;poseError=maskError=maskStage='';
    lanes.pose={busy:false,lastFrame:-1};lanes.mask={busy:false,lastFrame:-1};lastUpdate=0;startedAt=performance.now();
    window.PoseCameraSetRegistration?.(null);window.PoseCameraSetTPSAnchors?.(null);window.PoseCameraAdaptiveGuide?.(null);$('retryTracking').hidden=true;invalid('Find the person in frame…','no-person');chrome();
    active=enabled();if(active){schedule('mask',0);schedule('pose',0);watchdog=setInterval(()=>render(),100);}
  }
  mode.addEventListener('change',()=>{try{localStorage.setItem('pose-coach-mode',mode.value);}catch(_){}reset();});
  $('retryTracking').addEventListener('click',reset);
  window.addEventListener('pose-camera-status',reset);window.addEventListener('pose-registration-mode',reset);document.addEventListener('visibilitychange',reset);
  window.addEventListener('pagehide',()=>{generation++;clearTimeout(poseTimer);clearTimeout(maskTimer);clearInterval(watchdog);PosePersonEngine.destroy();PoseEngine.destroy();});
  async function privateReplay(){
    if(replayBusy)throw new Error('Replay export already running.');
    replayBusy=true;const token=generation;
    try{
      const s=view(),video=$('cameraVideo'),p=window.PoseDeck?.get(s.pose?.id),prep=p?.prep;
      const blob=p?.mask instanceof Blob?p.mask:prep?.mask,revision=prep?.updatedAt;
      if(!(blob instanceof Blob)||video.readyState<2)throw new Error('A prepared mask and live camera frame are required.');
      const began=performance.now();while((PosePersonEngine.busy||lanes.mask.busy)&&performance.now()-began<1800)await new Promise(r=>setTimeout(r,60));
      if(PosePersonEngine.busy||lanes.mask.busy)throw new Error('Live analysis is busy. Try replay again shortly.');
      const frame=document.createElement('canvas'),k=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
      frame.width=Math.max(1,Math.round(video.videoWidth*k));frame.height=Math.max(1,Math.round(video.videoHeight*k));frame.getContext('2d').drawImage(video,0,0,frame.width,frame.height);
      const capturedAt=performance.now(),frameDataURL=frame.toDataURL('image/jpeg',.84),bitmap=await createImageBitmap(frame);
      if(token!==generation){bitmap.close();throw new Error('Camera changed during replay.');}
      const data=await PosePersonEngine.frame(bitmap,{reference:blob,referenceKey:p.id+':'+revision,referenceAspect:prep.width/prep.height,mirrorX:s.mirror,preferredAngle:(s.angle||0)*Math.PI/180,timestamp:capturedAt,debugMask:true},()=>{});
      if(token!==generation||view()?.pose?.id!==p.id||window.PoseDeck?.get(p.id)?.prep?.updatedAt!==revision)throw new Error('Reference changed during replay.');
      const live=poseResult&&capturedAt-poseResult.capturedAt<TTL?poseResult:null;
      return {capturedAt,frameDataURL,registration:data.registration||null,liveMask:data.debugMask||null,
        livePose:live?.data?.landmarks||null,livePoseCapturedAt:live?.capturedAt??null,referenceLandmarks:prep.landmarks||[],
        reference:{width:prep.width,height:prep.height,revision},state:evidence.state,transitions:evidence.transitions.slice()};
    }finally{replayBusy=false;}
  }
  // Diagnostic metadata only: no image bytes, landmarks, names or device IDs.
  window.PoseCoach={reset,display,invalid,get lastUpdate(){return lastUpdate;},diagnostics:()=>({generation,active,lastUpdate,poseError,maskError,person:{...PosePersonEngine.diagnostics},state:hud.dataset.state,capability:evidence.state,transitions:evidence.transitions.slice()}),privateReplay};
  chrome();
})();
