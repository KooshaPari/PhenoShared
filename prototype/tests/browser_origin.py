#!/usr/bin/env python3
"""Actual localhost HTTP + Chromium + real localStorage. No mocked storage or service responses.
External media can fail on this runner; fallbacks are part of the test. This is not Safari or hosted Vercel qualification.
"""
from pathlib import Path
import json,subprocess,time,os,urllib.request,datetime,tempfile
from playwright.sync_api import sync_playwright
import shutil

def chromium_launch_options():
 explicit=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE") or os.environ.get("CHROMIUM_PATH")
 candidates=[explicit,shutil.which("chromium"),shutil.which("chromium-browser"),"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",os.path.join(os.environ.get("PROGRAMFILES","C:/Program Files"),"Google/Chrome/Application/chrome.exe")]
 executable=next((x for x in candidates if x and Path(x).is_file()),None)
 options={"headless":True}
 if explicit and not Path(explicit).is_file():raise RuntimeError("Explicit Chromium executable does not exist; no silent fallback.")
 if executable:options["executable_path"]=executable
 if os.name=="posix" and hasattr(os,"geteuid") and os.geteuid()==0:options["args"]=["--no-sandbox","--disable-dev-shm-usage"]
 return options

P=Path(__file__).resolve().parents[1];K=P.parent;OUT=K/'evidence';(OUT/'screenshots').mkdir(exist_ok=True)
PORT=4186;BASE=f'http://127.0.0.1:{PORT}';KEY='shopping-home.drop.workspace.v2'
rows=[];errors=[]
server=subprocess.Popen(['node','scripts/serve.mjs'],cwd=P,env={**os.environ,'PORT':str(PORT),'BASKET_SOURCE_FETCH_ENABLED':'false'},stdout=subprocess.PIPE,stderr=subprocess.PIPE)
for _ in range(40):
 try:urllib.request.urlopen(BASE+'/api/capabilities',timeout=1);break
 except Exception:time.sleep(.15)
def ok(v,msg='Assertion failed'):
 if not v:raise AssertionError(msg)
def record(id,fn):
 try:fn();rows.append({'id':id,'status':'PASS'})
 except Exception as e:rows.append({'id':id,'status':'FAIL','error':str(e)[:1600]})
