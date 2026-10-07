/* Independent person-mask worker: no PoseLandmarker dependency or joint gate.
 * MediaPipe is the perception implementation; this worker owns its memory,
 * downloads and lifetime. Only a compact registration result crosses back.
 */
'use strict';
importScripts('./registration.js');
const BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL='https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';
let segmenter=null,ref=null,refKey='',lastTimestamp=0,serial=Promise.resolve();
const tell=(id,stage,extra={})=>postMessage({id,type:'progress',stage,...extra});
async function load(id){
  if(segmenter)return;
  tell(id,'Loading live-segmentation runtime');
  const {FilesetResolver,ImageSegmenter}=await import(BASE+'/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(BASE+'/wasm');
  tell(id,'Downloading live person model',{percent:null});
  const response=await fetch(MODEL);if(!response.ok)throw new Error('Person model download failed: '+response.status);
  const total=Number(response.headers.get('content-length'))||0,chunks=[];let received=0;
  if(response.body){const reader=response.body.getReader();while(true){const part=await reader.read();if(part.done)break;received+=part.value.length;
    if(received>12*1024*1024){await reader.cancel();throw new Error('Unexpected person model size.');}
    chunks.push(part.value);tell(id,'Downloading live person model',{received,total,percent:total?Math.min(100,Math.round(received/total*100)):null});
  }}else{const bytes=new Uint8Array(await response.arrayBuffer());received=bytes.length;chunks.push(bytes);}
  const bytes=new Uint8Array(received);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  if(received<1024)throw new Error('Incomplete person model.');
  tell(id,'Starting on-device person segmentation',{percent:null});
  segmenter=await ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true});
}
async function reference(data){
  const key=data.referenceKey+'|'+data.mirrorX;
  if(refKey===key&&ref)return;
  refKey='';ref=null;
  if(!(data.reference instanceof Blob))throw new Error('No prepared reference mask.');
  const im=await createImageBitmap(data.reference);
  try{
    const w=Math.max(16,Math.round(96*Math.min(1,data.referenceAspect))),h=Math.max(16,Math.round(96/Math.max(1,data.referenceAspect)));
    const c=new OffscreenCanvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,w,h);
    const rgba=ctx.getImageData(0,0,w,h).data,alpha=new Float32Array(w*h);
    for(let i=0;i<alpha.length;i++)alpha[i]=rgba[4*i+3]/255;
    ref=PoseRegistration.describe({width:w,height:h,alpha},{aspect:data.referenceAspect,mirrorX:data.mirrorX});refKey=key;
  }finally{im.close();}
}
async function run(data){
  const {id,bitmap}=data;let result;
  try{
    if(!bitmap)throw new Error('No camera frame.');
    await reference(data);
    if(!ref?.valid){postMessage({id,type:'result',modelReady:!!segmenter,registration:{valid:false,reason:ref?.reason||'reference-mask-unavailable'}});return;}
    await load(id);
    const w=Math.min(384,bitmap.width),h=Math.max(1,Math.round(w*bitmap.height/bitmap.width));
    const c=new OffscreenCanvas(w,h);c.getContext('2d').drawImage(bitmap,0,0,w,h);
    const timestamp=Math.max(lastTimestamp+.01,data.timestamp||performance.now());lastTimestamp=timestamp;
    result=segmenter.segmentForVideo(c,timestamp);
    const masks=result.confidenceMasks||[];
    // The pinned binary model has either one foreground channel or an explicit
    // background/person pair. Never guess the channel of an unknown model.
    if(masks.length!==1&&masks.length!==2)throw new Error('Unexpected person-mask channels.');
    const mask=masks[masks.length===1?0:1],raw=mask.getAsFloat32Array();
    const mw=Math.max(16,Math.round(96*Math.min(1,w/h))),mh=Math.max(16,Math.round(96/Math.max(1,w/h))),alpha=new Float32Array(mw*mh);
    for(let y=0;y<mh;y++)for(let x=0;x<mw;x++)alpha[y*mw+x]=raw[Math.min(mask.height-1,Math.floor((y+.5)/mh*mask.height))*mask.width+Math.min(mask.width-1,Math.floor((x+.5)/mw*mask.width))];
    const live=PoseRegistration.describe({width:mw,height:mh,alpha},{aspect:w/h});
    const registration=PoseRegistration.maskFit(ref,live,{preferredAngle:data.preferredAngle||0});
    postMessage({id,type:'result',modelReady:true,registration,coverage:live?.coverage||0,provider:'mediapipe-selfie-square-v1',width:w,height:h,debugMask:data.debugMask?{width:mw,height:mh,alpha:Array.from(alpha)}:undefined});
  }catch(e){postMessage({id,type:'error',message:e?.message||String(e)});}
  finally{result?.close?.();for(const mask of result?.confidenceMasks||[])try{mask.close();}catch(_){}bitmap?.close();}
}
onmessage=({data})=>{serial=serial.then(()=>run(data)).catch(()=>{});};
