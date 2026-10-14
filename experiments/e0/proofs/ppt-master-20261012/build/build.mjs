import fs from 'node:fs/promises';
import {Presentation,PresentationFile,FileBlob} from '@oai/artifact-tool';
import {finalizePresentation,applyPresentationChartFont} from '/root/.codex/skills/builtins/presentations/container_tools/artifact_tool_utils.mjs';
const base=process.env.EDITORIAL_WORKSPACE || new URL('..',import.meta.url).pathname.replace(/\/$/,''),skill='/root/.codex/skills/builtins/presentations';
const mode=process.argv[2]||'wireframe',wire=mode==='wireframe',font='Nimbus Sans',head='Nimbus Sans Narrow';
const C={paper:'#F2EFE7',ink:'#171715',orange:'#E95B24',muted:'#676760',line:'#C8C5BA'};
const d=Presentation.create({slideSize:{width:1280,height:720}});d.theme.defaultFont=font;
d.theme.colorScheme={name:'Editorial',themeColors:{accent1:C.orange,accent2:C.ink,accent3:C.muted,accent4:'#A3A095',accent5:'#C8C5BA',accent6:'#7D795F',bg1:C.paper,bg2:'#E7E3D8',tx1:C.ink,tx2:C.muted,dk1:C.ink,dk2:C.muted,lt1:C.paper,lt2:'#FFFFFF',hlink:C.orange,folHlink:C.muted}};
const m=d.masters.add('Catalog editorial');m.background.fill=C.paper;
function txt(owner,name,value,x,y,w,h,size,color=C.ink,bold=false,family=font){let s=owner.shapes.add({geometry:'textbox',name,position:{left:x,top:y,width:w,height:h},fill:'none',line:{style:'solid',fill:'none',width:0}});s.text=value;s.text.style={typeface:family,fontSize:size,color,bold};s.text.insets=0;return s;}
function ph(l,type,i,name,x,y,w,h,size,color=C.ink,bold=false,family=font){let s=l.placeholders.add({type,index:i,geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{style:'solid',fill:wire?'#BABABA':'none',width:wire?1:0},text:''});s.name=name;s.text.style={typeface:family,fontSize:size,color,bold};s.text.insets=0;return s;}
function ly(name,bg=C.paper){let l=d.layouts.add(name);l.setParentLayoutId(m.id);l.background.fill=bg;return l;}
const L=[];
let l=ly('01 Editorial cover');L.push(l);
ph(l,'subtitle',1,'Review label',64,50,650,36,18);
ph(l,'title',0,'Cover title',58,140,690,370,156,C.ink,true,head);
ph(l,'body',2,'Description',64,561,630,100,28);
ph(l,'picture',3,'Cover artwork',766,0,514,720,24);
l=ly('02 Section opener',C.ink);L.push(l);
ph(l,'subtitle',1,'Section label',64,55,900,36,19,C.orange);
ph(l,'title',0,'Section title',58,245,1110,225,106,C.paper,true,head);
ph(l,'body',2,'Introduction',66,529,890,100,26,C.paper);
l=ly('03 Summary');L.push(l);
ph(l,'title',0,'Summary title',58,52,1100,100,61,C.ink,true,head);
ph(l,'body',1,'Summary metric',55,217,680,210,180,C.orange,true,head);
ph(l,'subtitle',2,'Metric label',66,421,650,95,32);
ph(l,'body',3,'Explanation',790,240,424,370,32);
l=ly('04 Trend chart');L.push(l);
ph(l,'title',0,'Chart title',58,51,950,90,61,C.ink,true,head);
ph(l,'subtitle',1,'Chart caption',65,151,1050,46,23,C.muted);
ph(l,'chart',2,'Trend chart',54,250,831,355,24);
ph(l,'body',3,'Trend finding',951,273,265,150,91,C.orange,true,head);
ph(l,'body',4,'Trend meaning',952,431,257,140,29);
l=ly('05 Exception table');L.push(l);
ph(l,'title',0,'Table title',58,51,1050,90,61,C.ink,true,head);
ph(l,'subtitle',1,'Table caption',65,151,1050,48,23,C.muted);
ph(l,'table',2,'Exception table',63,241,1151,336,24);
ph(l,'body',3,'Table result',64,609,1150,45,25);
l=ly('06 Recommendation');L.push(l);
ph(l,'title',0,'Recommendation title',58,51,1100,90,61,C.ink,true,head);
ph(l,'body',1,'Pilot quantity',55,226,600,201,150,C.orange,true,head);
ph(l,'subtitle',2,'Pilot label',64,400,600,110,32);
ph(l,'body',3,'Acceptance conditions',750,228,454,393,31);
function add(i,entries){let s=d.slides.add();s.setLayout(L[i]);s.placeholders.addFromLayout();for(let [idx,v]of entries){let p=s.placeholders.items.find(x=>x.placeholder.index===idx);p.text=v;}txt(s,'disclosure',wire?'STRUCTURAL DRAFT / FICTIONAL DATA':'FICTIONAL OPERATING REVIEW',64,677,950,24,13,i===1?C.paper:C.muted);txt(s,'page',String(i+1).padStart(2,'0'),1160,670,50,28,17,i===1?C.paper:C.muted);s.speakerNotes.text='Fictional demonstration. All operating results invented for sample. Design direction: AI dream concept with editorial working direction chosen for this draft, user acceptance pending, interpreted as editable typography with generated artwork as a separate raster asset. External references: https://www.behance.net/gallery/237204911/Pitch-Deck-Presentation-Template oversized black white orange typography and asymmetry; https://www.behance.net/gallery/122255733/Studio-Pitch-Deck generous whitespace and metadata. General design principles, no licensed assets copied. Fresh fictional sample, no previous client work.';return s;}
const cover=add(0,[[1,'CATALOG OPERATIONS / 2026'],[0,'Catalog\nin focus'],[2,'An operating review\nNorthstar Studio'],[3,wire?'ARTWORK SLOT\nType-free ceramic + steel still life':'']]);
add(1,[[1,'01 / REVIEW'],[0,'Less rework'],[2,'Four equal batches.\nThe same review criteria.']]);
add(2,[[0,'The review at a glance'],[1,'86.5%'],[2,'692 of 800 records passed review'],[3,'108 records need attention.\n\nThe final batch contains 18 exceptions, down from 36 in the first.\n\nEvery batch contains 200 records.']]);
let cs=add(3,[[0,'Exceptions fell by half'],[1,'Exceptions per 200 records. Four consecutive fictional batches.'],[2,wire?'NATIVE CHART\n36 / 30 / 24 / 18':''],[3,'50%'],[4,'Fewer exceptions\nBatch 1 to Batch 4']]);
let ts=add(4,[[0,'What still needs attention'],[1,'Mutually exclusive categories. Counts reconcile for each batch.'],[2,wire?'NATIVE TABLE\nCategory / B1 / B2 / B3 / B4':''],[3,'800 reviewed = 692 passing + 108 exceptions']]);
add(5,[[0,'The next pilot'],[1,'400'],[2,'records proposed for the next review'],[3,'Each finding links to its source.\n\nUnresolved records stay out of publication.\n\nA named owner signs off on exceptions.\n\nStop if source access or review rules change.']]);
if(!wire){
 const asset=process.env.EDITORIAL_ART || base+'/assets/cover-art.jpg';if(asset){let bytes=await fs.readFile(asset);cover.images.add({blob:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),contentType:'image/jpeg',alt:'AI-generated abstract ceramic and steel still life, decorative fictional scene',fit:'cover',crop:{left:0.53,top:0,right:0,bottom:0},position:{left:766,top:0,width:514,height:720}});}
 const chart=cs.charts.add('bar',{position:{left:54,top:239,width:831,height:374},categories:['Batch 1','Batch 2','Batch 3','Batch 4'],series:[{name:'Exceptions',values:[36,30,24,18],fill:C.ink,points:[{idx:3,fill:C.orange}]}],barOptions:{direction:'column',grouping:'clustered',gapWidth:120},hasLegend:false,xAxis:{textStyle:{fontSize:23,fill:C.muted},majorGridlines:null,line:{style:'solid',fill:'none',width:0}},yAxis:{min:0,max:40,majorUnit:10,textStyle:{fontSize:20,fill:C.muted},majorGridlines:{style:'solid',fill:C.line,width:1},line:{style:'solid',fill:'none',width:0}},dataLabels:{showValue:true,position:'outEnd',textStyle:{fontSize:27,fill:C.ink,bold:true}},chartFill:'none',plotAreaFill:'none'});applyPresentationChartFont(chart,{fontFamily:font});
 const values=[['Exception type','Batch 1','Batch 2','Batch 3','Batch 4'],['Missing source','18','15','12','9'],['Specification mismatch','12','10','8','6'],['Duplicate record','6','5','4','3'],['Total exceptions','36','30','24','18'],['Passing records','164','170','176','182']];
 const t=ts.tables.add({rows:6,columns:5,left:63,top:241,width:1151,height:336,columnWidths:[411,185,185,185,185],values});t.borders.assign({style:'solid',fill:C.line,width:0.6});for(let r=0;r<6;r++)for(let c=0;c<5;c++){let cell=t.getCell(r,c);cell.fill=r===0?C.ink:r>=4?'#E7E3D8':C.paper;cell.text.style={typeface:font,fontSize:25,color:r===0?C.paper:C.ink,bold:r===0||r===4};}
}
await fs.mkdir(base+'/output',{recursive:true});
if(wire){await(await PresentationFile.exportPptx(d)).save(base+'/build/wireframe.pptx');let b=await d.export({format:'webp',montage:true});await fs.writeFile(base+'/output/wireframe.webp',new Uint8Array(await b.arrayBuffer()));await fs.writeFile(base+'/build/wireframe.json',JSON.stringify(d.toProto()));console.log('Wireframe rendered');}
else {let candidate=base+'/build/candidate.pptx';await(await PresentationFile.exportPptx(d)).save(candidate);await finalizePresentation({workspaceDir:base,candidatePath:candidate,finalPath:base+'/output/catalog-editorial-compact.pptx',pythonExecutable:process.env.CODEX_PRIMARY_RUNTIME_PYTHON,integrityValidatorPath:skill+'/container_tools/inspect_presentation_package_integrity.py',layoutValidatorPath:skill+'/container_tools/inspect_presentation_layout_geometry.py',layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','5'],explicitTotalSlideCount:6,requiredNativeTableOwnerSlides:[5],requiredNativeChartOwnerSlides:[4],materializeLiteralChartWorkbooks:true,fontPolicy:{basis:'design',families:[font,head]},verifyArtifactToolImport:true,receiptPath:base+'/build/validation-compact.json'});
let final=await PresentationFile.importPptx(await FileBlob.load(base+'/output/catalog-editorial-compact.pptx'));for(let i=0;i<6;i++){let b=await final.export({slide:final.slides.items[i],format:'png',scale:1});await fs.writeFile(base+'/output/slide-'+(i+1)+'.png',new Uint8Array(await b.arrayBuffer()));}
let b=await final.export({format:'webp',montage:true});await fs.writeFile(base+'/output/preview.webp',new Uint8Array(await b.arrayBuffer()));
let checks=[];for(let original of L){let l=final.layouts.items.find(x=>x.name===original.name),s=final.slides.add();s.setLayout(l);let ps=s.placeholders.addFromLayout();s.placeholders.getItem('title').text='Fresh slide';checks.push({layout:l.name,createdPlaceholders:ps.length,indices:ps.map(x=>x.placeholder.index)});}await(await PresentationFile.exportPptx(final)).save(base+'/build/reuse.pptx');await fs.writeFile(base+'/output/reuse-verification.json',JSON.stringify({checks,desktopPowerPointTested:false,originalSlideCount:6},null,2));console.log('Final deck rendered and all six layouts reused');
}

