#!/usr/bin/env python3
"""Offline DOM/render coverage. URL navigation is blocked in this environment."""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];PUB=ROOT/'public';out=ROOT/'evidence-versioning'
checks=[]
HISTORY=json.loads((ROOT/'releases/history.json').read_text())
EXPECTED=len(HISTORY['releases'])
VERSION=(ROOT/'VERSION').read_text().strip()
LATEST_ID=HISTORY['releases'][0]['id']
def passed(name):checks.append(name);print('PASS',name,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
 requests=[];ctx.on('request',lambda r:requests.append(r.url))
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content((PUB/'changelog.html').read_text());expect(page.locator('.release')).to_have_count(EXPECTED)
 expect(page.locator('#count')).to_have_text(f'{EXPECTED} of {EXPECTED} history entries shown');passed(f'{EXPECTED} history entries render in offline DOM')
 expect(page.locator('.release').first).to_contain_text('v'+VERSION);expect(page.locator('.release').first).to_have_attribute('id',LATEST_ID);passed('Latest entry identifies the current release')
 page.locator('#search').fill('34%');expect(page.locator('.release:visible')).to_have_count(1)
 expect(page.locator('.release:visible')).to_have_attribute('id','legacy-4-5');passed('Historical stuck-progress report is searchable')
 page.locator('#reset').click();expect(page.locator('.release:visible')).to_have_count(EXPECTED)
 idx=page.locator('#legacy-4-3').get_attribute('data-order');page.locator('#since').select_option(idx)
 expect(page.locator('#legacy-4-3')).to_be_hidden();expect(page.locator('#v0-5-1')).to_be_visible()
 expect(page.locator('.release:visible')).to_have_count(int(idx));passed('Since-v4.3 filter includes only newer entries')
 page.locator('#search').fill('zz-does-not-exist');expect(page.locator('#empty')).to_be_visible();passed('Empty search displays a useful message')
 page.locator('#reset').click()
 for w,h in [(320,740),(390,844),(440,956),(1440,1000)]:
  page.set_viewport_size({'width':w,'height':h});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h)
 passed('No horizontal overflow at 320, 390, 440, 1440px')
 page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(out/'changelog-mobile.png'))
 page.set_viewport_size({'width':1280,'height':960});page.screenshot(path=str(out/'changelog-desktop.png'))
 assert not errors,errors;assert not requests,requests;passed('History loads with no JS errors or network requests')
 for target in ['CHANGELOG.md','VERSIONING.md','release.json']:assert (PUB/target).is_file()
 passed('Public relative note/manifest targets exist in package')
 # Include unchanged local modules in the DOM harness; no actual navigation/model/camera.
 doc=(PUB/'index.html').read_text()
 def inline(m):
  f=PUB/m.group(1)
  return '<script>'+f.read_text()+'</script>'
 doc=re.sub(r'<script src="\./([^"]+\.js)"></script>',inline,doc)
 page.set_content(doc);expect(page.locator('#addBtn')).to_be_enabled(timeout=10000)
 page.locator('#menuBtn').click();expect(page.locator('#appVersion')).to_contain_text('v'+VERSION)
 passed('App DOM starts and deck options show current version')
 expect(page.locator('#releaseNotesLink')).to_have_attribute('href','./changelog.html')
 expect(page.locator('#releaseNotesLink')).to_have_attribute('target','_blank')
 expect(page.locator('#releaseNotesLink')).to_have_attribute('rel','noopener')
 passed('Help presents a separate-tab history link; actual URL navigation not exercised')
 page.screenshot(path=str(out/'app-version-help.png'))
 ctx.close()
 ctx=browser.new_context(java_script_enabled=False,viewport={'width':390,'height':844})
 page=ctx.new_page();page.set_content((PUB/'changelog.html').read_text())
 expect(page.locator('.release')).to_have_count(EXPECTED);expect(page.locator('#legacy-first')).to_be_visible()
 passed('All history remains readable with JavaScript disabled')
 ctx.close();browser.close()
(out/'release-page-dom-tests.json').write_text(json.dumps({'passed':len(checks),'checks':checks,
 'scope':'Offline Chromium DOM + rendered screenshots; URL navigation deliberately not exercised after administrator block',
 'not_tested':['Hosted link navigation','Real-origin storage and service-worker update','Actual iPhone/Pixel','Neural inference','Native build/install']},indent=2)+'\n')
