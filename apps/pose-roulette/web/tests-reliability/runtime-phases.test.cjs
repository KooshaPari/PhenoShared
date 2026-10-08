/* L2 main-thread phase ordering; fake canvas and model worker, no inference. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync('public/masks.js','utf8');
const phases=[],posts=[];
class Canvas{
  constructor(){this.width=32;this.height=32;}
  getContext(){return {
    drawImage(){},putImageData(){},
    getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(100)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
  };}
}
class ModelWorker{
  postMessage(data){posts.push(data);queueMicrotask(()=>{
    const result=data.kind==='warm'?{id:data.id,type:'result',ready:true}:
      {id:data.id,type:'result',width:data.width,height:data.height,alpha:new Float32Array(data.width*data.height).fill(.7).buffer};
    this.onmessage({data:result});
  });}
  terminate(){}
}
const ctx={window:{},document:{currentScript:{src:'https://example.test/masks.js'},createElement:()=>new Canvas()},
  Worker:ModelWorker,URL,setTimeout,clearTimeout,Math,Number,Promise,Float32Array,Uint8Array,Uint8ClampedArray,Int32Array,Set};
vm.createContext(ctx);vm.runInContext(script,ctx);
(async()=>{
  const source=new Canvas();
  const mask=await ctx.window.PoseMasks.infer(source,null,'fast',(_message,_percent,stage)=>{if(stage)phases.push(stage);});
  assert.equal(mask.width,32);assert.equal(mask.height,32);
  assert.equal(posts.length,2);assert.equal(posts[0].kind,'warm');assert.equal(posts[1].width,384);
  const expected=['crop-ready','pixel-read','tensor-ready','worker-sent','postprocess','complete'];
  assert.deepEqual(phases,expected);
  console.log('PASS L2 main-thread crop, tensor, worker send and postprocess phases retain order');
})().catch(e=>{console.error(e);process.exitCode=1;});
