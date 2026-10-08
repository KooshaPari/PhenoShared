/* Pose Roulette 4.3 — persistent, on-device MediaPipe worker.
 * v4.3 keeps optional pose segmentation enabled for live VIDEO frames and
 * returns only compact person-presence/silhouette summaries. This lets the
 * coach reject scenery / hallucinated landmarks without shipping live frames
 * or masks back to the main thread.
 */
'use strict';
importScripts('./reference-orientation.js');
const BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const BODY=[11,12,13,14,15,16,23,24,25,26,27,28],CORE=[11,12,23,24];
let detector,loading,mode='IMAGE',lastTimestamp=0,serial=Promise.resolve();
// Keep diagnostics useful without sending photo pixels, object dumps or asset URLs.
function safeText(value,limit=160){return String(value??'').replace(/(?:data|blob|file|https?):\S+/gi,'[resource]').replace(/[\r\n\t\x00-\x1f]/g,' ').slice(0,limit);}
function diagnostic(error,stage){
  const frames=String(error?.stack||'').split(/\r?\n/).slice(1,5).map(line=>{
    const rawName=line.match(/^\s*at\s+([^\s(]+)/)?.[1]||'';
    const name=/^[\w.$<>]+$/.test(rawName)?rawName:'anonymous';
    const location=line.match(/:(\d+):(\d+)\)?$/);
    return safeText(name,48)+(location?'@'+location[1]+':'+location[2]:'');
  });
  return {stage:safeText(error?.poseStage||stage,40),stack:frames.join(' | ').slice(0,320)};
}
function mark(error,stage){if(error&&typeof error==='object')try{error.poseStage=stage;}catch(_){}return error;}
// CPU inference still uses WebGL2 to upload MediaPipe's image input. Check
// the worker capability before fetching the runtime/model; never expose raw
// context-creation errors or pretend a missing body result is a valid guide.
function requireGraphicsContext(){
  let gl,available=false;
  try{
    if(typeof OffscreenCanvas==='function'){
      gl=new OffscreenCanvas(1,1).getContext('webgl2');
      available=!!gl&&!gl.isContextLost();
    }
  }catch(_){}
  finally{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch(_){}}
  if(!available)throw mark(new Error('Body detection needs WebGL2 graphics support. Try a browser or device with WebGL2 enabled.'),'graphics');
}
const confidence=p=>Math.min(p?.visibility??1,p?.presence??1);
function average(values){const v=values.filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0;}
function pointBounds(points){
  const ps=BODY.map(i=>points?.[i]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&confidence(p)>=.55);
  if(!ps.length)return null;const x0=Math.min(...ps.map(p=>p.x)),x1=Math.max(...ps.map(p=>p.x)),y0=Math.min(...ps.map(p=>p.y)),y1=Math.max(...ps.map(p=>p.y));
  return {x:x0,y:y0,w:x1-x0,h:y1-y0};
}
function maskSummary(mask,points,imageWidth,imageHeight){
  if(!mask)return {maskAvailable:false};
  const a=mask.getAsFloat32Array(),w=mask.width,h=mask.height,threshold=.35;
  let count=0,x0=w,y0=h,x1=-1,y1=-1,sum=0;
  for(let i=0;i<a.length;i++){
    const v=a[i];sum+=v;if(v<threshold)continue;count++;const x=i%w,y=(i/w)|0;
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  }
  const coverage=count/a.length,bbox=x1>=x0?{x:x0/w,y:y0/h,w:(x1-x0+1)/w,h:(y1-y0+1)/h}:null;
  const samples=[];
  for(const i of BODY){const p=points?.[i];if(!p||confidence(p)<.45)continue;const x=Math.max(0,Math.min(w-1,Math.round(p.x*(w-1)))),y=Math.max(0,Math.min(h-1,Math.round(p.y*(h-1))));samples.push(a[y*w+x]);}
  const coreConfidence=average(CORE.map(i=>confidence(points?.[i]))),bodyConfidence=average(BODY.map(i=>confidence(points?.[i])));
  let silhouette=null;
  if(bbox&&points?.[11]&&points?.[12]&&points?.[23]&&points?.[24]){
    const shoulder={x:(points[11].x+points[12].x)/2,y:(points[11].y+points[12].y)/2},hip={x:(points[23].x+points[24].x)/2,y:(points[23].y+points[24].y)/2};
    const dx=(shoulder.x-hip.x)*imageWidth,dy=(shoulder.y-hip.y)*imageHeight,torso=Math.max(1,Math.hypot(dx,dy));
    const pixelW=bbox.w*imageWidth,pixelH=bbox.h*imageHeight;
    silhouette={bbox,widthTorso:pixelW/torso,heightTorso:pixelH/torso,aspect:pixelH>0?pixelW/pixelH:null,coverage};
  }
  return {maskAvailable:true,maskCoverage:coverage,maskMean:sum/a.length,maskSupport:average(samples),coreConfidence,bodyConfidence,bodyBounds:pointBounds(points),silhouette};
}
async function load(id){
  if(detector)return detector;
  if(!loading)loading=(async()=>{
    requireGraphicsContext();
    self.postMessage({id,type:'progress',message:'Loading the local body-landmark model…'});
    let FilesetResolver,PoseLandmarker,files;
    try{({FilesetResolver,PoseLandmarker}=await import(BASE+'/vision_bundle.mjs'));}
    catch(e){throw mark(e,'import');}
    try{files=await FilesetResolver.forVisionTasks(BASE+'/wasm');}
    catch(e){throw mark(e,'fileset');}
    try{detector=await PoseLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:MODEL,delegate:'CPU'},runningMode:'IMAGE',numPoses:2,
      minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55,
      outputSegmentationMasks:true
    });}catch(e){throw mark(e,'create');}
    return detector;
  })().catch(e=>{loading=null;throw e;});
  return loading;
}
async function run(data){
  let bitmap=data.bitmap,result,stage='load';const {id,kind}=data;
  try{
    const d=await load(id);
    if(kind==='warm'){self.postMessage({id,type:'result',ready:true});return;}
    stage='decode';
    if(!bitmap&&data.blob)bitmap=await createImageBitmap(data.blob);
    if(!bitmap)throw new Error('No image supplied.');
    const wanted=kind==='frame'?'VIDEO':'IMAGE';
    stage='setOptions';
    if(wanted!==mode){await d.setOptions({runningMode:wanted,outputSegmentationMasks:true});mode=wanted;}
    stage='canvas';
    const ratio=Math.min(1,(kind==='frame'?560:1024)/Math.max(bitmap.width,bitmap.height));
    const c=new OffscreenCanvas(Math.max(1,Math.round(bitmap.width*ratio)),Math.max(1,Math.round(bitmap.height*ratio)));
    c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
    stage='detect';
    if(wanted==='VIDEO'){
      const t=Math.max(lastTimestamp+.01,Number(data.timestamp)||performance.now());lastTimestamp=t;
      result=d.detectForVideo(c,t);
    }else result=d.detect(c);
    let analysisRotation=0;
    if(wanted==='IMAGE'&&PoseReferenceOrientation.support(result.landmarks)<.65){
      const began=performance.now();let best=PoseReferenceOrientation.support(result.landmarks);
      for(const quarter of [1,3,2]){
        if(performance.now()-began>2500)break;
        stage='rotationDetect';
        const rotated=new OffscreenCanvas(quarter%2?c.height:c.width,quarter%2?c.width:c.height),rc=rotated.getContext('2d');
        rc.translate(rotated.width/2,rotated.height/2);rc.rotate(quarter*Math.PI/2);rc.drawImage(c,-c.width/2,-c.height/2);
        const candidate=d.detect(rotated),quality=PoseReferenceOrientation.support(candidate.landmarks);
        stage='close';
        if(quality>best+.03){for(const mask of result.segmentationMasks||[])mask.close();result=candidate;best=quality;analysisRotation=quarter;}
        else for(const mask of candidate.segmentationMasks||[])mask.close();
        if(best>=.75)break;
      }
    }
    const landmarks=(result.landmarks||[]).map(person=>person.map(p=>PoseReferenceOrientation.inversePoint({x:p.x,y:p.y,z:p.z,visibility:p.visibility??1,presence:p.presence??1},analysisRotation)));
    const worldLandmarks=(analysisRotation?[]:result.worldLandmarks||[]).map(person=>person.map(p=>({x:p.x,y:p.y,z:p.z,visibility:p.visibility??1,presence:p.presence??1})));
    stage='maskRead';
    const summaries=analysisRotation?[]:landmarks.map((person,i)=>maskSummary(result.segmentationMasks?.[i],person,c.width,c.height));
    const masks=[],transfer=[];
    if(wanted==='IMAGE')for(const mask of result.segmentationMasks||[]){
      const alpha=new Float32Array(mask.getAsFloat32Array()),mapped=PoseReferenceOrientation.inverseMask({width:mask.width,height:mask.height,alpha:alpha.buffer},analysisRotation);masks.push(mapped);transfer.push(mapped.alpha);
    }
    stage='postResult';
    self.postMessage({id,type:'result',landmarks,worldLandmarks,masks,summaries,analysisRotation:analysisRotation*90,width:c.width,height:c.height},transfer);
  }catch(e){self.postMessage({id,type:'error',message:safeText(e?.message||e),diagnostic:diagnostic(e,stage)});}
  finally{
    for(const mask of result?.segmentationMasks||[])try{mask.close();}catch(e){self.postMessage({id,type:'diagnostic',diagnostic:diagnostic(e,'close')});}
    try{bitmap?.close();}catch(e){self.postMessage({id,type:'diagnostic',diagnostic:diagnostic(e,'close')});}
  }
}
self.onmessage=({data})=>{serial=serial.then(()=>run(data)).catch(()=>{});};
