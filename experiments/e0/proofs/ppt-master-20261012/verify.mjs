import fs from 'node:fs/promises';
import {FileBlob,PresentationFile} from '@oai/artifact-tool';
const base='/workspace/scratch/073c2e90e4fe/ppt-proof';
const p=await PresentationFile.importPptx(await FileBlob.load(base+'/output/native-master-demonstration.pptx'));
for(const [i,s] of p.slides.items.entries()){
 const png=await p.export({slide:s,format:'png',scale:1});
 await fs.writeFile(`${base}/build/renders/final-slide-${i+1}.png`,new Uint8Array(await png.arrayBuffer()));
}
const l=p.layouts.items.find(x=>x.name==='Demo 03 Two columns');
if(!l)throw new Error('Named layout missing after round trip');
const fresh=p.slides.add();fresh.setLayout(l);fresh.placeholders.addFromLayout();
const slots=fresh.placeholders.items;
if(slots.length!==3)throw new Error('Imported native layout reuse lost placeholders');
fresh.placeholders.getItem('title').text='Independent reuse after export';
await (await PresentationFile.exportPptx(p)).save(base+'/build/reuse-roundtrip.pptx');
await fs.writeFile(base+'/output/reuse-verification.json',JSON.stringify({importedLayout:l.name,placeholderCount:slots.length,indices:slots.map(x=>x.placeholder.index),originalSlideCount:3,reuseSlideCount:p.slides.items.length,method:'Import final PPTX, add fresh slide, assign native layout, add placeholders, set title, export again',powerPointApplicationTested:false},null,2));
console.log('Imported PPTX layout reuse passed');
