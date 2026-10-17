"""Local cooperative broker prototype. Not an IAM/security boundary."""
import argparse, json, os, shutil, sqlite3, time, uuid
from pathlib import Path
class Broker:
 def __init__(self, root):
  self.root=Path(root).resolve();self.root.mkdir(parents=True,exist_ok=True,mode=0o700)
  os.chmod(self.root,0o700)
  self.db=sqlite3.connect(self.root/'broker.sqlite', timeout=30)
  self.db.row_factory=sqlite3.Row
  self.db.executescript("""CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, account TEXT, path TEXT);
CREATE TABLE IF NOT EXISTS leases(token INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, profile TEXT, account TEXT, mode TEXT, principal TEXT, expires REAL, status TEXT, path TEXT, scope TEXT);""")
 def register(self, name, account, source, stopped):
  if not stopped: raise ValueError('Stop every browser using the source and attest --stopped')
  source=Path(source).resolve()
  if not source.is_dir() or source==self.root or self.root.is_relative_to(source): raise ValueError('Invalid source')
  # Symlinks could expose unrelated host data. Reject them, including lock links.
  if any(p.is_symlink() for p in source.rglob('*')): raise ValueError('Remove stale locks/symlinks from stopped source first')
  dst=self.root/'generations'/uuid.uuid4().hex;dst.parent.mkdir(exist_ok=True,mode=0o700)
  shutil.copytree(source,dst);os.chmod(dst,0o700)
  try:
   with self.db:self.db.execute('INSERT INTO profiles VALUES(?,?,?)',(name,account,str(dst)))
  except Exception:shutil.rmtree(dst);raise
  return {'profile':name,'account':account,'generation_path':str(dst)}
 def acquire(self, name, mode, principal, ttl, scope):
  if mode not in ('read','write') or not 5<=ttl<=86400:raise ValueError('Invalid mode/TTL')
  self.db.execute('BEGIN IMMEDIATE')
  dst=None
  try:
   p=self.db.execute('SELECT * FROM profiles WHERE id=?',(name,)).fetchone()
   if p is None:raise ValueError('Unknown profile')
   # Expired leases continue blocking until an operator confirms worker termination.
   active=self.db.execute("SELECT mode FROM leases WHERE account=? AND status IN ('active','quarantine')",(p['account'],)).fetchall()
   if active and (mode=='write' or any(x['mode']=='write' for x in active)):raise ValueError('Account locked; expired leases require explicit cleanup')
   ident=uuid.uuid4().hex;dst=self.root/'forks'/ident;dst.parent.mkdir(exist_ok=True,mode=0o700)
   shutil.copytree(p['path'],dst);os.chmod(dst,0o700)
   cur=self.db.execute('INSERT INTO leases(id,profile,account,mode,principal,expires,status,path,scope) VALUES(?,?,?,?,?,?,?,?,?)',(ident,name,p['account'],mode,principal,time.time()+ttl,'active',str(dst),json.dumps(scope)))
   token=cur.lastrowid;self.db.commit()
   return {'id':ident,'token':token,'path':str(dst),'expires':time.time()+ttl,'mode':mode}
  except Exception:
   self.db.rollback()
   if dst and dst.exists():shutil.rmtree(dst)
   raise
 def check(self, ident, token):
  row=self.db.execute('SELECT * FROM leases WHERE id=? AND token=?',(ident,token)).fetchone()
  if row is None or row['status']!='active' or row['expires']<=time.time():raise ValueError('Invalid, revoked or expired lease')
  return dict(row)
 def release(self, ident, token, stopped):
  if not stopped:raise ValueError('Worker/browser termination must be confirmed')
  with self.db:
   cur=self.db.execute("UPDATE leases SET status='released' WHERE id=? AND token=? AND status IN ('active','quarantine')",(ident,token))
   if not cur.rowcount:raise ValueError('Lease not found or already released')
 def quarantine(self, ident, token):
  with self.db:self.db.execute("UPDATE leases SET status='quarantine' WHERE id=? AND token=?",(ident,token))
 def list(self):return [dict(x) for x in self.db.execute('SELECT id,token,profile,account,mode,principal,expires,status FROM leases')]
def main():
 p=argparse.ArgumentParser();p.add_argument('--root',default='.local-state');s=p.add_subparsers(dest='cmd',required=True)
 a=s.add_parser('register');a.add_argument('name');a.add_argument('account');a.add_argument('source');a.add_argument('--stopped',action='store_true')
 a=s.add_parser('acquire');a.add_argument('name');a.add_argument('--mode',choices=['read','write'],default='read');a.add_argument('--principal',default='local-user');a.add_argument('--ttl',type=int,default=900);a.add_argument('--scope',nargs='+',required=True)
 for c in ['check','release']:
  a=s.add_parser(c);a.add_argument('id');a.add_argument('token',type=int)
  if c=='release':a.add_argument('--stopped',action='store_true')
 s.add_parser('list');a=p.parse_args();b=Broker(a.root)
 if a.cmd=='register':v=b.register(a.name,a.account,a.source,a.stopped)
 elif a.cmd=='acquire':v=b.acquire(a.name,a.mode,a.principal,a.ttl,a.scope)
 elif a.cmd=='check':v=b.check(a.id,a.token)
 elif a.cmd=='release':v=b.release(a.id,a.token,a.stopped)
 else:v=b.list()
 print(json.dumps(v,indent=2))
if __name__=='__main__':main()
