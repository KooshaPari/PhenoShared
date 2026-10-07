"""Black-box JSONL protocol helpers. Expected values stay in the verifier process.
A candidate driver is untrusted implementation code; use an OS/network sandbox outside this module.
"""
from __future__ import annotations
import json,queue,threading,subprocess,os,signal
from pathlib import Path
from .core import CheckError,canonical,clean_env
MISSING=object()
MAX_LINE=1024*1024


def pointer(value,path):
    if path=='':return value
    if not isinstance(path,str) or not path.startswith('/'):raise CheckError('Expected JSON pointer')
    for token in path[1:].split('/'):
        token=token.replace('~1','/').replace('~0','~')
        if isinstance(value,dict):value=value.get(token,MISSING)
        elif isinstance(value,list) and token.isdigit():
            n=int(token);value=value[n] if n<len(value) else MISSING
        else:value=MISSING
        if value is MISSING:break
    return value


def same(actual,expected):
    # JSON booleans are not integer prices; bool == 1 is not acceptable conformance.
    if actual is MISSING:return False
    return canonical(actual)==canonical(expected)


def assertion(result,a):
    v=pointer(result,a['path']);op=a['op'];exp=a.get('value')
    if op=='absent':return v is MISSING
    if op=='eq':return same(v,exp)
    if op=='one_of':return any(same(v,x) for x in exp)
    if op=='length':return isinstance(v,(list,dict,str)) and not isinstance(exp,bool) and len(v)==exp
    raise CheckError('Unsupported assertion operator '+str(op))


class Driver:
    def __init__(self,command,cwd,log,timeout=10):
        if not command or any(not isinstance(x,str) or '\x00' in x for x in command):raise CheckError('Driver is an argv list, not shell text')
        self.timeout=timeout;self.seq=0;self.q=queue.Queue(maxsize=8)
        self.log=Path(log).open('wb')
        self.p=subprocess.Popen(command,cwd=cwd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=self.log,env=clean_env(),start_new_session=os.name!='nt')
        self.reader=threading.Thread(target=self._read,daemon=True);self.reader.start()
    def _read(self):
        try:
            while True:
                line=self.p.stdout.readline(MAX_LINE+1)
                if not line:self.q.put(CheckError('DRIVER_EOF'));break
                if len(line)>MAX_LINE or not line.endswith(b'\n'):self.q.put(CheckError('DRIVER_LINE_LIMIT'));break
                self.q.put(line)
        except Exception as e:
            try:self.q.put_nowait(CheckError('DRIVER_READ_ERROR: '+str(e)))
            except queue.Full:pass
    def call(self,action,params):
        self.seq+=1
        msg={'protocol':'SH-DRIVER-1','seq':self.seq,'action':action,'params':params}
        data=(canonical(msg)+'\n').encode()
        if len(data)>MAX_LINE:raise CheckError('DRIVER_REQUEST_LIMIT')
        try:self.p.stdin.write(data);self.p.stdin.flush()
        except (BrokenPipeError,OSError):raise CheckError('DRIVER_PIPE_CLOSED')
        try:line=self.q.get(timeout=self.timeout)
        except queue.Empty:raise CheckError('DRIVER_TIMEOUT')
        if isinstance(line,Exception):raise line
        try:r=json.loads(line,parse_constant=lambda _:(_ for _ in ()).throw(CheckError('Nonfinite driver output')))
        except (ValueError,UnicodeError):raise CheckError('DRIVER_INVALID_JSON')
        if not isinstance(r,dict) or type(r.get('seq')) is not int or r['seq']!=self.seq:raise CheckError('DRIVER_SEQUENCE_MISMATCH')
        if r.get('status') not in ['OK','NOT_IMPLEMENTED','ERROR']:raise CheckError('DRIVER_INVALID_STATUS')
        if r['status']=='OK' and not isinstance(r.get('result'),dict):raise CheckError('DRIVER_INVALID_RESULT')
        return r
    def close(self):
        try:
            if self.p.poll() is None:
                if os.name!='nt':os.killpg(self.p.pid,signal.SIGTERM)
                else:self.p.terminate()
                try:self.p.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    if os.name!='nt':os.killpg(self.p.pid,signal.SIGKILL)
                    else:self.p.kill()
                    self.p.wait(timeout=2)
        finally:
            for f in [self.p.stdin,self.p.stdout,self.log]:
                try:f.close()
                except Exception:pass
    def __enter__(self):return self
    def __exit__(self,*args):self.close()
