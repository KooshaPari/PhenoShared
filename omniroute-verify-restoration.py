import sqlite3,pathlib,json,urllib.request
old=sqlite3.connect('file:/mnt/c/Users/koosh/AppData/Roaming/omniroute/storage.sqlite?mode=ro',uri=True)
new=sqlite3.connect('file:/var/lib/containers/storage/volumes/omniroute-data/_data/storage.sqlite?mode=ro',uri=True)
print('Integrity:',new.execute('pragma quick_check').fetchone()[0])
for t in ['provider_connections','api_keys','combos']:
 a=old.execute('select count(*) from '+t).fetchone()[0]; b=new.execute('select count(*) from '+t).fetchone()[0]
 assert a==b; print(t,b)
for k in ['password','managementPasswordHash']:
 a=old.execute("select value from key_value where namespace='settings' and key=?",(k,)).fetchone()
 b=new.execute("select value from key_value where namespace='settings' and key=?",(k,)).fetchone()
 assert a==b and a; print(k,'unchanged')
for col in ['access_token','refresh_token','api_key']:
 a=dict(old.execute('select id,"'+col+'" from provider_connections'))
 b=dict(new.execute('select id,"'+col+'" from provider_connections'))
 assert a==b; print(col,'preserved')
print('Health:',urllib.request.urlopen('http://127.0.0.1:20128/api/monitoring/health',timeout=15).read().decode())
