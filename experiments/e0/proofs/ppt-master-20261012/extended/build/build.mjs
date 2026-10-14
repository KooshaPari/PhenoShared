import fs from 'node:fs/promises';
import {Presentation,PresentationFile,FileBlob} from '@oai/artifact-tool';
import {finalizePresentation,applyPresentationChartFont} from '/root/.codex/skills/builtins/presentations/container_tools/artifact_tool_utils.mjs';

const base=new URL('..',import.meta.url).pathname.replace(/\/$/,'');
const skill='/root/.codex/skills/builtins/presentations';
const wire=process.argv[2]==='wireframe';
const font='Nimbus Sans',head='Nimbus Sans Narrow';
const C={paper:'#F2EFE7',ink:'#171715',orange:'#E95B24',muted:'#676760',line:'#C8C5BA'};
const d=Presentation.create({slideSize:{width:1280,height:720}});
d.theme.defaultFont=font;
d.theme.colorScheme={name:'Editorial',themeColors:{accent1:C.orange,accent2:C.ink,accent3:C.muted,accent4:'#A3A095',accent5:C.line,accent6:'#7D795F',bg1:C.paper,bg2:'#E7E3D8',tx1:C.ink,tx2:C.muted,dk1:C.ink,dk2:C.muted,lt1:C.paper,lt2:'#FFFFFF',hlink:C.orange,folHlink:C.muted}};
const master=d.masters.add('Catalog editorial');master.background.fill=C.paper;
function txt(owner,name,value,x,y,w,h,size,color=C.ink,bold=false,family=font){
  let s=owner.shapes.add({geometry:'textbox',name,position:{left:x,top:y,width:w,height:h},fill:'none',line:{style:'solid',fill:'none',width:0}});
  s.text=value;s.text.style={typeface:family,fontSize:size,color,bold};s.text.insets=0;return s;
}
function ph(l,type,i,name,x,y,w,h,size,color=C.ink,bold=false,family=font){
  let s=l.placeholders.add({type,index:i,geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{style:'solid',fill:wire?C.line:'none',width:wire?1:0},text:''});
  s.name=name;s.text.style={typeface:family,fontSize:size,color,bold};s.text.insets=0;return s;
}
const L=[];
function ly(name,bg=C.paper){let l=d.layouts.add(name);l.setParentLayoutId(master.id);l.background.fill=bg;L.push(l);return l;}
let l=ly('01 Editorial cover');
ph(l,'subtitle',1,'Review label',64,50,650,36,18);
ph(l,'title',0,'Cover title',58,140,690,370,156,C.ink,true,head);
ph(l,'body',2,'Description',64,561,630,100,28);
ph(l,'picture',3,'Cover artwork',766,0,514,720,24);
l=ly('02 Dark opener',C.ink);
ph(l,'subtitle',1,'Section label',64,55,900,36,19,C.orange);
ph(l,'title',0,'Section title',58,245,1110,225,106,C.paper,true,head);
ph(l,'body',2,'Introduction',66,529,890,100,26,C.paper);
l=ly('03 Result');
ph(l,'title',0,'Summary title',58,52,1100,100,61,C.ink,true,head);
ph(l,'body',1,'Summary metric',55,217,680,210,180,C.orange,true,head);
ph(l,'subtitle',2,'Metric label',66,421,650,95,32);
ph(l,'body',3,'Explanation',790,240,424,370,32);
l=ly('04 Review basis',C.orange);
ph(l,'title',0,'Basis title',58,52,1100,100,61,C.ink,true,head);
ph(l,'body',1,'Batch count',50,190,400,220,179,C.ink,true,head);
ph(l,'subtitle',2,'Batch label',63,416,420,90,34,C.ink);
ph(l,'body',3,'Review criteria',558,190,645,368,33,C.ink);
ph(l,'body',4,'Denominator',63,568,1090,65,25,C.ink);
l=ly('05 Trend chart');
ph(l,'title',0,'Chart title',58,51,950,90,61,C.ink,true,head);
ph(l,'subtitle',1,'Chart caption',65,151,1050,46,23,C.muted);
ph(l,'chart',2,'Trend chart',54,250,831,355,24);
ph(l,'body',3,'Trend finding',951,273,265,150,91,C.orange,true,head);
ph(l,'body',4,'Trend meaning',952,431,257,140,29);
l=ly('06 Exception composition',C.ink);
ph(l,'title',0,'Composition title',58,51,1100,90,61,C.paper,true,head);
ph(l,'subtitle',1,'Composition caption',65,151,1050,45,23,C.paper);
ph(l,'chart',2,'Composition chart',60,235,1140,355,24);
ph(l,'body',3,'Composition result',64,604,1100,45,25,C.paper);
l=ly('07 Exact counts');
ph(l,'title',0,'Table title',58,51,1050,90,61,C.ink,true,head);
ph(l,'subtitle',1,'Table caption',65,151,1050,48,23,C.muted);
ph(l,'table',2,'Exception table',63,241,1151,336,24);
ph(l,'body',3,'Table result',64,609,1150,45,25);
l=ly('08 Record example',C.ink);
ph(l,'subtitle',1,'Record label',64,56,750,32,20,C.orange);
ph(l,'title',0,'Record title',58,121,1140,116,67,C.paper,true,head);
ph(l,'body',2,'Record identification',65,282,570,190,35,C.paper);
ph(l,'body',3,'Disposition',718,282,475,220,35,C.paper);
ph(l,'body',4,'Record note',65,546,1100,75,25,C.paper);
l=ly('09 Review control');
ph(l,'title',0,'Control title',58,50,1130,100,61,C.ink,true,head);
ph(l,'subtitle',1,'Control subtitle',63,147,1100,48,23,C.muted);
for(let j=0;j<4;j++){
  ph(l,'body',j+2,'Stage number '+(j+1),59,206+j*104,175,95,91,j===3?C.orange:C.ink,true,head);
  ph(l,'body',j+6,'Stage description '+(j+1),271,236+j*104,920,65,32,j===3?C.orange:C.ink,j===3);
}
l=ly('10 Pilot',C.orange);
ph(l,'title',0,'Pilot title',58,51,1100,90,61,C.ink,true,head);
ph(l,'body',1,'Pilot quantity',55,226,600,201,150,C.ink,true,head);
ph(l,'subtitle',2,'Pilot label',64,400,600,110,32);
ph(l,'body',3,'Acceptance conditions',750,228,454,393,31);
l=ly('11 Decision gates',C.ink);
ph(l,'subtitle',1,'Gate label',63,49,1100,40,21,C.orange);
ph(l,'title',0,'Gate title',58,107,1110,110,68,C.paper,true,head);
ph(l,'body',2,'Release count',54,241,600,224,184,C.orange,true,head);
ph(l,'body',3,'Release label',65,457,530,125,34,C.paper);
ph(l,'body',4,'Trace gate',684,278,524,118,33,C.paper);
ph(l,'body',5,'Measure gate',684,435,524,137,33,C.paper);
l=ly('12 Reuse guide');
ph(l,'title',0,'Guide title',58,51,1100,90,61,C.ink,true,head);
ph(l,'subtitle',1,'Guide intro',65,145,1080,60,26,C.muted);
ph(l,'body',2,'Guide layouts',65,238,530,325,30);
ph(l,'body',3,'Guide objects',676,238,520,325,30);
ph(l,'body',4,'Guide footnote',65,605,1100,45,23,C.muted);

