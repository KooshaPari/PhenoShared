/* One request per worker. Deadline means terminate, not merely stop awaiting.
 * Worker generations prevent late events resolving a later job with the same ID.
 */
(()=>{'use strict';
  const WORKER_URL=typeof document!=='undefined'&&document.currentScript?.src?new URL('./person-worker.js',document.currentScript.src).href:'./person-worker.js';
  function create({coldTimeout=45000,frameTimeout=3500}={}){
    let worker=null,job=null,sequence=0,epoch=0,ready=false;
    const diagnostics={stage:'Not started',requests:0,timeouts:0,lastMs:null,error:null};
    function destroy(reason='Live person analysis stopped'){
      epoch++;worker?.terminate();worker=null;ready=false;
      if(job){const old=job;job=null;clearTimeout(old.timer);old.reject(new Error(reason));}
      diagnostics.stage='Stopped';
    }
    function ensure(){
      if(worker)return;
      const generation=++epoch;worker=new Worker(WORKER_URL);
      worker.onmessage=({data})=>{
        if(generation!==epoch||!job||data.id!==job.id)return;
        if(data.type==='progress'){diagnostics.stage=data.stage;job.progress(data);return;}
        const old=job;job=null;clearTimeout(old.timer);diagnostics.lastMs=Math.round(performance.now()-old.started);
        if(data.type==='error'){diagnostics.error=data.message;old.reject(new Error(data.message));}
        else {ready=data.modelReady!==false;diagnostics.error=null;diagnostics.stage='Live';old.resolve(data);}
      };
      worker.onerror=e=>{if(generation!==epoch)return;diagnostics.error=e.message;destroy(e.message||'Person worker failed.');};
    }
    function frame(bitmap,payload,progress=()=>{}){
      if(job){bitmap?.close();return Promise.reject(new Error('Person analysis busy.'));}
      try{ensure();}catch(e){bitmap?.close();return Promise.reject(e);}
      return new Promise((resolve,reject)=>{
        const id=++sequence,started=performance.now();diagnostics.requests++;
        job={id,resolve,reject,progress,started,timer:setTimeout(()=>{diagnostics.timeouts++;diagnostics.error='Timed out';destroy('Person analysis timed out. Retry tracking; capture still works.');},ready?frameTimeout:coldTimeout)};
        try{worker.postMessage({id,...payload,bitmap},[bitmap]);}
        catch(e){bitmap?.close();const old=job;job=null;clearTimeout(old.timer);reject(e);}
      });
    }
    return {frame,destroy,get busy(){return !!job;},get ready(){return ready;},diagnostics};
  }
  window.PosePersonEngine=create();
  // Factory supports a real-worker lifecycle test with short deadlines.
  window.PosePersonEngineFactory=create;
})();

