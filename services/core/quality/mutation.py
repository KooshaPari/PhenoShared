"""Targeted mutations of real candidate code; syntax/runtime errors aren't kills."""
from pathlib import Path
import json, shutil, subprocess, tempfile
ROOT = Path(__file__).resolve().parents[3]
CORE = ROOT / 'services/core'
def execute(replacements,test_files=None):
    test_files=test_files or ['behavior','capture-wallet','deletion','operations','preferences','retailers']
    with tempfile.TemporaryDirectory(prefix='shopping-home-mutant-') as tmp:
        root=Path(tmp)
        for name in ['services/core/src','services/core/tests','db/migrations','specification/contracts/v1','specification/db/v1','agent/fixtures']:
            shutil.copytree(ROOT/name,root/name)
        shutil.copy(CORE/'package.json',root/'services/core/package.json')
        (root/'services/core/node_modules').symlink_to(CORE/'node_modules',target_is_directory=True)
        for path,old,new in replacements:
            p=root/path;s=p.read_text();assert s.count(old)==1,(path,old);p.write_text(s.replace(old,new))
        r=subprocess.run(['node','--test','--test-concurrency=1',*['services/core/tests/'+name+'.test.mjs' for name in test_files]],cwd=root,text=True,capture_output=True,timeout=60)
        return r.returncode,r.stdout+r.stderr
baseline, output=execute([])
results={'baseline':'PASS' if baseline==0 else 'FAIL','mutants':[]}
if baseline:
    print(json.dumps(results));raise SystemExit(1)
mutants=[
 ('optimistic-version-bypass','services/core/src/adapters/postgres-repository.mjs','AND version=$6 RETURNING id','AND ($6::bigint IS NOT NULL) RETURNING id','when an old view submits'),
 ('receipt-replay-bypass','services/core/src/application.mjs','if (prior) return','if (false && prior) return','when a client retries after losing its reply'),
 ('wallet-metadata-reschedules','services/core/src/adapters/postgres-repository.mjs','scheduleChanged?1:0,id,expectedVersion','1,id,expectedVersion','Wallet metadata writes validate the merged record'),
 ('deletion-owner-context-bypass','db/migrations/004_deletion_requests.sql',"IF p_owner IS DISTINCT FROM nullif(current_setting('app.user_id',true),'')::uuid THEN",'IF false THEN','function cannot spoof another owner'),
 ('operation-invents-pending-deletion','services/core/src/domain/operation.mjs',"['delete_watch','delete_wallet'].includes(row.type) && row.state==='blocked'",'true','no unverified resource-containment or purge assertion'),
 ('preferences-version-bypass','services/core/src/adapters/postgres-repository.mjs','WHERE owner_id=$2 AND version=$3 RETURNING *','WHERE owner_id=$2 AND ($3::bigint IS NOT NULL) RETURNING *','timezone and sorting edits persist'),
 ('retailer-cursor-repeats-boundary','services/core/src/adapters/postgres-repository.mjs','r.id>$2::uuid','r.id>=$2::uuid','cursor pages are complete')]
test_bindings={'optimistic-version-bypass':'behavior','receipt-replay-bypass':'behavior','wallet-metadata-reschedules':'capture-wallet','deletion-owner-context-bypass':'deletion','operation-invents-pending-deletion':'operations','preferences-version-bypass':'preferences','retailer-cursor-repeats-boundary':'retailers'}
for name,path,old,new,case in mutants:
    code,output=execute([(path,old,new)],[test_bindings[name]])
    killed=code!=0 and case in output and ('AssertionError' in output or 'ERR_ASSERTION' in output) and not any(x in output for x in ['SyntaxError','ERR_MODULE_NOT_FOUND'])
    results['mutants'].append({'name':name,'status':'KILLED' if killed else 'SURVIVED_OR_INVALID','target_case':case})
print(json.dumps(results,indent=2))
raise SystemExit(0 if all(m['status']=='KILLED' for m in results['mutants']) else 1)
