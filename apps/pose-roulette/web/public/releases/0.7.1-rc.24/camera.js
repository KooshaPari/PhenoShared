/* Pose Roulette 0.7.1-rc.24 — camera, progress gating and reference-only compositing.
 * Original still/system-camera blobs are NEVER re-encoded or drawn into a canvas.
 * Only the explicitly accepted video-frame fallback is encoded as JPEG.
 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('cameraDialog'), video = $('cameraVideo'), overlay = $('poseOverlay');
  if (!dialog || !video || !overlay) return;
  const S = { pose:null, source:null, guide:null, edges:null, cutout:null, outline:null,
    stream:null, track:null, ic:null, photoCaps:null, facing:'environment', device:'',
    generation:0, sourceVersion:0, guideVersion:0, active:false, busy:false, counting:false,
    shot:null, shotURL:null, shotOffered:false, x:0,y:0,scale:1,angle:0,mirror:false,
    startPromise:null, wake:null, pointers:new Map(), baseMask:null, mask:null, maskRevision:0, maskVersion:0, maskBusy:false, outsideKey:null, drawPending:false, spin:null, recap:null, recapURL:null, recapVersion:0, recapBusy:false, recapOffered:false, templatePack:null, templateURLs:[], templateBusy:false, templateOffered:false, coachColor:'#8d8896', coachState:'wait', guideBypassed:false, adaptX:1, adaptY:1, adaptPressure:0, registration:null, autoAlign:true, guideLoadError:null, tps:null, tpsVersion:0, tpsError:null };
  const systemInput = document.createElement('input');
  Object.assign(systemInput,{type:'file',accept:'image/*',hidden:true,id:'systemCameraInput'});
  systemInput.setAttribute('capture','environment'); document.body.append(systemInput);
  const guideGate=document.createElement('div');guideGate.id='guidePrepGate';guideGate.className='guide-prep-gate';guideGate.hidden=true;
  guideGate.innerHTML='<div class="guide-prep-card"><div class="guide-prep-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><small>POSE GUIDE</small><h3 id="guidePrepTitle">Preparing your guide…</h3><div class="guide-prep-meter"><progress id="guidePrepProgress" max="100" value="0"></progress><strong id="guidePrepPct">0%</strong></div><p id="guidePrepStage" role="status">Starting local processing…</p><div class="guide-prep-meta"><span id="guidePrepEta">Estimating…</span><span id="guidePrepQueue"></span></div><div class="guide-prep-actions"><button type="button" id="guidePrepRetry" class="camera-pill" hidden>Retry guide</button><button type="button" id="guidePrepBypass" class="camera-pill">Continue without guide</button><button type="button" id="guidePrepSystem" class="camera-pill">System camera</button></div></div>';
  $('cameraFrame').append(guideGate);
  const prepText=ms=>ms<1500?'~1 sec':ms<60000?`~${Math.max(2,Math.round(ms/1000))} sec`:`~${Math.ceil(ms/60000)} min`;
  function setGuideGate(prep){
    if(!S.active||S.guideBypassed||(prep?.ready&&S.baseMask&&!S.guideLoadError)){guideGate.hidden=true;return;}
    guideGate.hidden=false;
    const p=window.PoseDeck?.get(S.pose?.id),v=p?window.PosePreparation?.statusOf?.(p)||prep:prep;
    $('guidePrepProgress').removeAttribute('value');
    $('guidePrepProgress').setAttribute('aria-label','Guide preparation; percentage not measurable inside this step');
    const failed=!!S.guideLoadError||['error','cancelled'].includes(prep?.status)||['error','cancelled'].includes(v?.status);
    $('guidePrepPct').textContent=failed?'Stopped':v?.paused?'Paused':'Working';
    const overBudget=v?.job?.overBudget||/longer than usual/.test(v?.stage||'');
    $('guidePrepTitle').textContent=overBudget?'Taking longer than usual':failed?'Guide needs attention':v?.paused?'Preparation paused':'Preparing your pose guide…';
    $('guidePrepStage').textContent=S.guideLoadError||((prep?.ready&&!S.baseMask)?'Loading saved cutout · no model inference':v?.stage||'Queued for local processing');
    const eta=v?.etaRange;
    $('guidePrepEta').textContent=eta?`ETA ${prepText(eta.low)}–${prepText(eta.high)}`:
      failed?'Retry or continue without guide':v?.elapsedMs!=null?`${Math.round(v.elapsedMs/1000)}s elapsed · time remaining unavailable`:'Time remaining unavailable';
    $('guidePrepQueue').textContent=v?.queuePosition?`Queue #${v.queuePosition}`:v?.active?'On this device':'';
    $('guidePrepRetry').hidden=!failed&&!overBudget;

  }
  window.addEventListener('pose-preparation-progress',e=>{if(e.detail?.id===S.pose?.id)setGuideGate(e.detail);});
  $('guidePrepRetry').addEventListener('click',()=>{const p=window.PoseDeck?.get(S.pose?.id);if(p){S.guideBypassed=false;S.guideLoadError=null;PosePreparation.retry(p.id);setGuideGate(p.prep);}});
  $('guidePrepBypass').addEventListener('click',()=>{S.guideBypassed=true;guideGate.hidden=true;status('Guide bypassed for this shot. The clean camera remains available.');});
  $('guidePrepSystem').addEventListener('click',()=>systemCamera());
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const timeout=(p,ms,label)=>{let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(new Error(label)),ms);})]).finally(()=>clearTimeout(t));};
  const message=(text,resume=false)=>{$('cameraMessage').textContent=text;$('cameraCover').hidden=false;$('resumeCamera').hidden=!resume;};
  const status=text=>$('guideStatus').textContent=text;
  function updateGuideControls(){
    const waiting=!S.source;
    $('buildGuide').disabled=waiting||S.maskBusy;
    $('editMask').disabled=waiting;
    $('editorAI').disabled=waiting||S.maskBusy;
    const hint=waiting?'The reference image is still loading. Wait for the guide or use Continue without guide.':'';
    $('buildGuide').title=hint;$('editMask').title=hint;
  }
  const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const blobFromCanvas=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('Unable to encode this frame.')),'image/jpeg',.98));
  function cleanShot(){cleanRecap();if(S.shotURL)URL.revokeObjectURL(S.shotURL);S.shotURL=null;S.shot=null;S.shotOffered=false;$('shotPreview').removeAttribute('src');$('downloadShot').removeAttribute('href');}
  function canDiscard(){if(S.recapBusy&&!confirm('Cancel the video export and leave this shot?'))return false;const unsaved=(S.shot&&!S.shotOffered)||(S.recap&&!S.recapOffered);return !unsaved||confirm('The photo or recap has not been offered for saving. Discard unsaved files?');}
  function stopStream(){
    S.generation++; S.counting=false; S.busy=false; $('cameraCountdown').hidden=true;
    $('cameraShutter').classList.remove('counting');$('cameraShutter').disabled=true;
    if(S.stream)S.stream.getTracks().forEach(t=>t.stop());
    S.stream=null;S.track=null;S.ic=null;S.photoCaps=null;video.srcObject=null;$('cameraLive').hidden=true;window.dispatchEvent(new Event('pose-camera-status'));
    if(S.wake){S.wake.release().catch(()=>{});S.wake=null;}
  }
  function friendlyError(e){
    const n=e?.name;
    if(n==='NotAllowedError'||n==='SecurityError') return 'Camera access was blocked. Open this HTTPS website in Safari or Chrome, allow Camera access in site settings, then tap Resume. System camera is another option.';
    if(n==='NotFoundError'||n==='OverconstrainedError')return 'That camera is unavailable. Try another lens or System camera.';
    if(n==='NotReadableError'||n==='AbortError')return 'The camera is busy or was interrupted. Close other camera apps, then tap Resume.';
    return (e?.message||'The live camera could not start.')+' Try Resume or System camera.';
  }
  function frameLayout(){
    if(!S.active)return;
    const well=$('cameraWell'), w=well.clientWidth,h=well.clientHeight;
    const ratio=(video.videoWidth&&video.videoHeight)?video.videoWidth/video.videoHeight:3/4;
    const fw=Math.min(w,h*ratio),fh=fw/ratio, frame=$('cameraFrame');
    frame.style.width=fw+'px';frame.style.height=fh+'px';
    const dpr=Math.min(window.devicePixelRatio||1,2);
    overlay.width=Math.max(1,Math.round(fw*dpr));overlay.height=Math.max(1,Math.round(fh*dpr));
    drawGuide();
  }
  function resetGuide(){S.registration=null;S.tps=null;S.tpsVersion++;S.x=0;S.y=0;S.scale=1;S.angle=0;$('guideScale').value=100;$('guideAngle').value=0;drawGuide();}
  function edgeGuide(source){
    const max=760,k=Math.min(1,max/Math.max(source.width,source.height));
    const w=Math.max(2,Math.round(source.width*k)),h=Math.max(2,Math.round(source.height*k));
    const c=makeCanvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,w,h);
    const im=ctx.getImageData(0,0,w,h),gray=new Float32Array(w*h),out=ctx.createImageData(w,h);
    for(let i=0;i<gray.length;i++)gray[i]=.2126*im.data[i*4]+.7152*im.data[i*4+1]+.0722*im.data[i*4+2];
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x, gx=-gray[i-w-1]+gray[i-w+1]-2*gray[i-1]+2*gray[i+1]-gray[i+w-1]+gray[i+w+1];
      const gy=-gray[i-w-1]-2*gray[i-w]-gray[i-w+1]+gray[i+w-1]+2*gray[i+w]+gray[i+w+1];
      const a=clamp((Math.hypot(gx,gy)-80)*1.4,0,255);const j=i*4;
      out.data[j]=255;out.data[j+1]=237;out.data[j+2]=180;out.data[j+3]=a;
    }ctx.putImageData(out,0,0);return c;
  }
  function drawGuide(){
    if(S.drawPending)return;S.drawPending=true;
    requestAnimationFrame(()=>{S.drawPending=false;paintGuide();});
  }
  function guideMatrix(){
    if(S.registration?.valid){
      let m=S.registration.matrix;
      if(S.adaptX!==1||S.adaptY!==1){
        const ax=clamp(S.adaptX||1,.90,1.10),ay=clamp(S.adaptY||1,.90,1.10);
        const adapt=[ax,0,0,ay,.5*(1-ax),.5*(1-ay)];
        m=PoseRegistration.compose(m,adapt);
      }
      return m;
    }
    const fw=overlay.width,fh=overlay.height,sw=S.source.width,sh=S.source.height;
    const k=Math.min(fw/sw,fh/sh)*S.scale,r=S.angle*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r),flip=S.mirror?-1:1;
    const a=cs*sw*k*flip/fw,b=sn*sw*k*flip/fh,c=-sn*sh*k/fw,d=cs*sh*k/fh;
    return [a,b,c,d,.5+S.x-(a+c)/2,.5+S.y-(b+d)/2];
  }
  function tpsCanvasToDataURL(canvas){
    const c=makeCanvas(canvas.width,canvas.height),ctx=c.getContext('2d');ctx.drawImage(canvas,0,0);return c.toDataURL('image/png');
  }
  async function buildTPSWarp(spec){
    const version=++S.tpsVersion;
    if(!spec?.valid||!S.source||!S.mask||!window.PoseTPS){S.tps=null;S.tpsError=null;drawGuide();return;}
    const w=overlay.width,h=overlay.height;
    if(w<2||h<2)return;
    const src=spec.src.map(p=>[p[0]*S.source.width,p[1]*S.source.height]);
    const dst=spec.dst.map(p=>[p[0]*w,p[1]*h]);
    try{
      // Zero-dependency third-party TPS renderer. This is an optional display
      // refinement; rigid registration remains the fallback and canonical truth.
      const jobs=[PoseTPS.render(S.mask,src,dst,w,h,{cols:9,rows:13,marginX:.16,marginY:.12,rigidMatrix:spec.rigidMatrix})];
      if(S.cutout)jobs.push(PoseTPS.render(S.cutout,src,dst,w,h,{cols:9,rows:13,marginX:.16,marginY:.12,rigidMatrix:spec.rigidMatrix}));
      else jobs.push(Promise.resolve(null));
      if(S.outline)jobs.push(PoseTPS.render(S.outline,src,dst,w,h,{cols:9,rows:13,marginX:.16,marginY:.12,rigidMatrix:spec.rigidMatrix}));
      else jobs.push(Promise.resolve(null));
      const [mask,cutout,outline]=await Promise.all(jobs);
      if(version!==S.tpsVersion||!S.active)return;
      S.tps={mask,cutout,outline,pressure:spec.pressure||0,at:performance.now(),width:w,height:h};S.tpsError=null;S.outsideKey=null;drawGuide();
    }catch(e){if(version===S.tpsVersion){S.tps=null;S.tpsError=e?.message||String(e);drawGuide();}}
  }
  function paintGuide(){
    const c=overlay.getContext('2d');c.clearRect(0,0,overlay.width,overlay.height);
    const outside=$('outsideGuide'),mode=$('guideMode').value,focus=mode==='outline'||mode==='cutout';
    // No ghost-photo substitution for an unfinished cutout. Only an explicitly
    // selected Whole reference mode may display the original reference.
    if(!S.source||mode==='off'||S.guideBypassed||(focus&&!S.mask)){outside.hidden=true;return;}
    const im=S.guide||(mode==='ghost'?S.source:null);if(!im){outside.hidden=true;return;}
    const w=overlay.width,h=overlay.height,m=guideMatrix(),tps=S.tps&&S.tps.width===w&&S.tps.height===h?S.tps:null;
    const layer=(ctx,image)=>{ctx.save();ctx.transform(w*m[0],h*m[1],w*m[2],h*m[3],w*m[4],h*m[5]);ctx.drawImage(image,0,0,1,1);ctx.restore();};
    if(S.mask&&focus){
      outside.hidden=false;outside.style.background='rgba(0,0,0,'+(Number($('outsideDim').value)/100)+')';
      const blur='blur('+Number($('outsideBlur').value)+'px)';outside.style.backdropFilter=blur;outside.style.webkitBackdropFilter=blur;
      const key=tps?['tps',w,h,S.tpsVersion].join(':'):[w,h,...m.map(v=>v.toFixed(5)),S.maskRevision].join(':');
      if(key!==S.outsideKey){S.outsideKey=key;const inverse=makeCanvas(w,h),ic=inverse.getContext('2d');ic.fillStyle='#fff';ic.fillRect(0,0,w,h);ic.globalCompositeOperation='destination-out';
        if(tps?.mask)ic.drawImage(tps.mask,0,0);else layer(ic,S.mask);
        const url='url("'+inverse.toDataURL('image/png')+'")';outside.style.maskImage=url;outside.style.webkitMaskImage=url;
      }
    }else outside.hidden=true;
    c.save();c.globalAlpha=Number($('guideOpacity').value)/100;
    if(tps&&focus){const warped=mode==='cutout'?tps.cutout:tps.outline;if(warped)c.drawImage(warped,0,0);else layer(c,im);}else layer(c,im);c.restore();
    if(S.mask&&focus&&S.coachColor&&S.outline){
      const edgeSource=tps?.outline||S.outline,edge=makeCanvas(edgeSource.width,edgeSource.height),ec=edge.getContext('2d');ec.drawImage(edgeSource,0,0);ec.globalCompositeOperation='source-in';ec.fillStyle=S.coachColor;ec.fillRect(0,0,edge.width,edge.height);
      c.save();c.globalAlpha=.88;if(tps)c.drawImage(edge,0,0);else layer(c,edge);c.restore();
    }
  }
  function freezeRegistration(){
    const m=S.registration?.matrix;
    if(m&&S.source&&overlay.width&&overlay.height){
      const fw=overlay.width,fh=overlay.height,sw=S.source.width,sh=S.source.height,mirrored=(m[0]*m[3]-m[1]*m[2])<0;
      const k=Math.hypot(m[0]*fw,m[1]*fh)/sw;
      S.scale=k/Math.min(fw/sw,fh/sh);S.angle=Math.atan2(m[1]*fh*(mirrored?-1:1),m[0]*fw*(mirrored?-1:1))*180/Math.PI;S.mirror=mirrored;
      const center=PoseRegistration.apply(m,{x:.5,y:.5});S.x=center.x-.5;S.y=center.y-.5;
      $('guideScale').value=S.scale*100;$('guideAngle').value=S.angle;
    }
    S.registration=null;S.tps=null;S.tpsVersion++;S.autoAlign=false;$('autoAlignGuide').setAttribute('aria-pressed','false');
  }
  function processMask(){
    if(!S.baseMask||!S.source)return;
    const result=PoseMasks.guides(S.source,S.baseMask,{threshold:Number($('maskThreshold').value)/100,softness:Number($('maskSoftness').value)/100,internal:$('internalLines').checked,lineWidth:Math.max(2,Math.max(S.source.width,S.source.height)/350)});
    Object.assign(S,result);S.maskRevision++;S.outsideKey=null;
    return result;
  }
  async function persistMask(mask=S.baseMask){
    if(!S.pose||!mask)return false;
    const pose=S.pose,baseMask=S.baseMask,id=pose.id,generation=S.generation,
      sourceVersion=S.sourceVersion,maskVersion=S.maskVersion;
    const current=()=>S.active&&S.pose===pose&&S.baseMask===baseMask&&S.generation===generation&&
      S.sourceVersion===sourceVersion&&S.maskVersion===maskVersion;
    const blob=await PoseMasks.serialize(mask);
    if(!current())return false;
    // The listener owns validation and canonical persistence. Its acknowledgement
    // distinguishes a usable replacement from a dispatched, unvalidated candidate.
    const detail={id,blob,completion:null};
    window.dispatchEvent(new CustomEvent('pose-mask-updated',{detail}));
    if(!detail.completion)throw Error('Guide validation is unavailable. Keep this edit and retry.');
    const result=await detail.completion;
    if(!current()||!result?.applied)return false;
    S.maskPersistenceWarning=result.warning||null;
    return true;
  }
  function changeGuide(){
    S.guideVersion++;const mode=$('guideMode').value;
    if(!S.source)return;
    if(mode==='off'){S.guide=null;status('Guide hidden. The clean photo is always guide-free.');drawGuide();return;}
    if(mode==='ghost'){S.guide=S.source;status('Whole reference, including its background. Drag and pinch to align.');drawGuide();return;}
    if(mode==='edges'){S.edges ||= edgeGuide(S.source);S.guide=S.edges;status('Photo edges include the background; use Focus outline for a subject-only guide.');drawGuide();return;}
    if(S.mask){S.guide=S[mode];status('Drag / pinch to fit. Dim and blur affect only the area outside the silhouette. Check the mask before shooting.');drawGuide();return;}
    S.guide=S.source;status('No cutout yet. Build the local AI guide, or Edit mask to trace by hand. Showing the whole reference for now.');drawGuide();
  }
  async function buildMask(inEditor=false){
    if(inEditor&&E.saving)return;
    if(!S.source){
      const text='Reference image still loading. Guide generation and mask editing will be available after it loads.';
      status(text);if(inEditor)$('editorStatus').textContent=text;
      updateGuideControls();return;
    }
    if(S.maskBusy){status('AI guide generation is already running. Wait or cancel it before trying again.');return;}
    const sv=S.sourceVersion,version=++S.maskVersion;S.maskBusy=true;
    updateGuideControls();$('cancelMaskBuild').hidden=false;
    const report=t=>{status(t);if(inEditor)$('editorStatus').textContent=t;};
    try{
      const mask=await PoseMasks.infer(S.source,inEditor?E.crop:null,$('maskQuality').value,report,{owner:'camera'});
      if(version!==S.maskVersion||sv!==S.sourceVersion||!S.active)return;
      if(inEditor){pushUndo();E.mask=mask;renderEditor();$('editorStatus').textContent='AI draft ready. Brush in missing hands, erase background, then Use this guide.';}
      else{S.baseMask=mask;const result=processMask();changeGuide();await persistMask();if(result.coverage<.005||result.coverage>.96)status('The model could not isolate a clear person. Open Edit mask and crop around the subject, or trace it.');}
    }catch(e){if(version===S.maskVersion){report('AI guide not ready: '+e.message+' Edit mask lets you crop, brush or trace without AI.');}}
    finally{if(version===S.maskVersion){S.maskBusy=false;updateGuideControls();$('cancelMaskBuild').hidden=true;}}
  }
  function cancelMask(){const owned=S.maskBusy;S.maskVersion++;S.maskBusy=false;if(owned)PoseMasks.cancel('camera');updateGuideControls();$('cancelMaskBuild').hidden=true;}
  const E={mask:null,undo:[],points:[],crop:null,drag:null,previous:null,saving:false};
  function pushUndo(){if(!E.mask)return;E.undo.push(E.mask.getContext('2d').getImageData(0,0,E.mask.width,E.mask.height));if(E.undo.length>6)E.undo.shift();$('editorUndo').disabled=!E.undo.length;}
  function editPoint(e){const r=$('maskEditorCanvas').getBoundingClientRect();return{x:clamp((e.clientX-r.left)/r.width,0,1)*E.mask.width,y:clamp((e.clientY-r.top)/r.height,0,1)*E.mask.height};}
  function editorLayout(){
    if($('maskEditor').hidden||!S.source)return;
    const stage=$('maskEditorStage'),c=$('maskEditorCanvas'),k=Math.min(stage.clientWidth/S.source.width,stage.clientHeight/S.source.height);
    c.style.width=Math.max(1,S.source.width*k)+'px';c.style.height=Math.max(1,S.source.height*k)+'px';
  }
  function renderEditor(){
    if(!E.mask||!S.source)return;
    const c=$('maskEditorCanvas'),ctx=c.getContext('2d');c.width=S.source.width;c.height=S.source.height;
    ctx.drawImage(S.source,0,0);
    const tint=makeCanvas(c.width,c.height),tc=tint.getContext('2d');tc.fillStyle='rgba(0,0,0,.5)';tc.fillRect(0,0,c.width,c.height);tc.globalCompositeOperation='destination-out';tc.drawImage(E.mask,0,0);ctx.drawImage(tint,0,0);
    tc.globalCompositeOperation='source-over';tc.clearRect(0,0,c.width,c.height);tc.drawImage(E.mask,0,0);tc.globalCompositeOperation='source-in';tc.fillStyle='rgba(224,148,255,.24)';tc.fillRect(0,0,c.width,c.height);ctx.drawImage(tint,0,0);
    const unit=Math.max(c.width,c.height)/400;ctx.lineWidth=2*unit;ctx.strokeStyle='#f0c4ff';
    if(E.points.length){ctx.beginPath();E.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();for(const p of E.points){ctx.beginPath();ctx.arc(p.x,p.y,3*unit,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();}}
    if(E.crop){ctx.strokeStyle='#ffc27b';ctx.setLineDash([5*unit,3*unit]);ctx.strokeRect(E.crop.x,E.crop.y,E.crop.w,E.crop.h);ctx.setLineDash([]);}
    editorLayout();
  }
  function openEditor(){
    if(!S.source){status('Reference image still loading. Edit / trace mask will be available after it loads.');updateGuideControls();return;}cancelMask();
    E.mask=makeCanvas(S.source.width,S.source.height);if(S.baseMask)E.mask.getContext('2d').drawImage(S.baseMask,0,0);
    E.undo=[];E.points=[];E.crop=null;E.drag=null;E.previous=null;E.saving=false;$('applyMask').disabled=false;
    $('editorUndo').disabled=true;$('editorTool').value=S.baseMask?'add':'polygon';$('maskEditor').hidden=false;
    $('editorStatus').textContent=S.baseMask?'Purple is included. Brush missing fingers or clothing in; erase the rest.':'Build AI after cropping around the person, or tap around a silhouette and Close trace. No download is needed for manual tracing.';
    renderEditor();$('closeMaskEditor').focus();
  }
  function closeEditor(){cancelMask();$('maskEditor').hidden=true;E.mask=null;E.undo=[];E.points=[];$('editMask').focus();}
  async function applyEditor(){
    if(!E.mask||E.saving)return;cancelMask();
    const draft=E.mask,version=S.maskVersion;E.saving=true;$('applyMask').disabled=true;
    $('editorStatus').textContent='Validating corrected guide and saving it…';
    try{
      if(!await persistMask(draft)){
        if(E.mask===draft&&S.maskVersion===version)$('editorStatus').textContent='This edit was superseded. Your draft is still here; retry to use it.';
        return;
      }
      if(E.mask!==draft||S.maskVersion!==version)return;
      S.baseMask=draft;processMask();if(['ghost','edges','off'].includes($('guideMode').value))$('guideMode').value='outline';
      const warning=S.maskPersistenceWarning;closeEditor();changeGuide();
      if(warning)status(warning);
    }catch(error){
      if(E.mask===draft&&S.maskVersion===version)$('editorStatus').textContent='Guide was not saved: '+error.message+' Your draft is still here. Correct it or retry.';
    }finally{
      if(E.mask===draft){E.saving=false;$('applyMask').disabled=false;}
    }
  }
  function paintBrush(p){
    const ctx=E.mask.getContext('2d'),tool=$('editorTool').value,r=Number($('editorBrush').value)/100*Math.max(E.mask.width,E.mask.height)/2;
    ctx.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';ctx.fillStyle=ctx.strokeStyle='#fff';ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=r*2;
    if(E.previous){ctx.beginPath();ctx.moveTo(E.previous.x,E.previous.y);ctx.lineTo(p.x,p.y);ctx.stroke();}
    ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';E.previous=p;renderEditor();
  }
  $('maskEditorCanvas').addEventListener('pointerdown',e=>{
    if(!E.mask||E.saving||S.maskBusy)return;e.preventDefault();const c=$('maskEditorCanvas'),p=editPoint(e),tool=$('editorTool').value;c.setPointerCapture(e.pointerId);E.drag=p;
    if(tool==='polygon'){E.points.push(p);$('editorUndo').disabled=false;renderEditor();return;}
    if(tool==='keep'){pushUndo();if(!PoseMasks.keepComponent(E.mask,p.x,p.y))$('editorStatus').textContent='Tap inside an included silhouette.';else $('editorStatus').textContent='Kept the connected silhouette you tapped. Detached pieces can be restored with the brush or Undo.';renderEditor();return;}
    if(tool==='crop'){E.crop={x:p.x,y:p.y,w:1,h:1};renderEditor();return;}
    pushUndo();E.previous=null;paintBrush(p);
  });
  $('maskEditorCanvas').addEventListener('pointermove',e=>{
    if(!E.drag||E.saving||S.maskBusy)return;const p=editPoint(e),tool=$('editorTool').value;
    if(tool==='crop'){E.crop={x:Math.min(E.drag.x,p.x),y:Math.min(E.drag.y,p.y),w:Math.abs(p.x-E.drag.x),h:Math.abs(p.y-E.drag.y)};renderEditor();}
    else if(tool==='add'||tool==='erase')paintBrush(p);
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>$('maskEditorCanvas').addEventListener(type,()=>{E.drag=null;E.previous=null;if(E.crop&&(E.crop.w<20||E.crop.h<20))E.crop=null;}));
  $('editorFinishTrace').addEventListener('click',()=>{
    if(E.saving)return;
    if(!E.mask||E.points.length<3){$('editorStatus').textContent='Tap at least 3 points around the silhouette first.';return;}
    pushUndo();const c=E.mask.getContext('2d');c.fillStyle='#fff';c.beginPath();E.points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fill();E.points=[];renderEditor();$('editorStatus').textContent='Trace added. Erase holes between arms and body, then Use this guide.';
  });
  $('editorUndo').addEventListener('click',()=>{if(E.saving)return;if(E.points.length){E.points.pop();renderEditor();return;}if(E.mask&&E.undo.length){E.mask.getContext('2d').putImageData(E.undo.pop(),0,0);$('editorUndo').disabled=!E.undo.length;renderEditor();}});
  $('editorClear').addEventListener('click',()=>{if(!E.mask||E.saving)return;pushUndo();E.mask.getContext('2d').clearRect(0,0,E.mask.width,E.mask.height);E.points=[];renderEditor();});
  $('editorTool').addEventListener('change',()=>{E.drag=null;E.previous=null;$('editorStatus').textContent={add:'Paint missing hands, hair or clothing into the silhouette.',erase:'Erase background and gaps between limbs.',polygon:'Tap around the outline; Close trace fills it. Brush afterward for detail.',crop:'Drag a box around the person, then run AI again. This crops the model input, not your saved photo.',keep:'Tap an included connected silhouette. Other disconnected regions will be removed; Undo restores them.'}[$('editorTool').value];});
  $('editMask').addEventListener('click',openEditor);$('closeMaskEditor').addEventListener('click',closeEditor);$('applyMask').addEventListener('click',applyEditor);
  $('editorAI').addEventListener('click',()=>buildMask(true));$('buildGuide').addEventListener('click',()=>buildMask(false));$('cancelMaskBuild').addEventListener('click',()=>{cancelMask();status('AI cancelled. Your existing guide is unchanged.');});
  $('editorCancelAI').addEventListener('click',()=>{cancelMask();$('editorStatus').textContent='AI cancelled. You can continue editing by hand.';});
  ['maskThreshold','maskSoftness','internalLines'].forEach(id=>$(id).addEventListener('change',()=>{processMask();changeGuide();}));
  ['outsideDim','outsideBlur'].forEach(id=>$(id).addEventListener('input',drawGuide));
  new ResizeObserver(editorLayout).observe($('maskEditorStage'));
  function cleanTemplatePack(){
    S.templateVersion=(S.templateVersion||0)+1;PoseRecap.cancel();S.templateBusy=false;S.templatePack=null;S.templateOffered=false;
    for(const url of S.templateURLs)URL.revokeObjectURL(url);S.templateURLs=[];
    $('templatePackActions').hidden=true;$('templatePackDownloads').replaceChildren();$('makeTemplatePack').disabled=!S.spin||!PoseRecap.supported();$('cancelTemplatePack').hidden=true;
    $('templatePackStatus').textContent='Not built yet.';
  }
  function cleanRecap(){
    cleanTemplatePack();PoseRecap.cancel();S.recapVersion++;S.recapBusy=false;if(S.recapURL)URL.revokeObjectURL(S.recapURL);S.recapURL=null;S.recap=null;S.recapOffered=false;
    $('recapPreview').pause();$('recapPreview').removeAttribute('src');$('recapPreview').hidden=true;$('recapActions').hidden=true;$('makeRecap').disabled=false;$('cancelRecap').hidden=true;
  }
  function setupRecap(){
    cleanRecap();const spin=S.spin;
    $('makeRecap').disabled=!spin||!PoseRecap.supported();$('makeTemplatePack').disabled=!spin||!PoseRecap.supported();
    $('recapStatus').textContent=!spin?'This reference was not selected by the latest spin. Spin a pose to make a recap.':!PoseRecap.supported()?'Video export is unavailable in this browser. The original photo is unaffected.':'Choose your edit. Actual spin → selected reference → clean original. 8.2 seconds, optional original beat / FX. MP4 when supported; otherwise WebM.';
  }
  async function makeRecap(){
    if(!S.shot||!S.pose||!S.spin||S.recapBusy)return;const version=++S.recapVersion,shot=S.shot;
    S.recapBusy=true;$('makeRecap').disabled=true;$('cancelRecap').hidden=false;
    try{
      const result=await PoseRecap.create({spin:S.spin,photo:shot,reference:S.pose.blob,referencePrepared:window.PoseDeck?.get(S.pose.id)?.prep,options:{style:document.querySelector('.recap-style[aria-pressed="true"]')?.dataset.style||'snap',quality:$('recapQuality').value,sound:$('recapSound').checked,reducedMotion:$('recapReducedMotion').checked,caption:$('recapCaption').value.trim()},progress:t=>{if(version===S.recapVersion)$('recapStatus').textContent=t;}});
      if(version!==S.recapVersion||S.shot!==shot)return;
      S.recap=result;if(S.recapURL)URL.revokeObjectURL(S.recapURL);S.recapURL=URL.createObjectURL(result.blob);S.recapOffered=false;
      $('recapPreview').src=S.recapURL;$('recapPreview').muted=!result.sound;$('recapPreview').hidden=false;$('recapActions').hidden=false;$('downloadRecap').href=S.recapURL;$('downloadRecap').download=result.name;
      $('recapStatus').textContent='Ready · '+result.width+' × '+result.height+' · '+(result.blob.size/1048576).toFixed(1)+' MB · '+(result.type.includes('mp4')?'MP4':'WebM')+(result.sound?' · original sound':' · silent')+'. Save this separately. Your original photo has not been changed.'+(result.warning?' '+result.warning:'');
    }catch(e){if(version===S.recapVersion)$('recapStatus').textContent=e.message;}
    finally{if(version===S.recapVersion){S.recapBusy=false;$('makeRecap').disabled=false;$('cancelRecap').hidden=true;}}
  }
  $('makeRecap').addEventListener('click',makeRecap);$('cancelRecap').addEventListener('click',()=>PoseRecap.cancel());
  $('downloadRecap').addEventListener('click',()=>{S.recapOffered=true;});
  $('shareRecap').addEventListener('click',async()=>{
    if(!S.recap)return;const file=new File([S.recap.blob],S.recap.name,{type:S.recap.blob.type});
    if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Pose Roulette recap'});S.recapOffered=true;}catch(e){if(e.name!=='AbortError')$('recapStatus').textContent='Share failed. Use Download video instead.';}}
    else{$('recapStatus').textContent='File sharing is unavailable for this video type. Use Download video.';$('downloadRecap').focus();}
  });


  function extFor(blob,fallback='jpg'){
    const t=(blob?.type||'').toLowerCase();return t.includes('png')?'png':t.includes('webp')?'webp':t.includes('heic')||t.includes('heif')?'heic':t.includes('mp4')?'mp4':t.includes('webm')?'webm':fallback;
  }
  async function templateManifest(files,meta,owns=()=>true){
    const entries=[];
    for(const item of files){
      if(!owns())return null;
      let sha256=null;
      if(globalThis.crypto?.subtle){
        const bytes=await timeout(item.blob.arrayBuffer(),10000,'Reading exported file timed out. Your original is safe; retry the pack.');
        if(!owns())return null;
        const digest=await timeout(globalThis.crypto.subtle.digest('SHA-256',bytes),10000,'Checking exported file timed out. Your original is safe; retry the pack.');
        if(!owns())return null;
        sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      }
      entries.push({name:item.name,type:item.type||item.blob.type||'application/octet-stream',bytes:item.blob.size,sha256,
        ...(item.clip?{clip:item.clip}:{}),...(item.original?{original:true}:{})});
    }
    return {format:'pose-roulette-template-pack',version:1,...meta,order:entries.map(x=>x.name),files:entries,
      integrity:entries.every(x=>x.sha256)?'sha256':'unavailable',
      notes:'Silent clips. Choose licensed music/template inside Instagram or Edits. Original image bytes are unchanged. Checksums describe each media file; the manifest does not hash itself.'};
  }
  async function makeTemplatePack(){
    if(!S.shot||!S.pose||!S.spin||S.templateBusy||S.recapBusy)return;
    const version=S.templateVersion=(S.templateVersion||0)+1,shot=S.shot,pose=S.pose,spin=S.spin,style=document.querySelector('.recap-style[aria-pressed="true"]')?.dataset.style||'snap';
    const owns=()=>S.templateVersion===version&&S.templateBusy&&S.shot===shot&&S.pose===pose&&S.spin===spin;
    S.templateBusy=true;S.templateOffered=false;$('makeTemplatePack').disabled=true;$('cancelTemplatePack').hidden=false;$('templatePackActions').hidden=true;
    for(const url of S.templateURLs)URL.revokeObjectURL(url);S.templateURLs=[];$('templatePackDownloads').replaceChildren();
    const common={spin,photo:shot,reference:pose.blob,referencePrepared:window.PoseDeck?.get(pose.id)?.prep};
    const opts={style,quality:'720',sound:false,reducedMotion:$('recapReducedMotion').checked,caption:$('recapCaption').value.trim()};
    try{
      const clips=[];
      for(const seg of [
        {start:0,end:3150,label:'1 / spin',fileBase:'01-spin'},
        {start:3150,end:4450,label:'2 / selected pose',fileBase:'02-selected-pose'},
        {start:4450,end:8200,label:'3 / final photo',fileBase:'03-final-photo-hold'}]){
        if(!owns())return;
        const result=await PoseRecap.create({...common,options:{...opts,segment:seg},progress:t=>{if(owns())$('templatePackStatus').textContent=t;}});
        if(!owns())return;
        clips.push({blob:result.blob,name:result.name,type:result.blob.type,clip:{startMs:seg.start,endMs:seg.end,durationSeconds:result.duration,width:result.width,height:result.height,silent:!result.sound,renderedFrames:result.renderedFrames,warning:result.warning||null}});
      }
      if(!owns())return;
      const ref=pose.blob,refName='04-reference.'+extFor(ref),photoName='05-clean-original.'+extFor(shot);
      const files=[...clips,{blob:ref,name:refName,type:ref.type||'application/octet-stream',original:true},{blob:shot,name:photoName,type:shot.type||'application/octet-stream',original:true}];
      const prep=common.referencePrepared;
      if(prep?.cutout instanceof Blob)files.push({blob:prep.cutout,name:'06-subject-cutout.'+extFor(prep.cutout,'png'),type:prep.cutout.type||'image/png'});
      $('templatePackStatus').textContent='Checking exported files…';
      const manifest=await templateManifest(files,{appVersion:document.querySelector('meta[name="app-version"]')?.content||'unknown',createdAt:new Date().toISOString(),poseName:pose.name||'Pose',style},owns);
      if(!manifest||!owns())return;
      files.push({blob:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'}),name:'pose-template-pack.json',type:'application/json'});
      S.templatePack=files;
      for(const item of files){const url=URL.createObjectURL(item.blob);S.templateURLs.push(url);const a=document.createElement('a');a.className='camera-download';a.href=url;a.download=item.name;a.textContent='Save '+item.name;$('templatePackDownloads').appendChild(a);}
      $('templatePackActions').hidden=false;$('templatePackStatus').textContent=`Ready · ${files.length} files · 3 silent clips + reference + clean original${prep?.cutout instanceof Blob?' + cutout':''}. ${clips.some(x=>x.clip.warning)?'Some clips rendered slowly; see the manifest and check playback. ':''}Choose music/template inside Instagram / Edits.`;
    }catch(e){if(S.templateVersion===version)$('templatePackStatus').textContent=e.message||String(e);}
    finally{if(S.templateVersion===version){S.templateBusy=false;$('makeTemplatePack').disabled=!S.spin||!PoseRecap.supported();$('cancelTemplatePack').hidden=true;}}
  }
  $('makeTemplatePack').addEventListener('click',makeTemplatePack);
  $('cancelTemplatePack').addEventListener('click',()=>{S.templateVersion=(S.templateVersion||0)+1;S.templateBusy=false;PoseRecap.cancel();$('makeTemplatePack').disabled=!S.spin||!PoseRecap.supported();$('cancelTemplatePack').hidden=true;$('templatePackStatus').textContent='Template export cancelled. Retry when ready.';});
  $('shareTemplatePack').addEventListener('click',async()=>{
    if(!S.templatePack?.length)return;const files=S.templatePack.map(x=>new File([x.blob],x.name,{type:x.type||x.blob.type||'application/octet-stream'}));
    if(navigator.canShare?.({files})){
      try{await navigator.share({files,title:'Pose Roulette template clips',text:'Choose a template and licensed music inside Instagram / Edits.'});S.templateOffered=true;$('templatePackStatus').textContent='Share sheet opened. Choose Instagram / Edits if available, or save the files and import them there.';}
      catch(e){if(e.name!=='AbortError')$('templatePackStatus').textContent='Multi-file sharing failed. Save the clips individually below and import them into Instagram / Edits.';}
    }else $('templatePackStatus').textContent='This browser cannot share all files together. Save the clips individually below and import them into Instagram / Edits.';
  });
  async function loadPose(){
    const canonical=window.PoseDeck?.get(S.pose?.id);
    if(canonical){S.pose={...S.pose,blob:canonical.blob,mask:canonical.mask,prep:canonical.prep};}
    if(canonical?.prep?.ready){
      const version=++S.sourceVersion;
      const prepared=await PosePreparation.prime(canonical);
      if(version!==S.sourceVersion||!S.active)return;
      if(prepared){
        Object.assign(S,prepared);S.guideLoadError=null;S.baseMask=prepared.baseMask||prepared.mask;
        updateGuideControls();
        S.maskRevision++;S.outsideKey=null;resetGuide();
        S.mirror=$('mirrorBtn').getAttribute('aria-pressed')==='true';$('mirrorGuide').setAttribute('aria-pressed',String(S.mirror));
        changeGuide();guideGate.hidden=true;if(canonical.prep.warning)status(canonical.prep.warning);
        return;
      }
    }
    // Never display a translucent raw reference as though it were a finished guide.
    // If preprocessing is unfinished the live camera may start behind a blocking,
    // explicit progress surface; the guide appears only when a real mask is ready.
    cancelMask();++S.sourceVersion;S.guideVersion++;S.source=null;S.guide=null;S.edges=null;S.cutout=null;S.outline=null;S.baseMask=null;S.mask=null;S.outsideKey=null;
    updateGuideControls();
    overlay.getContext('2d').clearRect(0,0,overlay.width,overlay.height);$('outsideGuide').hidden=true;
    setGuideGate(canonical?.prep||S.pose?.prep||{});
    status('Preparing the selected pose guide locally. Camera capture is available only if you explicitly bypass the guide.');
  }

  // If the user outruns upload-time preprocessing, keep an honest loading
  // surface and explicit no-guide escape; hot-swap the fast guide the moment it becomes ready.
  // Do not interrupt an already aligned guide when the slower detail pass lands.
  window.addEventListener('pose-preparation',event=>{
    if(!S.active||event.detail?.id!==S.pose?.id)return;
    const detail=event.detail||{};setGuideGate(detail);
    if(detail.persistenceWarning)status(detail.persistenceWarning);
    if(!detail.ready||S.baseMask||!$('shotReview').hidden||!$('maskEditor').hidden)return;
    loadPose().then(()=>{guideGate.hidden=true;status('Guide ready. Background refinement may continue without blocking you.');}).catch(e=>{S.guideLoadError=e.message;setGuideGate({...detail,ready:false,status:'error',warning:e.message});});
  });

  async function refreshLenses(){
    try{
      const devices=await navigator.mediaDevices.enumerateDevices(),sel=$('cameraLens');sel.replaceChildren();
      devices.filter(d=>d.kind==='videoinput').forEach((d,i)=>{const o=document.createElement('option');o.value=d.deviceId;o.textContent=d.label||'Camera '+(i+1);sel.append(o);});
      if(S.track?.getSettings().deviceId)sel.value=S.track.getSettings().deviceId;
    }catch(_){}
  }
  async function startCamera(){
    stopStream(); const generation=S.generation; message('Starting your camera…',true);$('cameraQuality').textContent='Requesting the best available camera stream…';
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){message('Live camera needs an HTTPS website in Safari or Chrome, not an HTML file preview. System camera may still work.');return;}
    const constraint={width:{ideal:3840},height:{ideal:2880},frameRate:{ideal:30,max:30}};
    if(S.device)constraint.deviceId={exact:S.device};else constraint.facingMode={ideal:S.facing};
    let stream;
    try{
      try{stream=await navigator.mediaDevices.getUserMedia({video:constraint,audio:false});}
      catch(e){if(!['OverconstrainedError','NotFoundError'].includes(e.name)||S.device)throw e;stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:S.facing}},audio:false});}
      if(generation!==S.generation||!S.active){stream.getTracks().forEach(t=>t.stop());return;}
      S.stream=stream;S.track=stream.getVideoTracks()[0];video.srcObject=stream;
      await timeout(video.play(),12000,'Live preview did not start.');
      if(generation!==S.generation||!S.active)return;
      if(!video.videoWidth)await timeout(new Promise(r=>video.addEventListener('loadedmetadata',r,{once:true})),8000,'No video dimensions received.');
      const settings=S.track.getSettings();S.facing=settings.facingMode||S.facing;
      video.classList.toggle('selfie',S.facing==='user');frameLayout();
      const caps=S.track.getCapabilities?.()||{};
      if(typeof window.ImageCapture==='function'){try{S.ic=new ImageCapture(S.track);}catch(_){}}
      // Do not block the shutter waiting for optional or broken capability discovery.
      $('cameraQuality').textContent=(S.ic&&typeof S.ic.takePhoto==='function'?'Still-photo capture available':'Video-frame capture only')+' · preview '+video.videoWidth+' × '+video.videoHeight;
      if(S.ic?.getPhotoCapabilities)timeout(S.ic.getPhotoCapabilities(),4000,'Capabilities unavailable').then(c=>{if(generation!==S.generation)return;S.photoCaps=c;const w=c.imageWidth?.max,h=c.imageHeight?.max;if(w&&h)$('cameraQuality').textContent='Still capture requests up to '+w+' × '+h+' · actual size shown after capture';}).catch(()=>{});
      $('zoomField').hidden=!(caps.zoom&&caps.zoom.max>caps.zoom.min);
      if(caps.zoom){Object.assign($('cameraZoom'),{min:caps.zoom.min,max:caps.zoom.max,step:caps.zoom.step||.1,value:settings.zoom||caps.zoom.min});}
      $('torchToggle').hidden=!caps.torch;$('torchToggle').setAttribute('aria-pressed','false');
      $('cameraCover').hidden=true;$('cameraLive').hidden=false;$('cameraShutter').disabled=false;window.dispatchEvent(new Event('pose-camera-status'));
      S.track.addEventListener('ended',()=>{if(generation!==S.generation)return;stopStream();message('Camera paused. Tap Resume to continue.',true);});
      refreshLenses();
      if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{if(generation!==S.generation)w.release();else S.wake=w;}).catch(()=>{});
    }catch(e){if(stream&&stream!==S.stream)stream.getTracks().forEach(t=>t.stop());if(generation!==S.generation)return;stopStream();message(friendlyError(e),true);$('cameraQuality').textContent='Live camera unavailable · System camera remains available';}
  }
  async function openCamera({live=true}={}){
    if(S.active)return;S.active=true;S.guideBypassed=false;S.guideLoadError=null;S.source=S.guide=S.baseMask=S.mask=null;S.registration=null;S.tps=null;S.tpsVersion++;S.shotOffered=false;S.spin=PoseRecap.match(S.pose?.id);
    updateGuideControls();status('Loading the selected reference. Guide generation and mask editing will be available once it loads.');
    dialog.showModal();document.body.classList.add('modal-open');$('shotReview').hidden=true;
    frameLayout();setGuideGate(window.PoseDeck?.get(S.pose?.id)?.prep||S.pose?.prep||{});loadPose().catch(e=>{S.guideLoadError=e.message;status('Reference could not load: '+e.message);setGuideGate({status:'error',stage:'Guide load failed',warning:e.message});});if(live)startCamera();else message('Attach your original photo below. The camera has not been opened.',true);
  }
  function closeCamera(){if(!$('maskEditor').hidden){closeEditor();return;}if(!canDiscard())return;guideGate.hidden=true;dialog.close();}
  async function showShot(blob,kind,filename=''){
    if(!(blob instanceof Blob)||!blob.size)throw new Error('The camera returned an empty photo.');
    cleanShot();S.shot=blob;S.shotURL=URL.createObjectURL(blob);
    const ext=blob.type==='image/png'?'png':/hei[cf]/.test(blob.type)?'heic':blob.type==='image/webp'?'webp':'jpg';
    S.shotName=filename||'pose-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext;
    $('shotUnsupported').hidden=true;$('shotPreview').hidden=false;$('shotPreview').src=S.shotURL;
    $('downloadShot').href=S.shotURL;$('downloadShot').download=S.shotName;
    $('shotInfo').textContent=kind+' · '+(blob.size/1024/1024).toFixed(2)+' MB · original file, no pose overlay';
    $('shotSavedNote').textContent='Not saved to your photo library yet. Use Share / Save or Download before leaving.';
    $('shotReview').hidden=false;stopStream();setupRecap();PoseRecap.preparePhoto(blob).catch(()=>{});
    try{await $('shotPreview').decode();$('shotInfo').textContent=kind+' · '+$('shotPreview').naturalWidth+' × '+$('shotPreview').naturalHeight+' · '+(blob.size/1024/1024).toFixed(2)+' MB · no overlay';}
    catch(_){$('shotPreview').hidden=true;$('shotUnsupported').hidden=false;}
  }
  async function capture(){
    if(S.counting){S.counting=false;return;}
    if(S.maskBusy){status('Finish or cancel AI matting before capture. This avoids competing with photo processing.');return;}if(S.busy||!S.track||S.track.readyState!=='live')return;
    S.busy=true;const generation=S.generation;
    try{
      const seconds=Number($('cameraTimer').value);
      if(seconds){S.counting=true;$('cameraShutter').classList.add('counting');for(let n=seconds;n>0;n--){$('cameraCountdown').textContent=n;$('cameraCountdown').hidden=false;await delay(1000);if(!S.counting||generation!==S.generation)return;}S.counting=false;}
      $('cameraCountdown').hidden=true;$('cameraShutter').disabled=true;$('cameraShutter').classList.remove('counting');
      let blob=null,kind='Browser still photo';
      if(S.ic&&typeof S.ic.takePhoto==='function'){
        const c=S.photoCaps,opts={};if(c?.imageWidth?.max)opts.imageWidth=c.imageWidth.max;if(c?.imageHeight?.max)opts.imageHeight=c.imageHeight.max;
        try{blob=await timeout(S.ic.takePhoto(opts),20000,'Still-photo capture timed out.');}
        catch(e){
          if(generation!==S.generation)return;
          // Retry default only for unsupported resolution/settings, not another exposure after a timeout.
          if(['NotSupportedError','OverconstrainedError','TypeError'].includes(e.name))try{blob=await timeout(S.ic.takePhoto(),15000,'Still-photo capture timed out.');}catch(_){}
        }
      }
      if(generation!==S.generation||!S.active)return;
      if(!blob){
        if(!confirm('Full-resolution browser still capture is unavailable. Save a '+video.videoWidth+' × '+video.videoHeight+' video frame instead? For the camera app’s processing, Cancel and use System camera.'))return;
        if(!video.videoWidth||video.readyState<2)throw new Error('No current camera frame is available.');
        const c=makeCanvas(video.videoWidth,video.videoHeight);c.getContext('2d').drawImage(video,0,0);blob=await blobFromCanvas(c);c.width=1;c.height=1;kind='Video-frame JPEG (lower-quality fallback)';
      }
      if(generation===S.generation&&S.active)await showShot(blob,kind);
    }catch(e){status('Capture failed: '+e.message);}
    finally{S.busy=false;S.counting=false;$('cameraCountdown').hidden=true;$('cameraShutter').classList.remove('counting');$('cameraShutter').disabled=!S.track||S.track.readyState!=='live';}
  }
  async function shareShot(){
    if(!S.shot)return;
    const file=new File([S.shot],S.shotName,{type:S.shot.type||'image/jpeg'});
    if(navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file],title:'My pose photo'});S.shotOffered=true;$('shotSavedNote').textContent='Share sheet completed. Check Photos or your selected destination before leaving.';}
      catch(e){if(e.name!=='AbortError')$('shotSavedNote').textContent='Sharing failed. Use Download original instead.';}
    }else{$('shotSavedNote').textContent='File sharing is unavailable here. Use Download original, then save the downloaded image to Photos.';$('downloadShot').focus();}
  }
  function retake(){if(!canDiscard())return;cleanShot();$('shotReview').hidden=true;startCamera();}
  function systemCamera(){
    if(!canDiscard())return;stopStream();message('System camera opened. The live pose overlay cannot appear there. Tap Resume when you return.',true);
    systemInput.value='';systemInput.setAttribute('capture',S.facing==='user'?'user':'environment');systemInput.click();
  }
  window.addEventListener('pose-selected',e=>{S.pose=e.detail;});
  $('takePosePhoto').addEventListener('click',openCamera);
  $('closeCamera').addEventListener('click',closeCamera);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeCamera();});
  dialog.addEventListener('close',()=>{S.active=false;S.sourceVersion++;S.guideVersion++;cancelMask();$('maskEditor').hidden=true;E.mask=null;E.undo=[];stopStream();cleanShot();if(!$('resultDialog').open&&!$('menuDialog').open)document.body.classList.remove('modal-open');});
  $('resumeCamera').addEventListener('click',startCamera);
  $('flipCamera').addEventListener('click',()=>{S.facing=S.facing==='user'?'environment':'user';S.device='';startCamera();});
  $('cameraLens').addEventListener('change',e=>{S.device=e.target.value;startCamera();});
  $('cameraZoom').addEventListener('change',async e=>{try{await S.track?.applyConstraints({advanced:[{zoom:Number(e.target.value)}]});}catch(_){status('This lens does not accept browser zoom.');}});
  $('torchToggle').addEventListener('click',async()=>{const b=$('torchToggle'),on=b.getAttribute('aria-pressed')!=='true';try{await S.track?.applyConstraints({advanced:[{torch:on}]});b.setAttribute('aria-pressed',String(on));}catch(_){status('Continuous light is unavailable for this camera.');}});
  $('guideMode').addEventListener('change',changeGuide);$('guideOpacity').addEventListener('input',drawGuide);
  $('guideScale').addEventListener('input',e=>{if(S.autoAlign)freezeRegistration();S.scale=Number(e.target.value)/100;drawGuide();});
  $('guideAngle').addEventListener('input',e=>{if(S.autoAlign)freezeRegistration();S.angle=Number(e.target.value);drawGuide();});
  $('mirrorGuide').addEventListener('click',()=>{S.registration=null;S.tps=null;S.tpsVersion++;S.mirror=!S.mirror;window.dispatchEvent(new Event('pose-registration-mode'));$('mirrorGuide').setAttribute('aria-pressed',String(S.mirror));drawGuide();});
  $('resetGuide').addEventListener('click',resetGuide);
  $('gridToggle').addEventListener('click',()=>{const grid=$('cameraGrid');grid.hidden=!grid.hidden;$('gridToggle').setAttribute('aria-pressed',String(!grid.hidden));});
  $('cameraShutter').addEventListener('click',capture);$('systemCamera').addEventListener('click',systemCamera);
  systemInput.addEventListener('change',async()=>{const f=systemInput.files?.[0];if(!f)return;if(!S.active)return;try{await showShot(f,'System-camera file',f.name);}catch(e){status(e.message);}});
  $('shareShot').addEventListener('click',shareShot);
  $('downloadShot').addEventListener('click',()=>{S.shotOffered=true;$('shotSavedNote').textContent='Download requested. Confirm the file was saved before closing this shot.';});
  $('retakeShot').addEventListener('click',retake);$('closeReview').addEventListener('click',retake);
  function downloadJSON(data,name){
    const text=JSON.stringify(data,null,2),blob=new Blob([text],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1800);return text;
  }
  function imageDataURL(source,{max=1280,type='image/jpeg',quality=.88}={}){
    if(!source?.width||!source?.height)return null;
    const k=Math.min(1,max/Math.max(source.width,source.height)),c=makeCanvas(Math.max(1,Math.round(source.width*k)),Math.max(1,Math.round(source.height*k)));
    c.getContext('2d').drawImage(source,0,0,c.width,c.height);const out=c.toDataURL(type,quality);c.width=c.height=1;return out;
  }
  async function liveFrameDataURL(){
    if(!S.active||video.readyState<2||!video.videoWidth||!video.videoHeight)return null;
    const max=720,k=Math.min(1,max/Math.max(video.videoWidth,video.videoHeight)),c=makeCanvas(Math.max(1,Math.round(video.videoWidth*k)),Math.max(1,Math.round(video.videoHeight*k)));
    c.getContext('2d').drawImage(video,0,0,c.width,c.height);const out=c.toDataURL('image/jpeg',.82);c.width=c.height=1;return out;
  }
  async function sha256DataURL(dataURL){
    if(!dataURL||!crypto?.subtle)return null;const raw=atob(dataURL.split(',')[1]||''),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  $('cameraDiagnostics').addEventListener('click',async()=>{
    const photos=window.PoseDeck?.photos?.()||[],prep={total:photos.length,ready:0,warnings:0,stages:{}};
    for(const p of photos){const st=p.prep?.stage||'unknown';prep.stages[st]=(prep.stages[st]||0)+1;if(p.prep?.ready)prep.ready++;if(p.prep?.warning)prep.warnings++;}
    const info={version:'0.7.1-rc.24',generatedAt:new Date().toISOString(),tracking:window.PoseCoach?.diagnostics(),
      preprocessing:{version:window.PosePreparation?.VERSION||null,...prep,lifecycle:window.PosePreparation?.diagnostics?.()||null},tps:{available:window.PoseTPS?.available?.()||false,error:window.PoseTPS?.error?.()||null,module:window.PoseTPS?.module||null,mesh:window.PoseTPS?.validation?.()||null},
      userAgent:navigator.userAgent,secureContext:window.isSecureContext,visibility:document.visibilityState,online:navigator.onLine,
      preview:{width:video.videoWidth,height:video.videoHeight},stillCapture:!!S.ic,settings:S.track?.getSettings(),photoCapabilities:S.photoCaps};
    if(info.settings){delete info.settings.deviceId;delete info.settings.groupId;}
    const text=JSON.stringify(info,null,2),blob=new Blob([text],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`pose-roulette-diagnostics-v${info.version}-${Date.now()}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    try{await navigator.clipboard.writeText(text);status('Diagnostics downloaded and copied. No images or camera device IDs included.');}
    catch(_){status('Diagnostics downloaded. No images or camera device IDs included.');}
  });
  async function buildPrivateReplay(liveOverride=null){
    const detailed=liveOverride===null?await window.PoseCoach?.privateReplay?.():null;
    if(!S.pose)throw new Error('Select a pose before exporting a replay bundle.');
    const p=window.PoseDeck?.get(S.pose.id),reference=imageDataURL(S.source,{max:1280,type:'image/jpeg',quality:.90}),mask=imageDataURL(S.mask,{max:1280,type:'image/png'}),live=liveOverride??detailed?.frameDataURL??await liveFrameDataURL();
    const safeSettings={...(S.track?.getSettings?.()||{})};delete safeSettings.deviceId;delete safeSettings.groupId;
    return {format:'pose-roulette-private-replay',schema:1,privacy:'PRIVATE — contains image pixels; share intentionally',version:document.querySelector('meta[name="app-version"]')?.content||'unknown',generatedAt:new Date().toISOString(),
      pose:{id:S.pose.id,name:S.pose.name,prep:p?.prep||null},camera:{preview:{width:video.videoWidth,height:video.videoHeight},facing:S.facing,settings:safeSettings},
      guide:{x:S.x,y:S.y,scale:S.scale,angle:S.angle,mirror:S.mirror,autoAlign:S.autoAlign,registration:S.registration||null,tps:!!S.tps,tpsError:S.tpsError||null},
      tracking:window.PoseCoach?.diagnostics?.()||null,detailedTracking:detailed,frameCoherence:'Exported camera frame and live mask use the same snapshot. Live pose is separately timestamped.',
      media:{reference:{dataURL:reference,sha256:await sha256DataURL(reference)},mask:{dataURL:mask,sha256:await sha256DataURL(mask)},live:{dataURL:live,sha256:await sha256DataURL(live)}}};
  }
  $('cameraReplay').addEventListener('click',async()=>{
    if(!S.pose){status('Select a pose before exporting a replay bundle.');return;}
    const ok=confirm('Private support replay\n\nThis file contains a reduced copy of the selected reference, its guide mask, and one current camera frame so the exact matching failure can be reproduced. It may contain faces, surroundings, and other private visual information.\n\nOnly continue if you are comfortable sharing those images with whoever receives the file.');
    if(!ok){status('Private replay cancelled. No images were exported.');return;}
    try{
      status('Building private replay bundle…');const payload=await buildPrivateReplay();
      downloadJSON(payload,`pose-roulette-private-replay-v${payload.version}-${Date.now()}.json`);
      status('Private replay downloaded. It contains image pixels; share it only intentionally.');
    }catch(e){status('Private replay failed: '+(e?.message||e));}
  });
  let gesture=null;
  function gestureStart(){const pts=[...S.pointers.values()];if(pts.length>=2){gesture={distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),scale:S.scale};}else gesture=null;}
  overlay.addEventListener('pointerdown',e=>{if(S.autoAlign)freezeRegistration();overlay.setPointerCapture(e.pointerId);S.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gestureStart();});
  overlay.addEventListener('pointermove',e=>{
    const prev=S.pointers.get(e.pointerId);if(!prev)return;
    S.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const r=overlay.getBoundingClientRect();
    if(S.pointers.size===1){S.x=clamp(S.x+(e.clientX-prev.x)/r.width,-1,1);S.y=clamp(S.y+(e.clientY-prev.y)/r.height,-1,1);}
    else if(gesture?.distance){const pts=[...S.pointers.values()];S.scale=clamp(gesture.scale*Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)/gesture.distance,.25,2.5);$('guideScale').value=S.scale*100;}
    drawGuide();
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>overlay.addEventListener(name,e=>{S.pointers.delete(e.pointerId);gestureStart();}));
  overlay.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key)){e.preventDefault();
      if(e.key==='ArrowLeft')S.x-=.01;if(e.key==='ArrowRight')S.x+=.01;if(e.key==='ArrowUp')S.y-=.01;if(e.key==='ArrowDown')S.y+=.01;
      if(e.key==='+'||e.key==='=')S.scale=clamp(S.scale+.05,.25,2.5);if(e.key==='-')S.scale=clamp(S.scale-.05,.25,2.5);$('guideScale').value=S.scale*100;drawGuide();}
  });
  video.addEventListener('resize',frameLayout);new ResizeObserver(frameLayout).observe($('cameraWell'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.active){stopStream();if($('shotReview').hidden)message('Camera paused while the app was away. Tap Resume.',true);}});
  window.addEventListener('pagehide',stopStream);
  window.addEventListener('beforeunload',e=>{if((S.shot&&!S.shotOffered)||(S.recap&&!S.recapOffered)||(S.templatePack&&!S.templateOffered)||S.recapBusy||S.templateBusy){e.preventDefault();e.returnValue='';}});
  const autoButton=document.createElement('button');autoButton.id='autoAlignGuide';autoButton.className='camera-pill';autoButton.type='button';autoButton.textContent='Auto align';autoButton.setAttribute('aria-pressed','true');
  $('resetGuide').after(autoButton);
  autoButton.addEventListener('click',()=>{if(S.autoAlign)freezeRegistration();else{S.autoAlign=true;S.registration=null;autoButton.setAttribute('aria-pressed','true');}window.dispatchEvent(new Event('pose-registration-mode'));drawGuide();});
  window.PoseCameraSetRegistration=registration=>{if(!S.autoAlign)return false;S.registration=registration?.valid&&registration.matrix?.length===6?registration:null;drawGuide();return true;};
  window.PoseCameraSetTPSAnchors=spec=>{if(!S.autoAlign||!spec?.valid){S.tps=null;S.tpsVersion++;S.tpsError=null;drawGuide();return false;}buildTPSWarp(spec);return true;};
  window.PoseCameraView=()=>({active:S.active,stream:S.stream,pose:S.pose,source:S.source,mask:S.mask,registration:S.registration,autoAlign:S.autoAlign,guideBypassed:S.guideBypassed,x:S.x,y:S.y,scale:S.scale,angle:S.angle,mirror:S.mirror,busy:S.busy,counting:S.counting,tps:!!S.tps,tpsError:S.tpsError});
  document.querySelectorAll('.recap-style').forEach(button=>button.addEventListener('click',()=>{
    document.querySelectorAll('.recap-style').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  }));
  $('recapReducedMotion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Separate original-file path: no capture hint and no getUserMedia permission.
  const attachment=document.createElement('input');attachment.type='file';attachment.accept='image/*';attachment.hidden=true;attachment.id='attachOriginalInput';document.body.append(attachment);
  const attachBtn=document.createElement('button');attachBtn.id='attachOriginal';attachBtn.className='camera-pill';attachBtn.textContent='Attach original from Camera / Photos';
  $('takePosePhoto').after(attachBtn);
  attachBtn.addEventListener('click',()=>{attachment.value='';attachment.click();});
  attachment.addEventListener('change',async()=>{
    const file=attachment.files?.[0];if(!file)return;
    try{if(!S.active)await openCamera({live:false});if(!canDiscard())return;await showShot(file,'Camera-app original',file.name);}catch(e){status(e.message);}
  });
  // Test-only pure helper access, never enabled in a normal deployment.
  if(new URLSearchParams(location.search).has('test'))window.PoseCameraTest={edgeGuide,showShot,processMask,state:S};

  window.PoseCameraCoachColor=(color,state='wait')=>{S.coachColor=color||'#8d8896';S.coachState=state;drawGuide();};
  window.PoseCameraAdaptiveGuide=adapt=>{
    if(!S.autoAlign||!adapt?.enabled){S.adaptX=1;S.adaptY=1;S.adaptPressure=0;drawGuide();return false;}
    S.adaptX=clamp(Number(adapt.xScale)||1,.90,1.10);S.adaptY=clamp(Number(adapt.yScale)||1,.90,1.10);
    S.adaptPressure=clamp(Number(adapt.pressure)||0,0,100);drawGuide();return true;
  };
})();
