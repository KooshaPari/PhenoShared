/* Pose Roulette 4.3 — isolated pose workers.
 * Live camera coaching and reference preprocessing use separate workers so
 * upload-time work never stalls the camera loop, and the camera never pauses
 * background preparation. Each engine admits only one in-flight request.
 */
(()=>{'use strict';
  const WORKER_URL=typeof document!=='undefined'&&document.currentScript?.src?new URL('./pose-worker.js',document.currentScript.src).href:'./pose-worker.js';
  const safeDiagnostic=s=>String(s||'').replace(/(?:data|blob|file|https?):\S+/gi,'[resource]').replace(/[\r\n\t\x00-\x1f]/g,' ');
  function makeEngine(label){
    let worker=null,sequence=0,lastCompletedId=0,pending=null,ready=false,epoch=0;
    function destroy(reason=`${label} pose worker stopped.`){
      epoch++;worker?.terminate();worker=null;ready=false;
      if(pending){clearTimeout(pending.timer);pending.reject(new Error(reason));pending=null;}
    }
    function ensure(){
      if(worker)return;
      const generation=++epoch;worker=new Worker(WORKER_URL);
      worker.onmessage=({data})=>{
        if(generation!==epoch)return;
        if(data.type==='diagnostic'){
          if(data.id===lastCompletedId&&data.id===sequence&&data.diagnostic?.stage==='close')console.warn(`${label} pose cleanup: ${safeDiagnostic(data.diagnostic.stack).slice(0,320)}`);
          return;
        }
        if(!pending||data.id!==pending.id)return;
        if(data.type==='progress'){pending.progress(data.message);return;}
        const job=pending;pending=null;lastCompletedId=data.id;clearTimeout(job.timer);
        if(data.type==='error'){
          const error=new Error(data.message);
          if(data.diagnostic&&typeof data.diagnostic.stage==='string')error.diagnostic={stage:safeDiagnostic(data.diagnostic.stage).slice(0,40),stack:safeDiagnostic(data.diagnostic.stack).slice(0,320)};
          job.reject(error);
        }
        else{ready=true;job.resolve(data);}
      };
      worker.onerror=e=>{if(generation===epoch)destroy(e.message||`${label} pose worker could not start.`);};
    }
    function request(kind,payload={},progress=()=>{}){
      if(pending){payload.bitmap?.close();return Promise.reject(new Error(`${label} pose analysis busy.`));}
      try{ensure();}catch(e){payload.bitmap?.close();return Promise.reject(e);}
      return new Promise((resolve,reject)=>{
        const id=++sequence;
        pending={id,resolve,reject,progress,timer:setTimeout(()=>destroy(`${label} local pose analysis timed out.`),ready?30000:120000)};
        try{worker.postMessage({id,kind,...payload},payload.bitmap?[payload.bitmap]:[]);}
        catch(e){clearTimeout(pending.timer);pending=null;payload.bitmap?.close();reject(e);}
      });
    }
    return {
      warm:()=>ready?Promise.resolve():request('warm'),
      detect:(blob,progress)=>request('reference',{blob},progress),
      frame:(bitmap,timestamp)=>request('frame',{bitmap,timestamp}),
      get busy(){return !!pending;},get ready(){return ready;},destroy
    };
  }
  window.PoseEngine=makeEngine('Live');
  window.PoseReferenceEngine=makeEngine('Reference');
})();

