const fs=require('node:fs'),assert=require('node:assert/strict'),M=require('../public/mesh-safety.js');
(async()=>{
 const {ThinPlateSpline}=await import('data:text/javascript;base64,'+fs.readFileSync('public/vendor/thin-plate-spline-0.1.0.js').toString('base64'));
 const src=[[0,0],[100,0],[100,100],[0,100],[30,30],[70,30],[30,70],[70,70]];
 const run=dst=>{const t=new ThinPlateSpline(src,dst);return M.validate({src,dst,evaluate:p=>t.eval(p),rigid:[1,0,0,1,0,0],imageWidth:100,imageHeight:100,width:100,height:100});};
 let r=run(src);assert(r.valid,JSON.stringify(r));console.log('PASS L1 real TPS identity solver passes mesh validator');
 const dst=src.map(p=>p.slice());dst[4][0]+=.2;r=run(dst);assert(r.valid,JSON.stringify(r));console.log('PASS L1 bounded local TPS deformation passes with measured residuals');
 dst[4][0]+=50;r=run(dst);assert(!r.valid);console.log('PASS L1 unsafe TPS deformation rejected');
 fs.writeFileSync('evidence-reliability/tps.json',JSON.stringify({level:'L1',passed:3,solver:'bundled thin-plate-spline 0.1.0',unsafeExample:r},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
