import sqlite3,pathlib,datetime,os,shutil,subprocess
os.umask(0o077)
base=pathlib.Path('/var/lib/containers/storage/volumes/omniroute-data/_data')
old=pathlib.Path('/mnt/c/Users/koosh/AppData/Roaming/omniroute')
backup=pathlib.Path('/var/backups/omniroute')/datetime.datetime.now().strftime('recovery-%Y%m%d-%H%M%S')
backup.mkdir(parents=True)
def snap(src,dst):
 s=sqlite3.connect('file:'+str(src)+'?mode=ro',uri=True,timeout=30)
 d=sqlite3.connect(str(dst)); s.backup(d)
 assert d.execute('pragma quick_check').fetchone()[0]=='ok'
 counts={t:d.execute('select count(*) from '+t).fetchone()[0] for t in ['provider_connections','api_keys','combos']}
 d.close(); s.close(); return counts
print('Original snapshot',snap(old/'storage.sqlite',backup/'original.sqlite'),flush=True)
subprocess.run(['systemctl','stop','omniroute-watchdog.service'],check=True)
try:
 subprocess.run(['podman','stop','--time','30','omniroute'],check=True,timeout=60)
 print('Fresh snapshot',snap(base/'storage.sqlite',backup/'fresh.sqlite'),flush=True)
 shutil.copy2(base/'server.env',backup/'fresh-server.env')
 shutil.copy2(old/'server.env',backup/'original-server.env')
 env={}
 for filename in ['server.env','.env']:
  for line in (old/filename).read_text(encoding='utf-8-sig').splitlines():
   if '=' in line and not line.startswith('#'):
    k,v=line.split('=',1)
    if k in ['JWT_SECRET','API_KEY_SECRET','STORAGE_ENCRYPTION_KEY','STORAGE_ENCRYPTION_KEY_VERSION']: env[k]=v
 assert env.get('STORAGE_ENCRYPTION_KEY')
 staged=base/'storage.restore.sqlite'
 shutil.copy2(backup/'original.sqlite',staged)
 for suffix in ['','-wal','-shm']:
  p=base/('storage.sqlite'+suffix)
  if p.exists(): p.rename(backup/('displaced-storage.sqlite'+suffix))
 staged.rename(base/'storage.sqlite')
 (base/'server.env').write_text('\n'.join(k+'='+v for k,v in env.items())+'\n')
 for p in [base/'storage.sqlite',base/'server.env']:
  os.chown(p,1000,1000); os.chmod(p,0o600)
 subprocess.run(['podman','start','omniroute'],check=True,timeout=60)
 print('Recovery backup:',backup,flush=True)
finally:
 subprocess.run(['systemctl','start','omniroute-watchdog.service'],check=True)
