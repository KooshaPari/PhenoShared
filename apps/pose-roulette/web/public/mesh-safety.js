/* Validate every rendered mesh triangle relative to its rigid BODY solution.
 * Bounds are conservative engineering defaults, not device-calibrated accuracy. */
(function(root){'use strict';
 const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function validate({evaluate,rigid,src,dst,imageWidth,imageHeight,width,height,cols=10,rows=14,marginX=.18,marginY=.12,maxShift=.065,maxAreaRatio=2,minAreaRatio=.5,maxBending=.08}){
  const out={valid:false,reason:null,maxDisplacement:0,minAreaRatio:Infinity,maxAreaRatio:0,foldovers:0,bendingEnergy:0,anchorResidual:0,canonicalMismatch:0,adaptedResidual:0};
  if(!rigid||rigid.length!==6||!rigid.every(Number.isFinite))return {...out,reason:'rigid-baseline-required'};
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(typeof evaluate!=='function'||!Array.isArray(src)||!Array.isArray(dst)||src.length<3||src.length!==dst.length||!src.every(point)||!dst.every(point))return {...out,reason:'invalid-anchors'};
  if(![imageWidth,imageHeight,width,height].every(v=>Number.isFinite(v)&&v>0))return {...out,reason:'invalid-dimensions'};
  if(![marginX,marginY,maxShift,maxBending,minAreaRatio,maxAreaRatio].every(v=>Number.isFinite(v)&&v>=0)||minAreaRatio<=0||maxAreaRatio<minAreaRatio)return {...out,reason:'invalid-bounds'};
  if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<2||rows<2||cols>64||rows>64)return {...out,reason:'invalid-grid'};
  const baseline=p=>[(rigid[0]*p[0]/imageWidth+rigid[2]*p[1]/imageHeight+rigid[4])*width,(rigid[1]*p[0]/imageWidth+rigid[3]*p[1]/imageHeight+rigid[5])*height];
  const norm=p=>[p[0]/width,p[1]/height],distance=(a,b)=>Math.hypot((a[0]-b[0])/width,(a[1]-b[1])/height);
  const xs=src.map(p=>p[0]),ys=src.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const loX=Math.max(0,x0-(x1-x0)*marginX),hiX=Math.min(imageWidth,x1+(x1-x0)*marginX),loY=Math.max(0,y0-(y1-y0)*marginY),hiY=Math.min(imageHeight,y1+(y1-y0)*marginY);
  const grid=[],base=[];
  for(let y=0;y<=rows;y++){grid[y]=[];base[y]=[];for(let x=0;x<=cols;x++){
   const p=[loX+(hiX-loX)*x/cols,loY+(hiY-loY)*y/rows],q=evaluate(p),r=baseline(p);
   if(!point(q)||!point(r))return {...out,reason:'nonfinite-mesh'};
   out.maxDisplacement=Math.max(out.maxDisplacement,distance(q,r));grid[y][x]=norm(q);base[y][x]=norm(r);
  }}
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)for(const tri of [[[y,x],[y,x+1],[y+1,x]],[[y,x+1],[y+1,x+1],[y+1,x]]]){
   const a=area(...tri.map(([j,i])=>grid[j][i])),b=area(...tri.map(([j,i])=>base[j][i]));
   if(Math.abs(b)<1e-12)return {...out,reason:'degenerate-rigid-mesh'};
   const ratio=a/b;if(ratio<=0)out.foldovers++;out.minAreaRatio=Math.min(out.minAreaRatio,ratio);out.maxAreaRatio=Math.max(out.maxAreaRatio,ratio);
  }
  let n=0;
  for(let y=1;y<rows;y++)for(let x=1;x<cols;x++){
   for(let k=0;k<2;k++){const xx=(grid[y][x-1][k]-2*grid[y][x][k]+grid[y][x+1][k])*cols*cols,yy=(grid[y-1][x][k]-2*grid[y][x][k]+grid[y+1][x][k])*rows*rows;out.bendingEnergy+=xx*xx+yy*yy;}n++;
  }
  out.bendingEnergy/=Math.max(1,n);
  for(let i=0;i<src.length;i++){const p=src[i],q=evaluate(p);if(!point(q))return {...out,reason:'nonfinite-anchor'};out.anchorResidual+=distance(q,dst[i]);out.canonicalMismatch+=distance(baseline(p),dst[i]);}
  out.anchorResidual/=src.length;out.canonicalMismatch/=src.length;out.adaptedResidual=out.anchorResidual;
  if(![out.maxDisplacement,out.minAreaRatio,out.maxAreaRatio,out.bendingEnergy,out.anchorResidual,out.canonicalMismatch,out.adaptedResidual].every(Number.isFinite))return {...out,reason:'nonfinite-metrics'};
  out.reason=out.foldovers?'mesh-inversion':out.maxDisplacement>maxShift?'excessive-displacement':out.minAreaRatio<minAreaRatio||out.maxAreaRatio>maxAreaRatio?'excessive-area-distortion':out.bendingEnergy>maxBending?'excessive-bending':out.anchorResidual>.01?'anchor-residual':null;
  out.valid=!out.reason;return out;
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={validate};else root.PoseMeshSafety={validate};
})(typeof window!=='undefined'?window:globalThis);
