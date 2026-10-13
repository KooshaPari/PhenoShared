import fs from 'node:fs/promises';
import path from 'node:path';
import {Presentation,PresentationFile,FileBlob} from '@oai/artifact-tool';
import {finalizePresentation,applyPresentationChartFont} from '/root/.codex/skills/builtins/presentations/container_tools/artifact_tool_utils.mjs';
const base='/workspace/scratch/073c2e90e4fe/ppt-proof-rebuild',skill='/root/.codex/skills/builtins/presentations';
const font='Nimbus Sans';
const d=Presentation.create({slideSize:{width:1280,height:720}});
d.theme.defaultFont=font;
d.theme.colorScheme={name:'Catalog Editorial',themeColors:{accent1:'#087F83',accent2:'#142B49',accent3:'#78919A',accent4:'#B96A47',accent5:'#BDCACE',accent6:'#5E7B69',bg1:'#FFFFFF',bg2:'#F4F7F8',tx1:'#142B49',tx2:'#4D626D',dk1:'#142B49',dk2:'#243F55',lt1:'#FFFFFF',lt2:'#F4F7F8',hlink:'#087F83',folHlink:'#5E7B69'}};
const m=d.masters.add('Catalog QA editorial master');m.background.fill='bg1';
function text(owner,name,value,x,y,w,h,size,color='tx1',bold=false){const s=owner.shapes.add({geometry:'textbox',name,position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});s.text=value;s.text.style={typeface:font,fontSize:size,color,bold};s.text.insets=0;return s;}
text(m,'fictional-disclosure','FICTIONAL DEMONSTRATION  /  CATALOG OPERATIONS',64,665,950,24,14,'tx2');
function layout(name,bg='bg1'){let l=d.layouts.add(name);l.setParentLayoutId(m.id);l.background.fill=bg;return l;}
function ph(l,type,index,name,x,y,w,h,size,color='tx1',bold=false){let s=l.placeholders.add({type,index,geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0},text:''});s.text.style={typeface:font,fontSize:size,color,bold};s.text.insets=0;return s;}
function title(l){ph(l,'title',0,'Slide title',64,64,1130,100,44,'tx1',true);}
const layouts=[];
let l=layout('01 Editorial cover','accent2');layouts.push(l);
ph(l,'subtitle',1,'Review label',64,76,1100,40,20,'#5CD5CF',true);
ph(l,'title',0,'Cover title',64,190,1030,230,80,'lt1',true);
ph(l,'body',2,'Cover description',68,458,850,110,26,'lt2');
// Dark cover footer overrides inherited white-layout footer.
text(l,'dark-footer','FICTIONAL DEMONSTRATION  /  CATALOG OPERATIONS',64,665,950,24,14,'lt2');
l=layout('02 Section opener');layouts.push(l);
ph(l,'subtitle',1,'Section number',64,84,1100,60,34,'accent1',true);
ph(l,'title',0,'Section title',64,203,1050,175,70,'tx1',true);
ph(l,'body',2,'Section introduction',68,420,780,130,28,'tx2');
l=layout('03 Executive summary');layouts.push(l);title(l);
ph(l,'subtitle',1,'Summary thesis',64,169,1100,70,27,'tx2');
ph(l,'body',2,'Headline metric',64,297,340,175,88,'accent1',true);
ph(l,'body',3,'Metric interpretation',64,466,340,90,24,'tx2');
ph(l,'body',4,'Summary explanation',472,299,730,295,28,'tx1');
l=layout('04 Evidence chart');layouts.push(l);title(l);
ph(l,'subtitle',1,'Chart explanation',64,172,1120,60,25,'tx2');
ph(l,'chart',2,'Evidence chart',64,258,820,348,24);
ph(l,'body',3,'Chart interpretation',938,271,275,290,25,'tx1');
l=layout('05 Comparison table');layouts.push(l);title(l);
ph(l,'subtitle',1,'Table explanation',64,172,1120,60,25,'tx2');
ph(l,'table',2,'Evidence table',64,265,1152,300,24);
ph(l,'body',3,'Table conclusion',64,592,1130,48,24,'accent1',true);
l=layout('06 Recommendation');layouts.push(l);title(l);
ph(l,'subtitle',1,'Decision thesis',64,172,1120,65,27,'tx2');
ph(l,'subtitle',4,'Action heading',64,281,520,46,28,'accent1',true);
ph(l,'subtitle',5,'Acceptance heading',694,281,520,46,28,'accent1',true);
ph(l,'body',2,'Recommended action',64,345,520,265,26,'tx1');
ph(l,'body',3,'Acceptance conditions',694,345,520,265,26,'tx1');
function add(l,entries){let s=d.slides.add();s.setLayout(l);s.placeholders.addFromLayout();for(const [idx,v]of entries){const p=s.placeholders.items.find(x=>x.placeholder.index===idx);p.text=v;}text(s,'page-number',String(d.slides.items.length).padStart(2,'0'),1157,665,60,24,14,l===layouts[0]?'lt2':'tx2');s.speakerNotes.text='All company names, metrics and operational results are fictional demonstration data. No customer results or actual business performance are represented.';return s;}
add(layouts[0],[[1,'QUARTERLY REVIEW / Q3 2026'],[0,'Catalog quality\nunder control'],[2,'A fictional operating review\nNorthstar Studio']]);
add(layouts[1],[[1,'01 / QUARTERLY OPERATIONS'],[0,'Quality review'],[2,'Exception rates across four equal batches\nThe next pilot tests the workflow at larger scale.']]);
add(layouts[2],[[0,'Exception rate fell from 18% to 9%'],[1,'The demonstration uses four 200-record batches with unchanged review criteria.'],[2,'50%'],[3,'Reduction in exceptions\nWeek 1 compared with Week 4'],[4,'36 exceptions fell to 18\nThe record count remained constant.\n\n86.5% of records passed review\nAcross all four batches: 692 of 800.\n\nThe final batch still needs review\nNine of 18 exceptions lack a source value.']]);
const chartSlide=add(layouts[3],[[0,'Exceptions declined in each batch'],[1,'Counts per 200 reviewed records. Categories are mutually exclusive.'],[3,'Missing sources remain the largest issue\n\nThey account for 9 of the final 18 exceptions.\n\nThe release gate keeps unresolved records out of publication.']]);
const chartSlot=chartSlide.placeholders.items.find(x=>x.placeholder.index===2);chartSlot.text='';
const chart=chartSlide.charts.add('bar',{position:{left:64,top:252,width:820,height:362},categories:['Week 1','Week 2','Week 3','Week 4'],series:[{name:'Missing source',values:[18,15,12,9],fill:'accent2'},{name:'Specification mismatch',values:[12,10,8,6],fill:'accent1'},{name:'Duplicate record',values:[6,5,4,3],fill:'accent3'}],barOptions:{direction:'column',grouping:'stacked',gapWidth:100},hasLegend:true,legend:{position:'bottom',textStyle:{fontSize:18,fill:'tx2'}},xAxis:{textStyle:{fontSize:18,fill:'tx2'},majorGridlines:null,line:{fill:'none',width:0}},yAxis:{min:0,max:40,majorUnit:10,numberFormatCode:'0',textStyle:{fontSize:18,fill:'tx2'},majorGridlines:{fill:'#DCE5E8',width:1},line:{fill:'none',width:0}},dataLabels:{showValue:true,position:'center',textStyle:{fontSize:18,fill:'#FFFFFF',bold:true}},chartFill:'none',plotAreaFill:'none'});applyPresentationChartFont(chart,{fontFamily:font});
const tableSlide=add(layouts[4],[[0,'Batch review results'],[1,'Counts and rates reconcile across four equal batches.'],[3,'800 reviewed records = 692 passing records + 108 exceptions']]);
const tableSlot=tableSlide.placeholders.items.find(x=>x.placeholder.index===2);tableSlot.text='';
const values=[['Review measure','Week 1','Week 2','Week 3','Week 4'],['Missing source','18','15','12','9'],['Specification mismatch','12','10','8','6'],['Duplicate record','6','5','4','3'],['Total exceptions','36','30','24','18'],['Passing records','164','170','176','182'],['Exception rate','18%','15%','12%','9%']];
const t=tableSlide.tables.add({rows:7,columns:5,left:64,top:260,width:1152,height:320,columnWidths:[400,188,188,188,188],values});t.borders.assign({fill:'#DCE5E8',width:1});
for(let r=0;r<7;r++)for(let c=0;c<5;c++){let cell=t.getCell(r,c);cell.fill=r===0?'accent2':r===4?'bg2':'bg1';cell.text.style={typeface:font,fontSize:23,color:r===0?'lt1':'tx1',bold:r===0||r===4};}
add(layouts[5],[[0,'A controlled pilot precedes wider release'],[1,'A larger batch will test the workflow without assuming the demonstration predicts real results.'],[4,'Proposed pilot'],[5,'Acceptance conditions'],[2,'Review 400 supplied records using the same exception categories.\n\nPublish only passing records. Keep unresolved records in a separate queue.\n\nA named owner approves each exception.'],[3,'Every finding links to a source record.\n\nReviewed = passing + exceptions.\n\nThe team retains originals and a change log.\n\nStop if source access or category rules change.']]);
await fs.mkdir(base+'/build/renders',{recursive:true});
const candidate=base+'/build/candidate.pptx';await(await PresentationFile.exportPptx(d)).save(candidate);
await finalizePresentation({workspaceDir:base,candidatePath:candidate,finalPath:base+'/output/catalog-editorial-reviewed.pptx',pythonExecutable:process.env.CODEX_PRIMARY_RUNTIME_PYTHON,integrityValidatorPath:skill+'/container_tools/inspect_presentation_package_integrity.py',layoutValidatorPath:skill+'/container_tools/inspect_presentation_layout_geometry.py',layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','5'],explicitTotalSlideCount:6,requiredNativeTableOwnerSlides:[5],requiredNativeChartOwnerSlides:[4],materializeLiteralChartWorkbooks:true,fontPolicy:{basis:'design',families:[font]},verifyArtifactToolImport:true,receiptPath:base+'/build/validation-reviewed.json'});
const final=await PresentationFile.importPptx(await FileBlob.load(base+'/output/catalog-editorial-reviewed.pptx'));
for(let i=0;i<6;i++){let png=await final.export({slide:final.slides.items[i],format:'png',scale:1});await fs.writeFile(base+`/output/slide-${i+1}.png`,new Uint8Array(await png.arrayBuffer()));}
const checks=[];for(const original of layouts){let imported=final.layouts.items.find(x=>x.name===original.name);let s=final.slides.add();s.setLayout(imported);let created=s.placeholders.addFromLayout();let tt=s.placeholders.getItem('title');tt.text='Fresh slide reuse';checks.push({layout:imported.name,count:created.length,indices:s.placeholders.items.map(x=>x.placeholder.index),nativeReuse:true});}
await(await PresentationFile.exportPptx(final)).save(base+'/build/all-six-reuse.pptx');
await fs.writeFile(base+'/output/reuse-verification.json',JSON.stringify({font,allSixLayouts:checks,originalSlides:6,newSlides:6,method:'Reimport final PPTX, insert blank slides, assign each layout, instantiate native placeholders and fill title, export again',desktopPowerPointTested:false},null,2));
const preview=await d.export({format:'webp',montage:true});await fs.writeFile(base+'/output/preview.webp',new Uint8Array(await preview.arrayBuffer()));
console.log('Six-slide build, finalization, rendering and six-layout reuse passed');
