/* Capability hysteresis uses distinct observations, elapsed time and TTL.
 * Retaining a state during loss never authorizes stale coaching or adaptation. */
(function(root){'use strict';
 class EvidenceState {
  constructor({ttl=650,acquireMs=180,lossMs=350,minFrames=3}={}){Object.assign(this,{ttl,acquireMs,lossMs,minFrames});this.reset();}
  reset(){this.state='SEARCH';this.pending=null;this.count=0;this.since=0;this.lastId=null;this.lastEvidence=-Infinity;this.transitions=[];}
  update({shape=false,body=false,adapt=false,precision=false,observedAt,id},now){
   const fresh=Number.isFinite(observedAt)&&observedAt<=now&&now-observedAt<=this.ttl;
   const candidate=!fresh?'SEARCH':precision&&body?'PRECISION':adapt&&body?'ADAPT':body?'BODY':shape?'SHAPE':'SEARCH';
   if(fresh&&candidate!=='SEARCH')this.lastEvidence=Math.max(this.lastEvidence,observedAt);
   if(candidate!==this.pending){this.pending=candidate;this.count=0;this.since=now;this.lastId=null;}
   if(id!=null&&id!==this.lastId&&fresh){this.count++;this.lastId=id;}
   const ranks={SEARCH:0,SHAPE:1,BODY:2,ADAPT:3,PRECISION:4};
   const degraded=ranks[candidate]<ranks[this.state],duration=now-this.since;
   const expired=now-this.lastEvidence>this.ttl;
   if(expired)this.set('SEARCH',now,'evidence-expired');
   else if(candidate!==this.state&&duration>=(degraded?this.lossMs:this.acquireMs)&&this.count>=this.minFrames)this.set(candidate,now,degraded?'sustained-loss':'supported');
   return {state:this.state,candidate,fresh,qualified:this.state===candidate&&fresh&&candidate!=='SEARCH',canCoach:fresh&&body&&ranks[this.state]>=2&&ranks[candidate]>=2,canAdapt:fresh&&body&&adapt&&['ADAPT','PRECISION'].includes(this.state)};
  }
  set(state,at,reason){if(state===this.state)return;this.transitions.push({from:this.state,to:state,at,reason});if(this.transitions.length>100)this.transitions.shift();this.state=state;}
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={EvidenceState};else root.PoseTracking={EvidenceState};
})(typeof window!=='undefined'?window:globalThis);
