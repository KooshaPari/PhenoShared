/* Compare mask pruning against a small independent oracle, then exercise the 1280px bound. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{},Uint8Array,Uint8ClampedArray,Int32Array,Float32Array,Math,Number};
vm.createContext(context);vm.runInContext(fs.readFileSync('public/masks.js','utf8'),context);
const prune=context.window.PoseMasks.pruneNoise;
function mask(w,h,alpha){
  const data=new Uint8ClampedArray(w*h*4);
  alpha.forEach((a,i)=>{data[i*4+3]=a;});
  return {width:w,height:h,getContext(){return {
    getImageData(){return {data:new Uint8ClampedArray(data)};},
    putImageData(im){data.set(im.data);}
  };},alpha(){return Uint8Array.from({length:w*h},(_,i)=>data[i*4+3]);}};
}
const BODY=[11,12,13,14,15,16,23,24,25,26,27,28];
function oracle(alpha,w,h,points=[]){
  const result=Uint8Array.from(alpha),seen=new Set(),components=[];
  for(let i=0;i<w*h;i++){
    if(seen.has(i)||alpha[i]<105)continue;
    const ids=[],queue=[i];seen.add(i);
    for(let q=0;q<queue.length;q++){
      const v=queue[q],x=v%w;ids.push(v);
      for(const j of [x?v-1:-1,x<w-1?v+1:-1,v-w,v+w])if(j>=0&&j<w*h&&!seen.has(j)&&alpha[j]>=105){seen.add(j);queue.push(j);}
    }
    components.push(ids);
  }
  if(!components.length)return result;
  const total=components.reduce((sum,c)=>sum+c.length,0);
  const largest=components.reduce((a,b)=>b.length>a.length?b:a);
  const joints=BODY.map(i=>points[i]).filter(p=>p&&p.visibility>=.35&&p.visibility<=1&&p.presence>=.35&&p.presence<=1&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)
    .map(p=>[Math.round(p.x*(w-1)),Math.round(p.y*(h-1))]);
  for(const ids of components){
    const near=ids.some(q=>joints.some(([x,y])=>Math.abs(q%w-x)<=5&&Math.abs(Math.floor(q/w)-y)<=5));
    if(ids!==largest&&ids.length<Math.max(48,total*.012)&&!near)for(const q of ids)result[q]=0;
  }
  return result;
}
let seed=12345;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
for(let caseNo=0;caseNo<80;caseNo++){
  const w=5+Math.floor(random()*28),h=5+Math.floor(random()*28),alpha=Uint8Array.from({length:w*h},()=>random()<.42?Math.floor(random()*256):0),points=[];
  if(caseNo%2===0)points[11]={x:random(),y:random(),visibility:.9,presence:.9};
  const actual=mask(w,h,alpha);prune(actual,points);
  assert.deepEqual(actual.alpha(),oracle(alpha,w,h,points),`case ${caseNo}`);
}
const w=1280,h=1280,checker=Uint8Array.from({length:w*h},(_,i)=>((Math.floor(i/w)+i%w)%2)?255:0);
const fragmented=mask(w,h,checker);prune(fragmented);
assert.equal(fragmented.alpha().reduce((n,a)=>n+(a>=105),0),1,'equal-sized islands keep the first encountered one');
console.log('PASS L2 pruning matches oracle on 80 masks and bounds 819,200 fragmented islands at 1280px');
