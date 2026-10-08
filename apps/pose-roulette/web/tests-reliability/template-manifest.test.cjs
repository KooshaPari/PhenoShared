/* Actual export handlers with synthetic encoder output; no codec/device claim. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync('public/camera.js','utf8');
const start=source.indexOf('  async function templateManifest('),end=source.indexOf("  $('makeTemplatePack').addEventListener",start);
assert(start>=0&&end>start);
function harness(crypto=webcrypto){
 const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,{value:'',checked:false,children:[],replaceChildren(){this.children=[];},appendChild(x){this.children.push(x);}});return elements.get(id);};
 const ref=new Blob(['unaltered reference'],{type:'image/webp'}),shot=new Blob(['unaltered shot'],{type:'image/jpeg'}),cutout=new Blob(['cutout'],{type:'image/webp'});
 const S={shot,pose:{id:'p',blob:ref,name:'Observed pose'},spin:{winner:'p'},templateURLs:[],templateVersion:0};
 const prep={cutout};let counter=0;
 const context={timeout:p=>p,Blob,Uint8Array,Array,JSON,Date,crypto,S,$,extFor:b=>b.type.includes('webp')?'webp':b.type.includes('webm')?'webm':'jpg',window:{PoseDeck:{get:()=>({prep})}},document:{querySelector:sel=>sel.includes('app-version')?{content:'test'}:{dataset:{style:'snap'}},createElement:()=>({})},URL:{createObjectURL:()=>`blob:${++counter}`,revokeObjectURL(){}},PoseRecap:{supported:()=>true,create:async({options})=>({blob:new Blob([options.segment.fileBase],{type:'video/webm'}),name:options.segment.fileBase+'.webm',duration:(options.segment.end-options.segment.start)/1000,width:720,height:1280,sound:false,renderedFrames:1,warning:'Slow render fixture'})}};
 vm.createContext(context);vm.runInContext(source.slice(start,end)+'\nthis.build=makeTemplatePack;this.manifest=templateManifest;',context);return {context,S,prep,shot,ref,cutout,$};
}
test('pack records exact names, timings and original-byte hashes including cutout',async()=>{
 const h=harness();await h.context.build();assert.equal(h.S.templateBusy,false);assert.equal(h.S.templatePack.length,7);
 const m=JSON.parse(await h.S.templatePack.at(-1).blob.text());assert.equal(m.integrity,'sha256');assert.equal(m.files.length,6);
 assert.deepEqual(m.order,Array.from(h.S.templatePack.slice(0,-1),x=>x.name));assert.equal(m.files[0].clip.startMs,0);assert.equal(m.files[2].clip.endMs,8200);assert.equal(m.files[0].clip.silent,true);assert.equal(m.files[0].clip.warning,'Slow render fixture');
 for(let i=0;i<m.files.length;i++){const blob=h.S.templatePack[i].blob;assert.equal(m.files[i].bytes,blob.size);assert.equal(m.files[i].sha256,createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex'));}
 assert.equal(h.S.templatePack[3].blob,h.ref);assert.equal(h.S.templatePack[4].blob,h.shot);assert.equal(m.files[5].name,'06-subject-cutout.webp');assert.match(h.$('templatePackStatus').textContent,/rendered slowly/);
});
test('missing digest is explicit and preserves usable media',async()=>{
 const h=harness(null);await h.context.build();const m=JSON.parse(await h.S.templatePack.at(-1).blob.text());assert.equal(m.integrity,'unavailable');assert(m.files.every(x=>x.sha256===null));
});
test('cancelled pack cannot publish after pending checksum finishes',async()=>{
 let release,started;const waiting=new Promise(r=>started=r);
 const h=harness({subtle:{digest(){started();return new Promise(r=>release=r);}}});const pending=h.context.build();await waiting;h.S.templateVersion++;h.S.templateBusy=false;release(new Uint8Array(32).buffer);await pending;assert.equal(h.S.templatePack,undefined);assert.equal(h.$('templatePackActions').hidden,true);
});
