/* Quarter-turn analysis transforms only. Original media is never rewritten. */
(function(root){'use strict';
 const inversePoint=(p,q)=>q===1?{...p,x:p.y,y:1-p.x}:q===2?{...p,x:1-p.x,y:1-p.y}:q===3?{...p,x:1-p.y,y:p.x}:{...p};
 function inverseMask(mask,q){
  const w=q%2?mask.height:mask.width,h=q%2?mask.width:mask.height,input=new Float32Array(mask.alpha),alpha=new Float32Array(w*h);
  for(let y=0;y<mask.height;y++)for(let x=0;x<mask.width;x++){
   const p=inversePoint({x:(x+.5)/mask.width,y:(y+.5)/mask.height},q);
   alpha[Math.min(h-1,Math.floor(p.y*h))*w+Math.min(w-1,Math.floor(p.x*w))]=input[y*mask.width+x];
  }
  return {width:w,height:h,alpha:alpha.buffer};
 }
 const support=people=>Math.max(0,...(people||[]).map(p=>[11,12,23,24].reduce((n,i)=>n+Math.min(p[i]?.presence??0,p[i]?.visibility??0),0)/4));
 const api={inversePoint,inverseMask,support};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PoseReferenceOrientation=api;
})(typeof self!=='undefined'?self:globalThis);
