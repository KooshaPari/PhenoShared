/* Pose Roulette 4.3 — isolated pose workers.
 * Live camera coaching and reference preprocessing use separate workers so
 * upload-time work never stalls the camera loop, and the camera never pauses
 * background preparation. Each engine admits only one in-flight request.
 */
(()=>{'use strict';
  const WORKER_URL=typeof document!=='undefined'&&document.currentScript?.src?new URL('./pose-worker.js',document.currentScript.src).href:'./pose-worker.js';
  function makeEngine(label){
    let worker=null,sequence=0,pending=null,ready=false;
    function destroy(reason=`${label} pose worker stopped.`){
      worker?.terminate();worker=null;ready=false;
      if(pending){clearTimeout(pending.timer);pending.reject(new Error(reason));pending=null;}
    }
    function ensure(){
      if(worker)return;
      worker=new Worker(WORKER_URL);
      worker.onmessage=({data})=>{
        if(!pending||data.id!==pending.id)return;
        if(data.type==='progress'){pending.progress(data.message);return;}
        const job=pending;pending=null;clearTimeout(job.timer);
        if(data.type==='error')job.reject(new Error(data.message));
        else{ready=true;job.resolve(data);}
      };
      worker.onerror=e=>destroy(e.message||`${label} pose worker could not start.`);
    }
    function request(kind,payload={},progress=()=>{}){
      if(pending){payload.bitmap?.close();return Promise.reject(new Error(`${label} pose analysis busy.`));}
      ensure();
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
