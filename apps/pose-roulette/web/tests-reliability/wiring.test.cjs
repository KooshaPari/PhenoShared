// L0 source integration checks; not browser or model acceptance.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('public/index.html','utf8'),camera=fs.readFileSync('public/camera.js','utf8');
for(const id of ['cameraReplay','cameraDiagnostics','makeTemplatePack','shareTemplatePack','prepareAiBtn']) assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
for(const helper of ['downloadJSON','imageDataURL','liveFrameDataURL','sha256DataURL','buildPrivateReplay']) assert(camera.includes('function '+helper+'('),helper);
for(const [a,b] of [['job-lifecycle.js','preprocess.js'],['mesh-safety.js','tps-adapter.js'],['tracking-state.js','coach.js']]) assert(html.indexOf('src="./'+a)<html.indexOf('src="./'+b));
for(const f of fs.readdirSync('public').filter(f=>f.endsWith('.js'))) new vm.Script(fs.readFileSync('public/'+f,'utf8'),{filename:f});
assert(camera.includes('appVersion:document.querySelector'));
assert(camera.includes('const ok=confirm('));
assert(camera.includes("version:document.querySelector('meta[name=\"app-version\"]')?.content||'unknown'"),'private replay inherits page identity');
console.log('PASS L0 merged controls, replay helpers, dependency order, release metadata, consent and JavaScript syntax');
