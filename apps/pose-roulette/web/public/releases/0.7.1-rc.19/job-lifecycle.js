/* Measured lifecycle metadata. No stage-number percentages or invented ETA. */
(function(root){'use strict';
  const TERMINAL=new Set(['ready','ready-with-warning','failed','cancelled','superseded']);
  class Jobs {
    constructor({now=()=>Date.now()}={}){this.now=now;this.current=new Map();this.history=[];this.sequence=0;}
    start(key,{generation,sourceRevision,budgetMs=18000,stage='decode',attempt=1}={}){
      const old=this.current.get(key);if(old&&!old.terminalState)this.finish(old,'superseded');
      const at=this.now(),job={jobId:`prep-${at}-${++this.sequence}`,generation,sourceRevision,stage,startedAt:at,lastProgressAt:at,attempt,deadline:at+budgetMs,resultRevision:null,terminalState:null,stages:[]};
      this.current.set(key,job);return job;
    }
    owns(key,job){return this.current.get(key)===job&&!job.terminalState;}
    stage(job,stage){if(!job||job.terminalState)return false;const at=this.now();if(job.stage!==stage){job.stages.push({stage:job.stage,startedAt:job.stageStartedAt??job.startedAt,endedAt:at,durationMs:at-(job.stageStartedAt??job.startedAt)});job.stageStartedAt=at;job.stage=stage;}job.lastProgressAt=at;return true;}
    finish(job,state,resultRevision=null){if(!job||job.terminalState)return false;if(!TERMINAL.has(state))throw new Error('Invalid terminal state');this.stage(job,'complete');job.terminalState=state;job.resultRevision=resultRevision;job.finishedAt=this.now();this.history.push({...job,stages:job.stages.map(s=>({...s}))});if(this.history.length>100)this.history.shift();return true;}
    snapshot(key){const j=this.current.get(key);return j?{...j,stages:j.stages.map(s=>({...s})),overBudget:!j.terminalState&&this.now()>=j.deadline}:null;}
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={Jobs};else root.PoseJobs={Jobs};
})(typeof window!=='undefined'?window:globalThis);
