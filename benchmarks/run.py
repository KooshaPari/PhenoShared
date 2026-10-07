#!/usr/bin/env python3
"""Local synthetic kernel comparison, not a website/network benchmark. No package installs."""
import json,subprocess,hashlib,statistics,platform,sys,shutil,os,time
from pathlib import Path
B=Path(__file__).resolve().parent;K=B.parent
rows=[]
for i in range(20000):rows.append([(i*97)%24000 if i%11 else -1,12000,i%5!=0,i%7!=0,i%13!=0,i%17!=0])
raw=''.join('\t'.join(str(int(n)) for n in r)+'\n' for r in rows);(B/'fixture.tsv').write_text(raw)
expected={'count':20*sum(p>=0 and p<b and s==c==f==u==1 for p,b,s,c,f,u in rows),'sum':20*sum(p for p,b,s,c,f,u in rows if p>=0 and p<b and s==c==f==u==1)}
results={}
commands={'node':['node',str(B/'watch-eval.js'),str(B/'fixture.tsv')],'python':[sys.executable,'-I','-S',str(B/'watch-eval.py'),str(B/'fixture.tsv')]}
if shutil.which('go'):
 subprocess.run(['go','build','-o',str(B/'.go-kernel'),str(B/'watch-eval.go')],check=True,timeout=90);commands['go']=[str(B/'.go-kernel'),str(B/'fixture.tsv')]
if shutil.which('rustc'):
 subprocess.run(['rustc','-O',str(B/'watch-eval.rs'),'-o',str(B/'.rust-kernel')],check=True,timeout=90);commands['rust']=[str(B/'.rust-kernel'),str(B/'fixture.tsv')]
if shutil.which('bun'):commands['bun']=['bun',str(B/'watch-eval.js'),str(B/'fixture.tsv')]
for name in ['node','python','go','rust','bun']:
 if name not in commands:results[name]={'status':'NOT_RUN','reason':'runtime/compiler unavailable; no proxy speed estimate'};continue
 t=time.monotonic();p=subprocess.run(commands[name],capture_output=True,text=True,timeout=90)
 if p.returncode:results[name]={'status':'FAIL','stderr':p.stderr};continue
 d=json.loads(p.stdout);assert d['answer']==expected,(name,d['answer'],expected);d.update(command=commands[name],status='PASS',elapsed_process_ms=(time.monotonic()-t)*1000,median_batch_ms=statistics.median(d['batch_ms']),min_batch_ms=min(d['batch_ms']),max_batch_ms=max(d['batch_ms']));results[name]=d
report={'kind':'synthetic stateless watch-eligibility kernel; 400000 operations/batch; 3 warm-ups, 9 timed batches','scope':'Single Linux host; sequential runs, unpinned shared CPU; batch samples are NOT HTTP request percentiles. Parsing occurs before timed batch; RSS includes runtime and fixture memory. No retailer, database, networking, authenticated API, queue, full alert state machine or native UI benchmark.','fixture_sha256':hashlib.sha256(raw.encode()).hexdigest(),'expected':expected,'host':{'platform':platform.platform(),'python':platform.python_version(),'cpu_count':os.cpu_count()},'results':results}
(K/'evidence/benchmarks.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({k:{x:v.get(x) for x in ['status','runtime','median_batch_ms','max_rss_kib']} for k,v in results.items()},indent=2))
for n in ['.go-kernel','.rust-kernel']:(B/n).unlink(missing_ok=True)
