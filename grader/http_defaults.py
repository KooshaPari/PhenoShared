from pathlib import Path
import json,subprocess,os,time,urllib.request,urllib.error,datetime
K=Path(__file__).resolve().parents[1];P=K/'prototype';server=subprocess.Popen(['node','scripts/serve.mjs'],cwd=P,env={**os.environ,'PORT':'4187','BASKET_SOURCE_FETCH_ENABLED':'false'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
rows=[]
def get(path,method='GET',body=None):
 req=urllib.request.Request('http://127.0.0.1:4187'+path,method=method,data=json.dumps(body).encode() if body else None,headers={'Content-Type':'application/json'})
 try:r=urllib.request.urlopen(req,timeout=3)
 except urllib.error.HTTPError as e:r=e
 return r.status,dict(r.headers),r.read()
def check(id,fn):
 try:assert fn();rows.append({'id':id,'status':'PASS'})
 except Exception as e:rows.append({'id':id,'status':'FAIL','error':str(e)})
try:
 for _ in range(40):
  try:get('/');break
  except Exception:time.sleep(.1)
 check('HTTP01-root',lambda:get('/')[0]==200)
 check('HTTP02-no-project',lambda:get('/project.html')[0]==404 and get('/project.js')[0]==404)
 check('HTTP03-headers',lambda: "script-src 'self'" in get('/')[1].get('Content-Security-Policy',''))
 check('HTTP04-source-off',lambda:get('/api/source?id=skims-shirt')[0]==503)
 check('HTTP05-resolve-off',lambda:get('/api/resolve','POST',{'url':'https://skims.com/products/x'})[0]==503)
 check('HTTP06-capabilities',lambda:not json.loads(get('/api/capabilities')[2])['backgroundMonitoring'])
 check('HTTP07-manifest',lambda:json.loads(get('/manifest.webmanifest')[2])['display']=='standalone')
 check('HTTP08-private-lib',lambda:get('/api/_lib.cjs')[0]==404)
finally:server.terminate();server.wait(timeout=5)
r={'sourceHash':json.loads((P/'evidence/build.json').read_text())['sourceHash'],'layer':'Actual local Node HTTP handler/static server checks, not browser origin or hosted Vercel routing','runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':sum(x['status']=='PASS' for x in rows),'failed':sum(x['status']=='FAIL' for x in rows),'total':len(rows),'results':rows};(K/'evidence/http-defaults.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2));raise SystemExit(1 if r['failed'] else 0)
