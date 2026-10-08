/* MODNet inference worker. Only public model/runtime assets are fetched.
 * Image tensors are supplied by the page and are never sent over the network. */
'use strict';
const RUNTIME='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const MODEL='https://huggingface.co/Xenova/modnet/resolve/7aaa8a27c987ae9452a60443a7afeb6b2a52843a/onnx/model.onnx';
const SHA256='07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9';
let sessionPromise;
let stage='init';
const report=(id,message,progress,nextStage)=>{if(nextStage)stage=nextStage;self.postMessage({id,type:'progress',message,progress,stage});};
async function getModel(id){
  let cache,preparedCache;
  report(id,'Checking the local portrait model cache…',null,'cache-check');
  try{cache=await caches.open('pose-roulette-ai-modnet-1');}catch(_){}
  let response;
  if(cache)try{response=await cache.match(MODEL);}catch(_){}
  if(!response)try{preparedCache=await caches.open('pose-roulette-ai-assets-4.8');response=await preparedCache.match(MODEL);}catch(_){}
  if(!response){
    report(id,'Downloading the 25.9 MB portrait model. Your photo stays on this device.',12,'download');
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),180000);
    try{response=await fetch(MODEL,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});}
    finally{clearTimeout(timer);}
    if(!response.ok)throw new Error('Model download failed ('+response.status+').');
  }else report(id,'Loading the cached portrait model…',18,'cached-model');
  report(id,'Reading the local portrait model…',null,'model-read');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength<1000000||bytes.byteLength>50000000)throw new Error('Invalid model download size.');
  report(id,'Checking the portrait model…',null,'integrity');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==SHA256){
    for(const store of [cache,preparedCache])if(store)try{await store.delete(MODEL);}catch(_){}
    throw new Error('Model integrity check failed. Please retry on a trusted connection.');
  }
  if(cache)try{report(id,'Saving the verified portrait model locally…',null,'cache-write');await cache.put(MODEL,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}));}catch(_){}
  return bytes;
}
async function load(id){
  if(!sessionPromise)sessionPromise=(async()=>{
    report(id,'Loading ONNX Runtime on this device…',10,'runtime');
    importScripts(RUNTIME+'ort.min.js');
    ort.env.wasm.numThreads=1; // SIMD, one worker; no SharedArrayBuffer or cross-origin-isolation dependency.
    ort.env.wasm.proxy=false;
    ort.env.wasm.wasmPaths=RUNTIME;
    const bytes=await getModel(id);
    report(id,'Preparing the local model. This may take a moment on first use.',34,'compile');
    const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    report(id,'Local portrait model ready.',null,'model-ready');
    return session;
  })().catch(e=>{sessionPromise=null;throw e;});
  return sessionPromise;
}
self.onmessage=async({data})=>{
  const {id,width,height,pixels}=data;
  try{
    if(data.kind==='warm'){await load(id);self.postMessage({id,type:'result',ready:true});return;}
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<32||width>1024||height>1024||width%32||height%32)throw new Error('Invalid model input dimensions.');
    const session=await load(id); report(id,'Matting the person locally ('+width+' × '+height+')…',64,'infer');
    const input=new ort.Tensor('float32',new Float32Array(pixels),[1,3,height,width]);
    let results;
    try{
      results=await session.run({[session.inputNames[0]]:input});
      const output=results[session.outputNames[0]],dims=output.dims;
      report(id,'Reading the person matte…',84,'mask-read');
      const copy=new Float32Array(output.data);
      self.postMessage({id,type:'result',width:dims[dims.length-1],height:dims[dims.length-2],alpha:copy.buffer},[copy.buffer]);
    }finally{input.dispose();if(results)Object.values(results).forEach(t=>t.dispose());}
  }catch(e){self.postMessage({id,type:'error',stage,message:String(e?.message||e).slice(0,240)});}
};
