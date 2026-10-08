"""Alumnium exploration of the unchanged local Drop preview.
Synthetic session only; network acquisition disabled. This does not qualify
UI -> authenticated service, because that client integration is unbuilt.
Only an explicitly configured local Ollama model is allowed under $0 scope.
"""
from pathlib import Path
import json, os, subprocess, socket, time, urllib.request
from playwright.sync_api import sync_playwright
from alumnium import Alumni
ROOT=Path(__file__).resolve().parents[3]
report={'lane':'Alumnium preview exploration','status':'BLOCKED','scope':'browser-local Drop preview only','missing':[]}
with sync_playwright() as pw:
    executable=Path(pw.chromium.executable_path)
    if not executable.is_file():report['missing'].append('local Chromium runtime')
model=os.environ.get('ALUMNIUM_MODEL','')
if not model.startswith('ollama/'):
    report['missing'].append('explicit local Ollama model configuration under $0 scope')
# Never upload screenshots to the optional third-party vision host.
os.environ['LANGCHAIN_CODEX_LITTERBOX_UPLOAD']='false'
os.environ['ALUMNIUM_DEBUG']='false'
if report['missing']:
    print(json.dumps(report,indent=2));raise SystemExit(2)
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
server=subprocess.Popen(['node','scripts/serve.mjs'],cwd=ROOT/'prototype',env={**os.environ,'PORT':str(port),'BASKET_SOURCE_FETCH_ENABLED':'false'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try:urllib.request.urlopen(origin,timeout=1);break
        except OSError:time.sleep(.15)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True)
        context=browser.new_context();page=context.new_page()
        # The local preview uses public seed references; acquisition and media
        # are blocked here so exploration cannot become a live merchant crawl.
        page.route('https://**/*',lambda route:route.abort())
        page.goto(origin,wait_until='domcontentloaded')
        al=Alumni(page)
        try:
            al.do('Open the form to save a product. Enter https://merchant.test/synthetic as the link, QA synthetic item as the title, Black size S as the variant, and 99.99 as the target. Submit the form.')
            # AI actions can return before the async resolver and storage write settle.
            # Wait for the actual save, then test a fresh page load independently.
            report['stage']='awaiting_storage_write'
            try:
                page.wait_for_function(
                    """() => {
                      const raw=localStorage.getItem('shopping-home.drop.workspace.v2');
                      if (!raw) return false;
                      return JSON.parse(raw).watches.some(w => w.title === 'QA synthetic item');
                    }""",timeout=10000)
            except Exception:
                report['form_error']=page.locator('#capture-form .form-error').all_text_contents()
                report['stage']='save_not_observed'
                raise
            page.reload(wait_until='domcontentloaded')
            report['stage']='checking_reload'
            al.check('The saved item QA synthetic item can still be found after reloading.')
            # Independently assert actual storage rather than trusting AI prose.
            state=page.evaluate("JSON.parse(localStorage.getItem('shopping-home.drop.workspace.v2'))")
            matches=[w for w in state['watches'] if w['title']=='QA synthetic item']
            report['observed']=[{'url':w['url'],'variant':w['variant'],'target':w['target'],'tracking':w['tracking'],'history_count':len(w['history'])} for w in matches]
            assert len(matches)==1, 'Expected one saved synthetic item after reload'
            assert matches[0]['target']==9999, 'Saved target differed from 9999 cents'
            assert matches[0]['tracking']=='manual_only', 'Synthetic item must not claim verified tracking'
            assert matches[0]['history']==[], 'Synthetic item must not claim price history'
            report['status']='PASS';report['stage']='complete';report['assertions']=['one saved item after reload','target 9999','manual only','no manufactured history']
        finally:
            try:al.quit()
            except Exception as cleanup_error:report['cleanup_error_type']=type(cleanup_error).__name__
except Exception as error:
    report['status']='FAIL';report['failure_type']=type(error).__name__
finally:
    server.terminate();server.wait(timeout=8)
print(json.dumps(report,indent=2))
raise SystemExit(0 if report['status']=='PASS' else 1)
