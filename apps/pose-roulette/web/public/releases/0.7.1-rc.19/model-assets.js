/* Pose Roulette 0.5.2 — explicit AI asset preparation.
 * This does not run inference. It warms the same model URLs already used by
 * the workers and reports real transfer bytes where the server exposes them.
 */
(()=>{'use strict';
  const CACHE='pose-roulette-ai-assets-4.8';
  const ASSETS=[
    {id:'person',label:'Live person mask',url:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'},
    {id:'pose',label:'Body pose',url:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'},
    {id:'matte',label:'Detail cutout',url:'https://huggingface.co/Xenova/modnet/resolve/7aaa8a27c987ae9452a60443a7afeb6b2a52843a/onnx/model.onnx'}
  ];
  let running=null,state={stage:'Not prepared',done:0,total:ASSETS.length,received:0,bytesTotal:0,error:null};
  const emit=()=>window.dispatchEvent(new CustomEvent('pose-model-assets-progress',{detail:{...state}}));
  const fmt=n=>n>1024*1024?`${(n/1048576).toFixed(1)} MB`:n>1024?`${Math.round(n/1024)} KB`:`${n} B`;
  async function fetchAndCache(asset,cache){
    const hit=await cache.match(asset.url);if(hit)return {cached:true,bytes:Number(hit.headers.get('content-length'))||0};
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);
    try{const response=await fetch(asset.url,{mode:'cors',cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error(`${asset.label} download failed (${response.status})`);
    const expected=Number(response.headers.get('content-length'))||0,reader=response.body?.getReader(),chunks=[];let received=0;
    if(reader){while(true){const part=await reader.read();if(part.done)break;received+=part.value.byteLength;chunks.push(part.value);state.received+=part.value.byteLength;state.assetReceived=received;state.assetTotal=expected;emit();}}
    else{const bytes=new Uint8Array(await response.arrayBuffer());received=bytes.byteLength;chunks.push(bytes);state.received+=received;emit();}
    const bytes=new Uint8Array(received);let off=0;for(const chunk of chunks){bytes.set(chunk,off);off+=chunk.byteLength;}
    const headers=new Headers(response.headers);headers.set('x-pose-roulette-cached','1');
    await cache.put(asset.url,new Response(bytes,{status:200,headers}));
    return {cached:false,bytes:received};
    }finally{clearTimeout(timer);}
  }
  async function warm(){
    if(running)return running;
    running=(async()=>{
      try{
        state={stage:'Checking local AI assets',done:0,total:ASSETS.length,received:0,bytesTotal:0,error:null,asset:null,assetReceived:0,assetTotal:0};emit();
        if(!('caches'in window))throw new Error('This browser does not expose Cache Storage.');
        const cache=await caches.open(CACHE);
        for(const asset of ASSETS){state.asset=asset.label;state.stage=`Preparing ${asset.label}`;state.assetReceived=0;state.assetTotal=0;emit();
          const r=await fetchAndCache(asset,cache);state.done++;state.bytesTotal+=r.bytes;state.stage=r.cached?`${asset.label} already cached`:`${asset.label} cached`;emit();}
        state.stage='Model files cached; runtime availability still needs inference';emit();return {...state};
      }catch(e){state.error=e?.message||String(e);state.stage='AI asset preparation stopped';emit();throw e;}
      finally{running=null;}
    })();return running;
  }
  function status(){return {...state};}
  window.PoseModelAssets={warm,status,assets:ASSETS.map(({id,label,url})=>({id,label,url})),cache:CACHE,formatBytes:fmt};
  const btn=document.getElementById('prepareAiBtn'),label=document.getElementById('offlineLabel');
  if(btn)btn.addEventListener('click',async()=>{btn.disabled=true;const old=btn.textContent;btn.textContent='Preparing AI…';try{await warm();if(label)label.textContent='Model files cached · inference not verified';}catch(e){if(label)label.textContent='AI setup needs internet · '+(e?.message||e);}finally{btn.disabled=false;btn.textContent=old;}});
  window.addEventListener('pose-model-assets-progress',e=>{const v=e.detail;if(!label)return;if(v.error)label.textContent='AI setup stopped · '+v.error;else if(v.done===v.total)label.textContent='Model files cached · inference not verified';else if(v.asset){const p=v.assetTotal?` ${Math.round(v.assetReceived/v.assetTotal*100)}%`:'';label.textContent=`AI setup ${v.done}/${v.total} · ${v.asset}${p}`;}});
})();
