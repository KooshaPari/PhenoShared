"""One blank-target attach diagnostic. Never executes benchmark task or observer."""
import hashlib,json,os,pathlib,subprocess,sys,time,urllib.request,uuid,importlib.util
P=pathlib.Path
KIT=P('/home/kooshapari/browser-qualification/20261011-0143-agent-browser/browser-computer-use-continuation/kit')
WORKER=P('/home/kooshapari/browser-qualification/wbs2-corrected-20261017-eb50f9eeec9a.candidate/public_suite/worker.py')
EXPECTED='13f3bcf5f3728c656b480a91860f195788ca483aaa12fd0945050fdc96a65149'
BINARY=KIT/'.tools/agent-browser-linux-x64'
BINARY_HASH='a54b765192db774666f0513fa8b545a298753b6f29e73bcdf4a1e78f18e7c0e1'
CAP=1073741824
FIXED_ROOT=P('/home/kooshapari/browser-qualification/wbs2-corrected-20261017-eb50f9eeec9a')

def pinned_contract():
 import hashlib,types
 from pathlib import Path
 caller=Path(__file__)
 directory=caller.parent
 path=directory/'attach_contract.py'
 if not caller.is_absolute() or caller.is_symlink() or any(p.is_symlink() for p in [path,directory,*directory.parents]):raise RuntimeError('Noncanonical contract source')
 if path.stat().st_uid!=os.getuid() or path.stat().st_mode&0o022:raise RuntimeError('Unowned or writable contract source')
 payload=path.read_bytes()
 if hashlib.sha256(payload).hexdigest()!='39581b08eac3df5e1d92b0aff5bd9d366dae4b7f4490c3b506b3cf7980806c3b':raise RuntimeError('Contract source hash mismatch')
 module=types.ModuleType('pinned_attach_contract');module.__file__=str(path);module.__source_sha256__='39581b08eac3df5e1d92b0aff5bd9d366dae4b7f4490c3b506b3cf7980806c3b'
 exec(compile(payload,str(path),'exec'),module.__dict__)
 return module

BUS_HASH='fb6ae3fa5f3cdf30f649b579432154312f193a8e5bb4b47dffa71f762820c6b5'
def load_bus_helper(path):
 assert path==WORKER.parent/'bus_endpoint.py'
 return pinned_contract().load_pinned_sibling(str(WORKER),'bus_endpoint',BUS_HASH).bounded_bus_endpoint

def validate_dependencies(kit, config, candidate, run_dir, uid):
 for name,expected in {'broker.py': '33e2ebf22acd38f6f3161257f8775824f293e696d082b7be5afd7dce40950d31', 'target_correlation.py': 'a3c5c3b9b5a1cfc059b91959d122321cd3e1a5dcda1e1d2d7ef8a42703222854', 'bus_endpoint.py': 'fb6ae3fa5f3cdf30f649b579432154312f193a8e5bb4b47dffa71f762820c6b5'}.items():
  pinned_contract().load_pinned_sibling(str(WORKER),name[:-3],expected)
 paths=[WORKER,P(candidate['binary']),P(candidate['python']),P(config['browser_executable'])]
 for path in paths:
  if not path.is_file():raise FileNotFoundError('Required dependency: '+str(path))
 for path in paths[1:]:
  if not os.access(path,os.X_OK):raise PermissionError('Dependency not executable: '+str(path))
 bus=load_bus_helper(WORKER.parent/'bus_endpoint.py')
 return bus(P('/run/user')/str(uid),run_dir.name)

def failure_details(out):
 path=out/'worker.log';log=path.read_text() if path.exists() else ''
 lines=[line for line in log.splitlines() if line.strip()]
 return {'primary_worker_failure':lines[-1] if 'Traceback (most recent call last)' in log and lines else None,'worker_log':log}

def sample_memory(cg):
 base=P('/sys/fs/cgroup'+cg)
 return {'time':time.time(),'memory_current':int((base/'memory.current').read_text()),'memory_max':(base/'memory.max').read_text().strip()}

def write(p,value):
 t=p.with_suffix('.tmp');t.write_text(json.dumps(value,indent=2));t.replace(p)
def run(argv):
 return subprocess.run(argv,capture_output=True,text=True,timeout=10)
def ctl(*args):return run(['systemctl','--user',*args])
def show(unit):
 return dict(x.split('=',1) for x in ctl('show',unit,'--property=MainPID,ControlGroup,ActiveState,SubState,MemoryMax,ExecMainStatus').stdout.splitlines() if '=' in x)
def pages(url):
 assert url.startswith('http://127.0.0.1:')
 with urllib.request.urlopen(url+'/json/list',timeout=2) as r:return json.load(r)
