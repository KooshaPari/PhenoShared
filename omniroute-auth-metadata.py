import sqlite3, pathlib, json, subprocess
base=pathlib.Path('/var/lib/containers/storage/volumes/omniroute-data/_data')
old=pathlib.Path('/mnt/c/Users/koosh/AppData/Roaming/omniroute')
for folder in [old,base]:
 print('ENV',str(folder))
 for name in ['server.env','.env']:
  p=folder/name
  if p.exists():
   print(name,[line.split('=',1)[0] for line in p.read_text().splitlines() if '=' in line and not line.startswith('#')])
for path in [old/'storage.sqlite',base/'storage.sqlite']:
 c=sqlite3.connect('file:'+str(path)+'?mode=ro',uri=True)
 print(str(path),'auth-related keys',c.execute("select namespace,key,length(value) from key_value where lower(key) like '%password%' or lower(key) like '%secret%' or lower(key) like '%encrypt%'").fetchall())
 c.close()
