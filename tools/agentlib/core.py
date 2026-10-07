from __future__ import annotations
import hashlib,json,os,sys,subprocess,shutil,datetime,platform,time,xml.etree.ElementTree as ET
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
class CheckError(ValueError): pass

def load(path):
    return json.loads(Path(path).read_text(),parse_constant=lambda s: (_ for _ in ()).throw(CheckError('Non-finite JSON value')))
def canonical(value): return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)
def sha(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def write(path,value):
    p=Path(path);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(value,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def contained(root,relative,exists=True):
    root=Path(root).resolve(); p=root/relative
    if Path(relative).is_absolute() or '..' in Path(relative).parts: raise CheckError('Unsafe relative path: '+str(relative))
    for x in [p,*p.parents]:
        if x==root:break
        if x.is_symlink():raise CheckError('Symlink not accepted: '+str(relative))
    p=p.resolve()
    if not p.is_relative_to(root) or (exists and not p.is_file()):raise CheckError('Missing or outside-root file: '+str(relative))
    return p

def check_lock(root,relative):
    root=Path(root);lock=load(contained(root,relative)); files=lock.get('files')
    if not isinstance(files,dict) or not files:raise CheckError('Empty or invalid protected lock')
    bad=[]
    for rel,digest in files.items():
        try:
            if not isinstance(digest,str) or len(digest)!=64 or sha(contained(root,rel))!=digest:bad.append(rel)
        except (ValueError,OSError):bad.append(rel)
    return bad

INPUT_ROOTS=['AGENTS.md','release/current.json','prototype/src','prototype/api','prototype/public','prototype/scripts','prototype/fixtures','prototype/tests','prototype/worker','prototype/package.json','prototype/tsconfig.json','extensions/shared','extensions/build','specification/contracts','specification/data','specification/db','specification/reference','specification/tests','behavior','grader','tools','agent','tests_handoff','apps','services','packages','db','research','tests']
def inventory(root):
    root=Path(root);files={}
    ignored={'node_modules','.git','.venv','__pycache__','.agent-runs','.local'}
    for rel in INPUT_ROOTS:
        base=root/rel
        if not base.exists():continue
        if base.is_file():files[rel]=sha(contained(root,rel));continue
        for directory,dirs,names in os.walk(base):
            dirs[:]=[d for d in dirs if d not in ignored]
            for name in names:
                if name.endswith('.pyc') or name.startswith('.env'):continue
                p=Path(directory)/name;r=p.relative_to(root).as_posix();files[r]=sha(contained(root,r))
    return files

def digest_files(files):return hashlib.sha256(canonical(files).encode()).hexdigest()

def receipt_verdict(report,required_ids,allowed_deferred=()):
    """Neither an exit code nor a pass counter can replace complete case-level outcomes."""
    if not isinstance(report,dict):return 'INVALID_RECEIPT'
    if not required_ids:return 'EMPTY_REQUIRED_SET'
    rows=report.get('results')
    if not isinstance(rows,list) or not rows:return 'EMPTY_SUITE'
    ids=[r.get('id') for r in rows if isinstance(r,dict)]
    if len(ids)!=len(rows) or any(not isinstance(x,str) or not x for x in ids) or len(set(ids))!=len(ids):return 'DUPLICATE_OR_INVALID_CASE'
    if not set(required_ids).issubset(ids):return 'MISSING_CASES'
    passed=0; deferred=0
    for r in rows:
        state=r.get('status')
        if r.get('skipped') or state in ['SKIP','SKIPPED','XFAIL','XPASS','NOT_RUN','BLOCKED']:return 'UNEXECUTED_CASE'
        if r.get('passed') is False or state=='FAIL':return 'FAIL'
        if state=='DEFERRED_TO_GRADER_SELF_TEST' and r['id'] in allowed_deferred:deferred+=1;continue
        if state not in [None,'PASS']:return 'UNEXECUTED_CASE'
        if r.get('passed') is True or state=='PASS':passed+=1
        else:return 'UNEXECUTED_CASE'
    if passed<=0:return 'EMPTY_SUITE'
    if type(report.get('passed')) is not int or report.get('passed')!=passed:return 'INCONSISTENT_COUNTER'
    if report.get('failed',0)!=0 or report.get('errors',0)!=0:return 'FAIL'
    if 'total' in report and report['total']!=len(rows):return 'INCONSISTENT_COUNTER'
    if deferred!=report.get('deferred',0):return 'INCONSISTENT_COUNTER'
    return 'PASS'

def junit_verdict(path,minimum_case_count=1):
    root=ET.parse(path).getroot();cases=root.findall('.//testcase')
    if len(cases)<minimum_case_count:return 'MISSING_CASES',len(cases)
    names=[(r.get('classname'),r.get('name')) for r in cases]
    if len(set(names))!=len(names):return 'DUPLICATE_CASE',len(cases)
    if any(c.find('failure') is not None or c.find('error') is not None for c in cases):return 'FAIL',len(cases)
    if any(c.find('skipped') is not None for c in cases):return 'UNEXECUTED_CASE',len(cases)
    return 'PASS',len(cases)

def clean_env():
    # This reduces accidental credential inheritance. It is NOT an OS sandbox.
    keys=['PATH','HOME','SYSTEMROOT','WINDIR','PATHEXT','LANG','LC_ALL','TMPDIR','TEMP','TMP','PLAYWRIGHT_BROWSERS_PATH','VIRTUAL_ENV']
    e={k:os.environ[k] for k in keys if k in os.environ};e.update({'PYTHONDONTWRITEBYTECODE':'1','PYTHONUNBUFFERED':'1','TZ':'UTC','BASKET_SOURCE_FETCH_ENABLED':'false','BASKET_REVIEWED_SOURCE_HOSTS':''})
    return e

def run_process(cmd,cwd,log,timeout=90,env=None):
    started=time.monotonic();Path(log).parent.mkdir(parents=True,exist_ok=True)
    # Direct file output bounds memory. Runtime limit is enforced and process group reaped.
    with Path(log).open('w') as f:
        try:
            p=subprocess.Popen(cmd,cwd=cwd,stdout=f,stderr=subprocess.STDOUT,env=env or clean_env(),start_new_session=os.name!='nt')
            try:code=p.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                if os.name!='nt':
                    import signal
                    os.killpg(p.pid,signal.SIGKILL)
                else:p.kill()
                p.wait();return {'status':'BLOCKED','reason':'TIMEOUT','seconds':round(time.monotonic()-started,3)}
            return {'status':'PASS' if code==0 else 'FAIL','exit_code':code,'seconds':round(time.monotonic()-started,3)}
        except (OSError,ValueError) as e:return {'status':'BLOCKED','reason':str(e),'seconds':round(time.monotonic()-started,3)}

def validate_trace(root):
    root=Path(root);reqs=load(root/'specification/data/requirements.json');plans=load(root/'specification/data/verification.json');rows=load(root/'agent/traceability_matrix.json');catalog=load(root/'agent/test_catalog.json');packets=load(root/'agent/work_packets.json')
    req={x['id']:x for x in reqs};pids={x['id'] for x in plans};cids={x['id'] for x in catalog};pack={x['id']:x for x in packets};errors=[]
    if len(req)!=len(reqs) or len(pids)!=len(plans) or len(cids)!=len(catalog) or len(pack)!=len(packets):errors.append('Duplicate authoritative ID')
    rids=[r.get('requirement_id') for r in rows]
    if len(set(rids))!=len(rids) or set(rids)!=set(req):errors.append('Matrix must include exactly each inherited requirement once')
    for r in rows:
        id=r['requirement_id']
        if id not in req:continue
        src=req[id]
        if r['requirement']!=src['requirement'] or r['source']!=src['source']:errors.append(id+': source or behavior drift')
        if r['verification_plans']!=src['verification'] or not set(r['verification_plans']).issubset(pids):errors.append(id+': plan drift')
        if not set(r['case_ids']+r.get('service_case_ids',[])+r.get('reference_case_ids',[])).issubset(cids):errors.append(id+': missing case')
        if not r['execution_packets'] or not set(r['execution_packets']).issubset(pack):errors.append(id+': unassigned work')
        if not r['source'].get('locator'):errors.append(id+': missing source locator')
        for i in r['implementation']:
            try:
                text=contained(root,i['path']).read_text()
                if i['symbol'] not in text:errors.append(id+': symbol missing')
            except (OSError,ValueError):errors.append(id+': implementation path missing')
        if r['full_requirement_status']!='NOT_QUALIFIED':errors.append(id+': baseline falsely claims full qualification')
    for t in catalog:
        if not t['requirements'] or not set(t['requirements']).issubset(req):errors.append(t['id']+': bad requirement links')
        try:contained(root,t['path'].split('#')[0])
        except (OSError,ValueError):errors.append(t['id']+': missing test/plan file')
    visiting=set();done=set()
    def walk(id):
        if id in visiting:raise CheckError('Cyclic packet dependency '+id)
        if id in done:return
        if id not in pack:raise CheckError('Unknown packet '+id)
        visiting.add(id)
        for d in pack[id]['dependencies']:walk(d)
        visiting.remove(id);done.add(id)
    try:
        for id in pack:walk(id)
    except CheckError as e:errors.append(str(e))
    old={x['id'] for x in load(root/'specification/data/source_requirements.json')}
    if not old.issubset(req):errors.append('Original source requirements missing')
    return {'status':'FAIL' if errors else 'PASS','requirements':len(req),'verification_plans':len(plans),'source_requirements':len(old),'test_catalog_entries':len(catalog),'execution_packets':len(packets),'errors':errors,'scope':'Trace integrity, not behavioral or production proof'}