def s(page):return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
def click(page,action):page.locator(f'[data-action="{action}"]').filter(visible=True).first.click()
def nav(page,key):page.goto(BASE+'/#'+key,wait_until='domcontentloaded');page.wait_for_timeout(100)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(**chromium_launch_options())
  ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  response=page.goto(BASE,wait_until='domcontentloaded');page.wait_for_timeout(300)
  record('BO-01-HTTP-CSP',lambda:ok(response.status==200 and "script-src 'self'" in response.headers.get('content-security-policy','')))
  record('BO-02-real-origin-storage',lambda:ok(page.evaluate('location.origin')==BASE and s(page)['version']==1))
  record('BO-03-no-personal-seed',lambda:ok(not s(page)['wallet'] and not any(r['member'] or r.get('card') for r in s(page)['retailers'])))
  record('BO-04-current-clock',lambda:ok(abs(datetime.datetime.now(datetime.timezone.utc).timestamp()-datetime.datetime.fromisoformat(s(page)['now'].replace('Z','+00:00')).timestamp())<20))
  record('BO-05-no-fabricated-alerts',lambda:ok(not s(page)['alerts'] and all(w['tracking']=='manual_only' for w in s(page)['watches'])))
  record('BO-06-private-route-absent',lambda:ok(ctx.request.get(BASE+'/project.html').status==404 and ctx.request.get(BASE+'/project.js').status==404))
  def gates():
   c=ctx.request.get(BASE+'/api/capabilities').json();ok(c['accounts']==False and c['emailDelivery']==False)
   r=ctx.request.get(BASE+'/api/source?id=skims-shirt');ok(r.status==503 and r.json()['error']=='NOT_ENABLED')
   r=ctx.request.post(BASE+'/api/resolve',data={'url':'https://skims.com/product'});ok(r.status==503)
  record('BO-07-source-defaults-closed',gates)
  def capture():
   click(page,'open-capture');f=page.locator('#capture-form');f.locator('[name=url]').fill('https://www.meshki.us/products/review?variant=black&utm_source=test');f.locator('[name=title]').fill('My considered purchase');f.locator('[name=variant]').fill('Black · S');f.locator('[name=target]').fill('99.99');f.locator('button[type=submit]').click();page.wait_for_timeout(200)
   w=s(page)['watches'][0];ok(w['target']==9999 and w['tracking']=='manual_only' and w['history']==[]);ok('variant=black' in w['url'] and 'utm_source' not in w['url']);page.reload(wait_until='domcontentloaded');ok(s(page)['watches'][0]['title']=='My considered purchase')
  record('BO-08-save-reload-persistence',capture)
  def edit():
   nav(page,'saved');click(page,'detail');click(page,'edit-watch');f=page.locator('#edit-watch');f.locator('[name=lifecycle]').select_option('paused');f.locator('[name=target]').fill('88.00');f.locator('button[type=submit]').click();ok(s(page)['watches'][0]['lifecycle']=='paused' and s(page)['watches'][0]['target']==8800)
  record('BO-09-edit-state',edit)
  def wallet():
   nav(page,'wallet');click(page,'open-wallet');f=page.locator('#wallet-form');f.locator('[name=retailer]').fill('My entered retailer');f.locator('[name=title]').fill('Manual test credit');f.locator('[name=value]').fill('40');f.locator('[name=expiry]').fill('2026-11-01');f.locator('button[type=submit]').click();click(page,'use-wallet');page.locator('#wallet-use [name=amount]').fill('17');page.locator('#wallet-use button[type=submit]').click();ok(s(page)['wallet'][0]['amount']==2300);page.reload();ok(s(page)['wallet'][0]['amount']==2300 and len(s(page)['wallet'][0]['adjustments'])==1)
  record('BO-10-wallet-manual-partial-use',wallet)
  def follow():
   nav(page,'stores');ok(page.locator('.store-row').count()==9);click(page,'follow');ok(s(page)['retailers'][0]['followed']);ok(not s(page)['retailers'][0]['member'])
  record('BO-11-follow-not-membership',follow)
  def dialog():
   nav(page,'home');trigger=page.locator('[data-action=open-capture]').first;trigger.click();page.wait_for_timeout(100);ok(page.evaluate('document.querySelector(".modal").contains(document.activeElement)'));page.keyboard.press('Escape');ok(page.locator('.modal').count()==0);ok(page.evaluate('document.activeElement.dataset.action')=='open-capture')
  record('BO-12-dialog-keyboard-focus',dialog)
  def handoff():
   payload={'version':1,'url':'https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot','title':'Cotton Jersey Long Sleeve T-Shirt','variant':'Soot · S','source':'extension'}
   import urllib.parse
   before=len(s(page)['watches']);page.goto(BASE+'/#capture='+urllib.parse.quote(json.dumps(payload)),wait_until='domcontentloaded');page.wait_for_timeout(100);ok(page.locator('#capture-form [name=variant]').input_value()=='Soot · S');ok('#capture=' not in page.url);ok(len(s(page)['watches'])==before);page.keyboard.press('Escape')
  record('BO-13-extension-review-not-autosave',handoff)
  def legacy():
   other=ctx.new_page();other.goto(BASE);other.evaluate("localStorage.setItem('basket.demonstrator.v1',JSON.stringify({legacy:true}));localStorage.removeItem('shopping-home.drop.workspace.v2')");other.reload();ok('older preview is stored separately' in other.locator('body').inner_text());ok(other.evaluate("localStorage.getItem('basket.demonstrator.v1')") is not None);ok(not s(other)['wallet']);other.close()
  record('BO-14-legacy-preserved-not-loaded',legacy)
  def expiring():
   page.goto(BASE);a=s(page);a['sales'][0]['starts']='2000-01-01';a['sales'][0]['ends']='2000-01-02';a['sales'][0]['checkedAt']='2000-01-01';page.evaluate('([k,x])=>localStorage.setItem(k,JSON.stringify(x))',[KEY,a]);page.reload();ok(page.locator('.home-sales .sale-card').count()==0);ok(not s(page)['alerts'])
  record('BO-15-expired-sale-suppression',expiring)
  def injection():
   nav(page,'settings');x={'format':'basket-demo-export','workspace':s(page)};x['workspace']['retailers'][0]['homepage']='javascript:alert(1)';page.locator('#import-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(x).encode()});page.wait_for_timeout(100);ok(page.locator('[data-action=confirm-import]').count()==0);ok('javascript:' not in s(page)['retailers'][0]['homepage'])
  record('BO-16-import-active-link-rejected',injection)
  def reviewimport():
   nav(page,'settings');x={'format':'basket-demo-export','workspace':s(page)};x['workspace']['retailers'][0]['member']=True;page.locator('#import-file').set_input_files({'name':'own.json','mimeType':'application/json','buffer':json.dumps(x).encode()});page.wait_for_timeout(100);ok(page.locator('[data-action=confirm-import]').count()==1);ok(not s(page)['retailers'][0]['member']);click(page,'confirm-import');ok(s(page)['retailers'][0]['member'])
  record('BO-17-import-requires-review',reviewimport)
  for width in [1440,390,320]:
   def layout(width=width):
    page.set_viewport_size({'width':width,'height':1000});
    for key in ['home','saved','stores','wallet','updates','settings']:
     nav(page,key);ok(page.evaluate('document.documentElement.scrollWidth')<=width+1,f'{key} overflow at {width}')
    nav(page,'home');page.screenshot(path=str(OUT/'screenshots'/f'consumer-{width}.png'),full_page=True)
   record(f'BO-layout-{width}',layout)
  record('BO-18-unhandled-errors',lambda:ok(not errors,str(errors)))
  b.close()
except Exception as exc:
 reason=str(exc)
 blocked='ERR_BLOCKED_BY_ADMINISTRATOR' in reason
 rows.append({'id':'BO-environment','status':'BLOCKED_ENVIRONMENT' if blocked else 'FAIL','error':reason[:1800]})
finally:
 server.terminate();server.wait(timeout=8)
build=json.loads((P/'evidence/build.json').read_text());report={'layer':'Actual Chromium over localhost HTTP with response CSP and actual localStorage; no mocked storage; remote media may be unavailable; not hosted Vercel, Apple, Firefox or native-app qualification','runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHash':build['sourceHash'],'status':'BLOCKED_ENVIRONMENT' if any(x['status']=='BLOCKED_ENVIRONMENT' for x in rows) else 'EXECUTED','notRun':21 if any(x['status']=='BLOCKED_ENVIRONMENT' for x in rows) else 0,'total':21 if any(x['status']=='BLOCKED_ENVIRONMENT' for x in rows) else len(rows),'passed':sum(x['status']=='PASS' for x in rows),'failed':sum(x['status']=='FAIL' for x in rows),'results':rows}
(OUT/'browser-origin.json').write_text(json.dumps(report,indent=2)+'\n')
for x in rows:print(x)
raise SystemExit(2 if report.get('notRun') else 1 if report['failed'] else 0)
