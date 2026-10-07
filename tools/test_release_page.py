#!/usr/bin/env python3
"""Browser behavior checks for the release-history addition, not perception tests."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];out=ROOT/'evidence-versioning';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'public')))
Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
checks=[]
HISTORY=json.loads((ROOT/'releases/history.json').read_text())
EXPECTED=len(HISTORY['releases'])
VERSION=(ROOT/'VERSION').read_text().strip()
LATEST_ID=HISTORY['releases'][0]['id']
def passed(name):checks.append(name);print('PASS',name,flush=True)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
  ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
  external=[]
  def route(r):
   if r.request.url.startswith(url) or r.request.url.startswith(('data:','blob:')):r.continue_()
   else:external.append(r.request.url);r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url+'/changelog.html');expect(page.locator('.release')).to_have_count(EXPECTED)
  expect(page.locator('#count')).to_have_text(f'{EXPECTED} of {EXPECTED} history entries shown');passed(f'History loads all {EXPECTED} entries locally')
  expect(page.locator('.release').first).to_contain_text('v'+VERSION);expect(page.locator('.release').first).to_have_attribute('id',LATEST_ID);passed('Current release is the first entry')
  page.locator('#search').fill('34%');expect(page.locator('.release:visible')).to_have_count(1)
  expect(page.locator('.release:visible')).to_have_attribute('id','legacy-4-5');passed('Search exposes the historical 34/72 stall rather than hiding it')
  page.locator('#reset').click();expect(page.locator('.release:visible')).to_have_count(EXPECTED)
  idx=page.locator('#legacy-4-3').get_attribute('data-order');page.locator('#since').select_option(idx)
  expect(page.locator('#legacy-4-3')).to_be_hidden();expect(page.locator('#v0-5-1')).to_be_visible()
  expect(page.locator('.release:visible')).to_have_count(int(idx));passed('Since v4.3 shows newer records only')
  page.locator('#search').fill('does-not-exist-123');expect(page.locator('#empty')).to_be_visible();passed('Empty search has an explicit state')
  page.locator('#reset').click()
  for w,h in [(320,740),(390,844),(440,956),(1440,1000)]:
   page.set_viewport_size({'width':w,'height':h})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h)
  passed('No horizontal overflow at 320, 390, 440 and 1440px')
  page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(out/'changelog-mobile.png'))
  page.set_viewport_size({'width':1280,'height':960});page.screenshot(path=str(out/'changelog-desktop.png'))
  for path in ['CHANGELOG.md','VERSIONING.md','release.json']:
   assert ctx.request.get(url+'/'+path).status==200,path
  passed('All public release-note links resolve')
  assert not external,external;assert not errors,errors;passed('History makes no external requests and throws no JavaScript errors')
  # Actual app origin: no mocked camera or AI, no uploads required by this check.
  page.goto(url+'/');expect(page.locator('#addBtn')).to_be_enabled(timeout=10000)
  page.locator('#menuBtn').click();expect(page.locator('#appVersion')).to_contain_text('v'+VERSION)
  passed('App starts and help displays current version')
  with ctx.expect_page() as pop: page.locator('#releaseNotesLink').click()
  new=pop.value;new.wait_for_load_state('domcontentloaded')
  expect(new.locator('#'+LATEST_ID)).to_be_visible();assert page.url.rstrip('/')==url
  passed('What’s new opens the local history without navigating the app away')
  new.close();ctx.close()
  nojs=browser.new_context(java_script_enabled=False,viewport={'width':390,'height':844})
  page=nojs.new_page();page.goto(url+'/changelog.html');expect(page.locator('.release')).to_have_count(EXPECTED)
  expect(page.locator('#legacy-first')).to_be_visible();passed('Full history remains readable without JavaScript')
  nojs.close();browser.close()
finally:server.shutdown()
report={'suite':'Release-history browser behavior','passed':len(checks),'checks':checks,
 'environment':'Headless Chromium on loopback HTTP; screenshots at phone-like/desktop viewports',
 'not_tested':['Physical iPhone/Pixel','Perception models','Native build/install','Real Vercel deployment','Offline reload of an already-installed PWA']}
(out/'release-page-tests.json').write_text(json.dumps(report,indent=2)+'\n')
