/* A damaged source file must fail before any release artifact is rewritten. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pose-build-integrity-'));
try{
 fs.cpSync(process.cwd(),temp,{recursive:true,filter:p=>!p.split(path.sep).some(part=>part==='audit-evidence'||part==='__pycache__')});
 const mask=path.join(temp,'public/masks.js');
 fs.appendFileSync(mask,'\nfor(…4489 tokens truncated…);\n');
 const outputs=['CHANGELOG.md','CHANGELOG.engineering.md','releases/release-index.json','public/changelog.html','public/index.html','public/SHA256SUMS.txt'];
 const hash=p=>createHash('sha256').update(fs.readFileSync(path.join(temp,p))).digest('hex');
 const before=outputs.map(hash);
 const build=spawnSync('python3',['build_web.py'],{cwd:temp,encoding:'utf8'});
 assert.notEqual(build.status,0,'damaged source cannot package');
 assert.match(build.stderr,/Truncated source marker in public\/masks\.js/);
 assert.deepEqual(outputs.map(hash),before,'failed preflight cannot rewrite release outputs');
 console.log('PASS L2 truncated JavaScript fails before release output mutation');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
