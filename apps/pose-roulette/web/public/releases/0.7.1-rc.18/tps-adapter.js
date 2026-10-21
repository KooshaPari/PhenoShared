/* Optional TPS display warp adapter.
 * Uses a locally vendored, mechanically transpiled copy of the MIT-licensed
 * `thin-plate-spline` 0.1.0 package. No CDN is required at camera time.
 * Failure is non-fatal: the camera falls back to rigid registration.
 * Package: https://www.npmjs.com/package/thin-plate-spline (0.1.0)
 */
(()=>{'use strict';
  const MODULE='./vendor/thin-plate-spline-0.1.0.js';
  let loading=null,mod=null,lastError=null,lastValidation=null;
  async function load(){
    if(mod)return mod;
    if(!loading)loading=import(MODULE).then(m=>{mod=m;lastError=null;return m;}).catch(e=>{lastError=e;loading=null;throw e;});
    return loading;
  }
  function good(points){return Array.isArray(points)&&points.length>=3&&points.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]));}
  async function render(image,src,dst,width,height,{cols=10,rows=14,marginX=.18,marginY=.12,rigidMatrix=null}={}){
    if(!image||!good(src)||!good(dst)||src.length!==dst.length)throw new Error('TPS anchors are incomplete.');
    if(width<2||height<2||width*height>5000000)throw new Error('TPS output dimensions are invalid.');
    const m=await load();
    if(typeof m.renderGarmentWarp!=='function')throw new Error('TPS renderer is unavailable.');
    const solver=new m.ThinPlateSpline(src,dst);
    lastValidation=PoseMeshSafety.validate({evaluate:p=>solver.eval(p),rigid:rigidMatrix,src,dst,imageWidth:image.width,imageHeight:image.height,width,height,cols,rows,marginX,marginY});
    if(!lastValidation.valid){lastError=new Error('TPS rejected: '+lastValidation.reason);throw lastError;}
    lastError=null;return m.renderGarmentWarp(image,src,dst,width,height,{cols,rows},marginX,marginY);
  }
  window.PoseTPS={render,validation:()=>lastValidation,warm:()=>load().then(()=>true),available:()=>!!mod,error:()=>lastError?.message||null,module:MODULE};
})();
