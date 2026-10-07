"""Narrow DOM test layer. Actual-origin tests remain separately blocked/not-run when browser policy forbids localhost.
The Storage port is explicitly a test double. These checks do NOT establish persistence, CSP enforcement or live calls.
"""
from pathlib import Path
from datetime import datetime,timezone
import json,os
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
HTML=(P/'Basket_Prototype.html').read_text();CSS=(P/'public/styles.css').read_text();J=(P/'project-dist/project.js').read_text();PROJECT=(P/'public/project.template.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+CSS+'</style>').replace('<script src="project.js" defer></script>','<script>'+J.replace('</script','<\\/script')+'</script>')
KEY='shopping-home.drop.workspace.v2';rows=[];errors=[]
MOCK="""() => { const values = new Map(); Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k),clear:()=>values.clear()}}); }"""
def ok(x,m='Assertion failed'):
 if not x:raise AssertionError(m)
with sync_playwright() as pw:
 b=pw.chromium.launch(**chromium_launch_options())
 def new(project=False,width=1440,legacy=False):
  p=b.new_page(viewport={'width':width,'height':950 if width>600 else 844});p.set_default_timeout(3000);p.on('pageerror',lambda e:errors.append(str(e)));p.evaluate(MOCK)
  if legacy:p.evaluate("localStorage.setItem('basket.demonstrator.v1',JSON.stringify({legacy:true}))")
  p.route('https://**/*',lambda route:route.fulfill(status=204,body=''));p.set_content(PROJECT if project else HTML,wait_until='domcontentloaded');return p
 def state(p):return p.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
 def click(p,a):p.locator(f'[data-action="{a}"]:visible').first.click()
 def nav(p,k):p.evaluate("k=>location.hash='#'+k",k);p.wait_for_timeout(70)
 def check(id,fn,**args):
  p=None
  try:p=new(**args);fn(p);rows.append({'id':id,'status':'PASS'})
  except Exception as e:rows.append({'id':id,'status':'FAIL','error':str(e)[:1800]})
  finally:
   if p:p.close()
 check('DOM-01-consumer-boundary',lambda p:ok('traceability' not in p.locator('body').inner_text().lower() and p.locator('.desktop-nav a').count()==5))
 check('DOM-02-no-profile-inheritance',lambda p:ok(not state(p)['wallet'] and not any(r['member'] or r.get('card') for r in state(p)['retailers'])))
 check('DOM-03-historical-reference-not-current',lambda p:ok(len(state(p)['watches'])==3 and all(w['tracking']=='manual_only' and not any(o['accepted'] for o in w['history']) for w in state(p)['watches'])))
 check('DOM-04-no-manufactured-alerts',lambda p:ok(not state(p)['alerts']))
 check('DOM-05-wall-clock',lambda p:ok(abs(datetime.now(timezone.utc).timestamp()-datetime.fromisoformat(state(p)['now'].replace('Z','+00:00')).timestamp())<15))
 def navigate(p):
  for k,phrase in [('home','The whole market'),('saved','Things you are considering'),('stores','Stores you care about'),('wallet','Use it before you lose it'),('updates','What changed'),('settings','Settings')]:nav(p,k);ok(phrase in p.locator('h1').inner_text(),k)
 check('DOM-06-six-views',navigate)
 def capture(p):
  click(p,'open-capture');f=p.locator('#capture-form');f.locator('[name=url]').fill('https://www.meshki.us/products/review?variant=black&utm_source=test');f.locator('[name=title]').fill('My considered purchase');f.locator('[name=variant]').fill('Black · S');f.locator('[name=target]').fill('99.99');f.locator('button[type=submit]').click();p.wait_for_timeout(150);w=state(p)['watches'][0];ok(w['target']==9999 and w['tracking']=='manual_only' and w['history']==[]);ok('utm_source' not in w['url'])
 check('DOM-07-save-fallback',capture)
 def edit(p):
  nav(p,'saved');selected=p.locator('[data-action=detail]').first.get_attribute('data-id');click(p,'detail');click(p,'edit-watch');f=p.locator('#edit-watch');f.locator('[name=lifecycle]').select_option('paused');f.locator('[name=target]').fill('88');f.locator('button[type=submit]').click();w=next(x for x in state(p)['watches'] if x['id']==selected);ok(w['lifecycle']=='paused' and w['target']==8800)
 check('DOM-08-watch-edit',edit)
 def wallet(p):
  nav(p,'wallet');click(p,'open-wallet');f=p.locator('#wallet-form');f.locator('[name=retailer]').fill('Entered test retailer');f.locator('[name=title]').fill('Manual test credit');f.locator('[name=value]').fill('40');f.locator('[name=expiry]').fill('2026-11-01');f.locator('button[type=submit]').click();click(p,'use-wallet');p.locator('#wallet-use [name=amount]').fill('17');p.locator('#wallet-use button[type=submit]').click();ok(state(p)['wallet'][0]['amount']==2300 and len(state(p)['wallet'][0]['adjustments'])==1)
 check('DOM-09-wallet-partial-use',wallet)
 def follow(p):
  nav(p,'stores');ok(p.locator('.store-row').count()==9);click(p,'follow');ok(state(p)['retailers'][0]['followed'] and not state(p)['retailers'][0]['member'])
 check('DOM-10-follow-independent',follow)
 def focus(p):
  click(p,'open-capture');p.wait_for_timeout(100);ok(p.evaluate('document.querySelector(".modal").contains(document.activeElement)'));p.keyboard.press('Escape');ok(p.locator('.modal').count()==0 and p.evaluate('document.activeElement.dataset.action')=='open-capture')
 check('DOM-11-dialog-focus',focus)
 check('DOM-12-legacy-not-imported',lambda p:ok('older preview is stored separately' in p.locator('body').inner_text() and not state(p)['wallet'] and p.evaluate("localStorage.getItem('basket.demonstrator.v1')") is not None),legacy=True)
 def imports(p):
  nav(p,'settings');x={'format':'basket-demo-export','workspace':state(p)};x['workspace']['retailers'][0]['member']=True;p.locator('#import-file').set_input_files({'name':'review.json','mimeType':'application/json','buffer':json.dumps(x).encode()});p.wait_for_timeout(100);ok(p.locator('[data-action=confirm-import]').count()==1 and not state(p)['retailers'][0]['member']);click(p,'confirm-import');ok(state(p)['retailers'][0]['member'])
 check('DOM-13-import-review',imports)
 def reject(p):
  nav(p,'settings');x={'format':'basket-demo-export','workspace':state(p)};x['workspace']['retailers'][0]['homepage']='javascript:alert(1)';p.locator('#import-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(x).encode()});p.wait_for_timeout(100);ok(p.locator('[data-action=confirm-import]').count()==0 and state(p)['retailers'][0]['homepage'].startswith('https:'))
 check('DOM-14-reject-unsafe-import',reject)
 def project(p):
  ok(p.locator('.trace-row').count()==39);ok('Engineering control plane' in p.locator('body').inner_text());ok(p.locator('.product-card').count()==0);p.screenshot(path=str(OUT/'screenshots/project-private.png'),full_page=True)
 check('DOM-15-project-separate',project,project=True)
 def sort_ui(p):
  nav(p,'saved');p.locator('#saved-sort').select_option('retailer');ok(state(p)['settings']['sort']=='retailer');nav(p,'home');nav(p,'saved');ok(p.locator('#saved-sort').input_value()=='retailer')
 check('DOM-17-persistent-sort',sort_ui)
 def delete_watch(p):
  nav(p,'saved');before=len(state(p)['watches']);p.on('dialog',lambda d:d.accept());click(p,'detail');click(p,'delete-watch');click(p,'confirm-delete-watch');ok(len(state(p)['watches'])==before-1)
 check('DOM-18-delete-watch',delete_watch)
 def wallet_controls(p):
  wallet(p);click(p,'edit-wallet');f=p.locator('#wallet-form');f.locator('[name=muted]').check();f.locator('[name=status]').select_option('archived');f.locator('[name=windows]').fill('7,1');f.locator('[name=zone]').fill('America/New_York');f.locator('button[type=submit]').click();w=state(p)['wallet'][0];ok(w['muted'] and w['status']=='archived' and w['windows']==[7,1] and w['zone']=='America/New_York')
 check('DOM-19-wallet-control-edit',wallet_controls)
 def delete_wallet(p):
  wallet(p);p.on('dialog',lambda d:d.accept());click(p,'delete-wallet');click(p,'confirm-delete-wallet');ok(not state(p)['wallet'])
 check('DOM-20-delete-wallet',delete_wallet)

 for width in [1440,390,320]:
  def layout(p,width=width):
   for k in ['home','saved','stores','wallet','updates','settings']:
    nav(p,k);ok(p.evaluate('document.documentElement.scrollWidth')<=width+1,k+' overflow')
   nav(p,'home');p.screenshot(path=str(OUT/'screenshots'/f'consumer-{width}.png'),full_page=True)
  check(f'DOM-layout-{width}',layout,width=width)
 rows.append({'id':'DOM-16-no-unhandled-errors','status':'PASS' if not errors else 'FAIL','errors':errors});b.close()
report={'layer':'Isolated Chromium DOM and responsive tests; Storage port and remote-media delivery explicitly mocked; NOT actual-origin persistence, CSP runtime, Vercel, Safari/Firefox or native-app qualification','sourceHash':json.loads((P/'evidence/build.json').read_text())['sourceHash'],'runAt':datetime.now(timezone.utc).isoformat(),'total':len(rows),'passed':sum(r['status']=='PASS' for r in rows),'failed':sum(r['status']=='FAIL' for r in rows),'results':rows}
(P/'evidence/browser-tests.json').write_text(json.dumps(report,indent=2)+'\n');(OUT/'browser-dom.json').write_text(json.dumps(report,indent=2)+'\n')
for r in rows:print(r)
raise SystemExit(1 if report['failed'] else 0)
