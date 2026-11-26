import sqlite3, json, os
paths = ['/mnt/c/Users/koosh/AppData/Roaming/omniroute/storage.sqlite','/var/lib/containers/storage/volumes/omniroute-data/_data/storage.sqlite']
for p in paths:
 print('DATABASE',p)
 c=sqlite3.connect('file:'+p+'?mode=ro',uri=True,timeout=20)
 tables=[r[0] for r in c.execute("select name from sqlite_master where type='table'")]
 for t in tables:
  if any(s in t.lower() for s in ['provider','setting','user','auth','account','key','combo']):
   cols=[r[1] for r in c.execute('pragma table_info("'+t+'")')]
   print(t,c.execute('select count(*) from "'+t+'"').fetchone()[0],json.dumps(cols))
 c.close()