function add(layout,entries){
  let s=d.slides.add();s.setLayout(L[layout]);s.placeholders.addFromLayout();
  for(let [idx,v] of entries){let p=s.placeholders.items.find(x=>x.placeholder.index===idx);p.text=v;}
  let dark=[1,5,7,10].includes(layout),number=d.slides.items.length;
  const footerColor=dark?C.paper:[3,9].includes(layout)?C.ink:C.muted;
  txt(s,'disclosure',wire?'STRUCTURAL DRAFT / FICTIONAL DATA':'FICTIONAL OPERATING REVIEW',64,677,950,24,13,footerColor);
  txt(s,'page',String(number).padStart(2,'0'),1160,670,50,28,17,footerColor);
  s.speakerNotes.text='Fictional demonstration. All operating results and example records invented for sample. Generated still-life art is decorative raster on cover; text, charts and tables are native editable PowerPoint objects. External references consulted for broad presentation design conventions: https://pitch.com/templates/collections/Design and https://www.behance.net/gallery/122255733/Studio-Pitch-Deck. No template or licensed imagery copied. Desktop PowerPoint behavior untested.';
  return s;
}
const cover=add(0,[[1,'CATALOG OPERATIONS / 2026'],[0,'Catalog\nin focus'],[2,'An operating review\nNorthstar Studio'],[3,wire?'DECORATIVE ARTWORK SLOT':'']]);
add(1,[[1,'01 / REVIEW'],[0,'Fewer exceptions'],[2,'Four equal batches.\nThe same review criteria.']]);
add(2,[[0,'The review at a glance'],[1,'86.5%'],[2,'692 of 800 records passed review'],[3,'108 records need attention.\n\nThe final batch contains 18 exceptions, down from 36 in the first.\n\nEvery batch contains 200 records.']]);
add(3,[[0,'The review basis'],[1,'800'],[2,'records across four equal batches'],[3,'A reviewer checks each record against its source.\n\nOne primary exception category per failed record.\n\nA passing record clears all checks.'],[4,'Four consecutive batches of 200. The criteria stay constant across the comparison.']]);
const trend=add(4,[[0,'Exceptions fell by half'],[1,'Exceptions per 200 records. Four consecutive fictional batches.'],[2,wire?'NATIVE CHART\n36 / 30 / 24 / 18':''],[3,'50%'],[4,'Fewer exceptions\nBatch 1 to Batch 4']]);
const composition=add(5,[[0,'Missing sources are the largest issue'],[1,'Total exceptions by primary category across 800 records.'],[2,wire?'NATIVE CHART\n54 / 36 / 18':''],[3,'54 + 36 + 18 = 108 exceptions']]);
const table=add(6,[[0,'What still needs attention'],[1,'Mutually exclusive categories. Counts reconcile for each batch.'],[2,wire?'NATIVE TABLE\nCategory / B1 / B2 / B3 / B4':''],[3,'800 reviewed = 692 passing + 108 exceptions']]);
add(7,[[1,'EXAMPLE RECORD / FICTIONAL'],[0,'NS-0427 remains on hold'],[2,'Item: ceramic vessel\nBatch 4\nStatus: exception'],[3,'Missing source image\nOwner: catalog reviewer\nDecision: hold'],[4,'The reviewer records the absent source and requests evidence before release. This record is illustrative, not a real client item.']]);
add(8,[[0,'A decision for every record'],[1,'Each exception keeps a source trail and an accountable owner.'],[2,'01'],[3,'02'],[4,'03'],[5,'04'],[6,'Intake: identify the source and capture its version'],[7,'Check: compare title, specifications and duplicate keys'],[8,'Resolve: attach evidence or retain the hold'],[9,'Sign off: owner records the publication decision']]);
add(9,[[0,'The next pilot'],[1,'400'],[2,'records proposed in two equal batches'],[3,'Each finding links to its source.\n\nUnresolved records stay out of publication.\n\nA named owner signs off on exceptions.\n\nStop if source access or review rules change.']]);
add(10,[[1,'PROPOSED / NOT OBSERVED'],[0,'Pilot decision gates'],[2,'ZERO'],[3,'unresolved records enter publication'],[4,'Trace\nEvery finding links to a source and owner'],[5,'Measure\nCompare exceptions per 200 with the same rules']]);
add(11,[[0,'Built to be reused'],[1,'Twelve custom layouts with native placeholders.'],[2,'Replace title and body text in the layouts.\n\nAdd a fresh slide from the required layout.\n\nReplace fictional data and labels for client use.'],[3,'Update native chart data and the table together.\n\nReplace decorative cover art separately.\n\nCheck fonts and spacing in desktop PowerPoint.'],[4,'This demonstration is a PPTX. It is not a POTX or previous client work.']]);