def blank_targets(targets):
 tabs=[x for x in targets if x.get('type')=='page']
 assert len(tabs)==1 and tabs[0]['url']=='about:blank','Only one owned blank target allowed'
 return tabs[0]['id']
def main(root):
 assert root==FIXED_ROOT,'Allowance binds one fixed remote root'
 grant=root.with_suffix('.allowance.json');g=json.loads(grant.read_text())
 assert g['consumed'] is True and g['remote_root']==str(FIXED_ROOT) and type(g['limit']) is int and g['limit']==1 and g['nonce']=='eb50f9eeec9a4cad997d7e8bab050cfa'
 os.umask(0o077);root.mkdir(mode=0o700,exist_ok=False)
 assert os.getuid()==1000 and ctl('is-system-running').stdout.strip()=='running'
 assert hashlib.sha256(WORKER.read_bytes()).hexdigest()==EXPECTED
 assert hashlib.sha256(BINARY.read_bytes()).hexdigest()==BINARY_HASH
 assert hashlib.sha256((WORKER.parent/'attach_contract.py').read_bytes()).hexdigest()=='39581b08eac3df5e1d92b0aff5bd9d366dae4b7f4490c3b506b3cf7980806c3b'
 assert "raise RuntimeError('Attach-only diagnostic complete; no site actions authorized')" in WORKER.read_text()
 Broker=pinned_contract().load_pinned_sibling(str(WORKER),'broker','33e2ebf22acd38f6f3161257f8775824f293e696d082b7be5afd7dce40950d31').Broker
 broker=Broker(root/'state');blank=root/'blank';blank.mkdir();broker.register('attach-blank','attach-blank',blank,True)
 lease=broker.acquire('attach-blank','write','attach-only',240,['about:blank'])
 out=root/uuid.uuid4().hex;out.mkdir();(out/'downloads').mkdir();(out/'home').mkdir()
 write(out/'lease.json',{**lease,'state_root':str(broker.root)})
 write(out/'task.json',{'id':'attach_only','stages':[],'site':'about:blank'})
 config=json.loads((KIT/'public_suite/config.json').read_text());candidate=next(c for c in config['candidates'] if c['id']=='agent-browser')
 assert candidate['version']=='0.38.2' and candidate['binary']==str(BINARY)
 assert config['browser_executable']==str(KIT.parent.parent/'browser/chrome-linux64/chrome')
 assert hashlib.sha256(P(config['browser_executable']).read_bytes()).hexdigest()=='481fea1516a1f2b76454664272f12cd9dd1f20117b21e1f1498e08bc7f872c00'
 validate_dependencies(KIT,config,candidate,out,os.getuid())
 write(out/'worker-config.json',{**config,'candidate':candidate})
 unit='wbs2-replacement-'+root.name[-12:]+'.service';cg='';samples=[];acked=False;launched=False
 try:
  envfile=out/'worker.env';envfile.write_text('\n'.join(f'{k}="{v}"' for k,v in {'HOME':str(out/'home'),'XDG_CONFIG_HOME':str(out/'home/.config'),'XDG_CACHE_HOME':str(out/'home/.cache'),'PYTHONUNBUFFERED':'1','PATH':'/usr/bin:/bin','ANONYMIZED_TELEMETRY':'false','DO_NOT_TRACK':'1'}.items())+'\n')
  cmd=['systemd-run','--user','--quiet','--unit='+unit,'--property=Type=exec','--property=RemainAfterExit=yes','--property=KillMode=control-group','--property=MemoryAccounting=yes','--property=MemoryMax='+str(CAP),'--property=RuntimeMaxSec=80','--property=TimeoutStopSec=10','--property=EnvironmentFile='+str(envfile),'--property=StandardOutput=append:'+str(out/'worker.log'),'--property=StandardError=append:'+str(out/'worker.log'),'--working-directory='+str(out),candidate['python'],str(WORKER),'--run-dir',str(out)]
  write(root/'launch-argv.json',cmd);launched=True;p=run(cmd);assert p.returncode==0,p.stderr
  deadline=time.monotonic()+65
  while time.monotonic()<deadline:
   st=show(unit);cg=st.get('ControlGroup') or cg
   if cg:
    try:samples.append(sample_memory(cg))
    except FileNotFoundError:
     # A short-lived failed worker may lose its cgroup before sampling.
     # Preserve its primary traceback; never replace it with accounting ENOENT.
     details=failure_details(out)
     if details['primary_worker_failure']:raise RuntimeError(details['primary_worker_failure'])
     raise
   if (out/'checkpoint.json').exists() and not acked:
    assert json.loads((out/'checkpoint.json').read_text())['stage']=='setup'
    rt=json.loads((out/'runtime.json').read_text());assert cg and st['MemoryMax']==str(CAP)
    proof={}
    for role in ['worker','chrome']:
     pid=rt[role+'_pid'];text=P(f'/proc/{pid}/cgroup').read_text();assert text.strip()=='0::'+cg
     proof[role]={'pid':pid,'cgroup':text}
    chrome_args=P(f'/proc/{rt["chrome_pid"]}/cmdline').read_bytes().split(b'\0');assert b'--no-sandbox' not in chrome_args and b'--disable-setuid-sandbox' not in chrome_args
    children=[]
    for pidstr in (P('/sys/fs/cgroup'+cg)/'cgroup.procs').read_text().split():
     try:
      args=P('/proc/'+pidstr+'/cmdline').read_bytes();status=P('/proc/'+pidstr+'/status').read_text()
      if b'--type=renderer' in args:children.append({'pid':int(pidstr),'status':status,'argv':args.decode(errors='replace')})
     except OSError:pass
    assert children and all('Seccomp:\t2' in c['status'] and 'NoNewPrivs:\t1' in c['status'] for c in children),'Sandboxed renderer proof required'
    target=blank_targets(pages(rt['cdp_url']));write(root/'setup-proof.json',{'membership':proof,'renderer_sandbox':children,'blank_target':target,'service':st,'bus_policy':json.loads((out/'browser-bus-policy.json').read_text())})
    # One-use authorization marker is reserved by root before this controller starts.
    grant=root.with_suffix('.allowance.json');g=json.loads(grant.read_text());assert g['consumed'] is True and g['remote_root']==str(FIXED_ROOT) and g['limit']==1 and g['nonce']=='eb50f9eeec9a4cad997d7e8bab050cfa'
    write(root/'exact-attach-argv.json',[str(BINARY),'--session','public-'+out.name,'--cdp',rt['ws_url'],'--pin-tab','--json','tab','list'])
    write(out/'ack-setup.json',{'ok':True});acked=True
   if st.get('SubState') in ['exited','dead','failed']:break
   time.sleep(.1)
  else:raise TimeoutError('bounded attach controller deadline')
 except Exception as exc:
  write(root/'controller-error.json',{'error':repr(exc)})
 finally:
  cleanup={'confirmed':False,'errors':[],'unit':unit}
  if launched:
   try:
    before=show(unit);cg=before.get('ControlGroup') or cg
   except Exception as exc:cleanup['errors'].append('pre-stop: '+repr(exc))
   finally:
    try:
     stop=ctl('stop',unit);cleanup['stop_returncode']=stop.returncode
    except Exception as exc:cleanup['errors'].append('stop: '+repr(exc))
   try:
    st=show(unit);events=P('/sys/fs/cgroup'+cg)/'cgroup.events' if cg else None
    cleanup.update(service=st,cgroup=cg,confirmed=cleanup.get('stop_returncode')==0 and st.get('ActiveState') in ['inactive','failed'] and st.get('MainPID')=='0' and bool(cg) and (not events.exists() or 'populated 0' in events.read_text()))
   except Exception as exc:cleanup['errors'].append('post-stop: '+repr(exc))
  write(root/'cleanup.json',cleanup);write(root/'memory.json',samples)
  try:broker.quarantine(lease['id'],lease['token'])
  finally:broker.db.close()
  envfile.unlink(missing_ok=True)
  result=json.loads((out/'attach-preflight.json').read_text()) if (out/'attach-preflight.json').exists() else None
  binding=json.loads((out/'target-correlation.json').read_text()) if (out/'target-correlation.json').exists() else None
  log=(out/'worker.log').read_text() if (out/'worker.log').exists() else ''
  setup=json.loads((root/'setup-proof.json').read_text()) if (root/'setup-proof.json').exists() else {}
  intentional='Attach-only diagnostic complete; no site actions authorized' in log
  passed=bool(acked and result and result.get('returncode')==0 and binding and binding.get('pinned') is True and binding.get('target_id')==setup.get('blank_target') and intentional and cleanup['confirmed'])
  write(root/'outcome.json',{'passed':passed,'attach_dispatched':acked,'result':result,'binding':binding,'intentional_stop':intentional,'cleanup_confirmed':cleanup['confirmed'],**failure_details(out)})
if __name__=='__main__':
 try:main(P(sys.argv[1]))
 except Exception as exc:
  r=P(sys.argv[1])
  if r==FIXED_ROOT and r.exists():write(r/'top-level-error.json',{'error':repr(exc)})
  raise
