import fs from 'node:fs/promises';
import path from 'node:path';
import { Presentation, PresentationFile } from '@oai/artifact-tool';
import { resolvePresentationFont, finalizePresentation } from '/root/.codex/skills/builtins/presentations/container_tools/artifact_tool_utils.mjs';

const workspaceDir='/workspace/scratch/073c2e90e4fe/ppt-proof';
const skillDir='/root/.codex/skills/builtins/presentations';
const font=resolvePresentationFont();
const deck=Presentation.create({slideSize:{width:1280,height:720}});
const master=deck.masters.add('Demonstration navy and white');
master.background.fill='#FFFFFF';

function slot(layout,type,index,position,size,bold=false){
  const shape=layout.placeholders.add({type,index,geometry:'textbox',position,fill:'none',line:{fill:'none',width:0},text:''});
  shape.text.style={typeface:font,fontSize:size,bold,color:'#142B49'};
  shape.text.insets=0;
  return shape;
}
function layout(name){const l=deck.layouts.add(name);l.setParentLayoutId(master.id);return l;}
const title=layout('Demo 01 Title');
slot(title,'title',0,{left:96,top:220,width:1088,height:150},64,true);
slot(title,'subtitle',1,{left:96,top:402,width:1088,height:115},28);
const body=layout('Demo 02 Title and body');
slot(body,'title',0,{left:96,top:72,width:1088,height:95},46,true);
slot(body,'body',1,{left:96,top:218,width:1088,height:350},30);
const comparison=layout('Demo 03 Two columns');
slot(comparison,'title',0,{left:96,top:72,width:1088,height:95},46,true);
slot(comparison,'body',1,{left:96,top:218,width:496,height:350},28);
slot(comparison,'body',2,{left:688,top:218,width:496,height:350},28);

function example(l,texts){
 const s=deck.slides.add();s.setLayout(l);s.placeholders.addFromLayout();
 const ph=s.placeholders.items;
 for(const [idx,text] of texts) {const p=ph.find(x=>x.placeholder.index===idx);if(!p)throw new Error('Missing placeholder '+idx);p.text=text;}
 s.speakerNotes.text='Fictional demonstration content. This deck demonstrates reusable layouts and contains no client work or customer claims.';
 return s;
}
example(title,[[0,'Quarterly operations review'],[1,'Fictional demonstration\nNorthstar Studio, October 2026']]);
example(body,[[0,'Catalog review scope'],[1,'Fictional demonstration\n\nThe reviewer compares supplied product records with an approved specification.\n\nThe report records discrepancies and unresolved questions.']]);
example(comparison,[[0,'Review responsibilities'],[1,'Client inputs\n\nApproved specifications\nProduct records\nKnown exceptions'],[2,'Reviewer outputs\n\nTraceable findings\nSource references\nQuestions for approval']]);
// Independent new slide, rather than duplication, proves reusable layout slots.
const reuse=deck.slides.add();reuse.setLayout(comparison);
const created=reuse.placeholders.addFromLayout();
if(created.length!==3)throw new Error('Reuse did not create three native placeholders');
reuse.placeholders.getItem('title').text='Independent reuse check';
const reuseReport={font,masterId:master.id,layoutIds:[title.id,body.id,comparison.id],createdCount:created.length,placeholderIndices:reuse.placeholders.items.map(x=>x.placeholder.index),method:'New blank slide + setLayout + addFromLayout, not slide duplication'};
await fs.writeFile(path.join(workspaceDir,'build','reuse-check.json'),JSON.stringify(reuseReport,null,2));
// Keep requested three example slides in deliverable.
deck.delete(`sl/${reuse.id}`);
await fs.mkdir(path.join(workspaceDir,'build','renders'),{recursive:true});
for(const [i,s] of deck.slides.items.entries()){
 const png=await deck.export({slide:s,format:'png',scale:1});
 await fs.writeFile(path.join(workspaceDir,'build','renders',`slide-${i+1}.png`),new Uint8Array(await png.arrayBuffer()));
}
const candidatePath=path.join(workspaceDir,'build','candidate.pptx');
await (await PresentationFile.exportPptx(deck)).save(candidatePath);
await finalizePresentation({workspaceDir,candidatePath,finalPath:path.join(workspaceDir,'output','native-master-demonstration.pptx'),pythonExecutable:process.env.CODEX_PRIMARY_RUNTIME_PYTHON,integrityValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_layout_geometry.py'),layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit'],explicitTotalSlideCount:3,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],fontPolicy:{basis:'design',families:[font]},verifyArtifactToolImport:true,receiptPath:path.join(workspaceDir,'build','validation.json')});
console.log(JSON.stringify(reuseReport));