await fs.mkdir(base+'/output',{recursive:true});
if(wire){
  await(await PresentationFile.exportPptx(d)).save(base+'/build/storyboard.pptx');
  let b=await d.export({format:'webp',montage:true});
  await fs.writeFile(base+'/output/storyboard.webp',new Uint8Array(await b.arrayBuffer()));
  console.log('12-slide storyboard rendered');
}else{
  let bytes=await fs.readFile(new URL('../../assets/cover-art.jpg',import.meta.url));
  cover.images.add({blob:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),contentType:'image/jpeg',alt:'AI-generated ceramic and steel still life, decorative fictional scene',fit:'cover',crop:{left:0.53,top:0,right:0,bottom:0},position:{left:766,top:0,width:514,height:720}});
  const trendChart=trend.charts.add('bar',{position:{left:54,top:239,width:831,height:374},categories:['Batch 1','Batch 2','Batch 3','Batch 4'],series:[{name:'Exceptions',values:[36,30,24,18],fill:C.ink,points:[{idx:3,fill:C.orange}]}],barOptions:{direction:'column',grouping:'clustered',gapWidth:120},hasLegend:false,xAxis:{textStyle:{fontSize:23,fill:C.muted},majorGridlines:null,line:{style:'solid',fill:'none',width:0}},yAxis:{min:0,max:40,majorUnit:10,textStyle:{fontSize:20,fill:C.muted},majorGridlines:{style:'solid',fill:C.line,width:1},line:{style:'solid',fill:'none',width:0}},dataLabels:{showValue:true,position:'outEnd',textStyle:{fontSize:27,fill:C.ink,bold:true}},chartFill:'none',plotAreaFill:'none'});applyPresentationChartFont(trendChart,{fontFamily:font});
  const mixChart=composition.charts.add('bar',{position:{left:60,top:233,width:1120,height:350},categories:['Duplicate','Spec mismatch','Missing source'],series:[{name:'Exceptions',values:[18,36,54],fill:C.orange}],barOptions:{direction:'bar',grouping:'clustered',gapWidth:100},hasLegend:false,xAxis:{min:0,max:60,majorUnit:20,textStyle:{fontSize:19,fill:C.paper},majorGridlines:{style:'solid',fill:C.muted,width:1},line:{style:'solid',fill:'none',width:0}},yAxis:{textStyle:{fontSize:25,fill:C.paper},majorGridlines:null,line:{style:'solid',fill:'none',width:0}},dataLabels:{showValue:true,position:'outEnd',textStyle:{fontSize:27,fill:C.paper,bold:true}},chartFill:'none',plotAreaFill:'none'});applyPresentationChartFont(mixChart,{fontFamily:font});
  const values=[['Exception type','Batch 1','Batch 2','Batch 3','Batch 4'],['Missing source','18','15','12','9'],['Specification mismatch','12','10','8','6'],['Duplicate record','6','5','4','3'],['Total exceptions','36','30','24','18'],['Passing records','164','170','176','182']];
  const t=table.tables.add({rows:6,columns:5,left:63,top:241,width:1151,height:336,columnWidths:[411,185,185,185,185],values});
  t.borders.assign({style:'solid',fill:C.line,width:0.6});
  for(let r=0;r<6;r++)for(let c=0;c<5;c++){let cell=t.getCell(r,c);cell.fill=r===0?C.ink:r>=4?'#E7E3D8':C.paper;cell.text.style={typeface:font,fontSize:25,color:r===0?C.paper:C.ink,bold:r===0||r===4};}
  const candidate=base+'/build/candidate.pptx';
  await(await PresentationFile.exportPptx(d)).save(candidate);
  const finalPath=base+'/output/catalog-editorial-expanded-v4.pptx';
  await finalizePresentation({workspaceDir:base,candidatePath:candidate,finalPath,pythonExecutable:process.env.CODEX_PRIMARY_RUNTIME_PYTHON,integrityValidatorPath:skill+'/container_tools/inspect_presentation_package_integrity.py',layoutValidatorPath:skill+'/container_tools/inspect_presentation_layout_geometry.py',layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','7'],explicitTotalSlideCount:12,requiredNativeTableOwnerSlides:[7],requiredNativeChartOwnerSlides:[5,6],materializeLiteralChartWorkbooks:true,fontPolicy:{basis:'design',families:[font,head]},verifyArtifactToolImport:true,receiptPath:base+'/build/validation-v4.json'});
  const final=await PresentationFile.importPptx(await FileBlob.load(finalPath));
  for(let i=0;i<12;i++){let b=await final.export({slide:final.slides.items[i],format:'png',scale:1});await fs.writeFile(base+'/output/slide-'+String(i+1).padStart(2,'0')+'.png',new Uint8Array(await b.arrayBuffer()));}
  let b=await final.export({format:'webp',montage:true});await fs.writeFile(base+'/output/preview.webp',new Uint8Array(await b.arrayBuffer()));
  const checks=[];
  for(let original of L){let layout=final.layouts.items.find(x=>x.name===original.name),s=final.slides.add();s.setLayout(layout);let ps=s.placeholders.addFromLayout();s.placeholders.getItem('title').text='Fresh slide';checks.push({layout:layout.name,createdPlaceholders:ps.length,indices:ps.map(x=>x.placeholder.index)});}
  await(await PresentationFile.exportPptx(final)).save(base+'/build/reuse.pptx');
  await fs.writeFile(base+'/output/reuse-verification.json',JSON.stringify({checks,desktopPowerPointTested:false,originalSlideCount:12},null,2));
  console.log('12-slide PPTX rendered; all 12 layouts reused after reimport');
}
