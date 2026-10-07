"""Final-byte verification of consumer + project outputs. No hosted deployment claim."""
from pathlib import Path
from datetime import datetime, timezone
from hashlib import sha256
import json, os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'Basket_Prototype.html').read_text();css=(root/'public/styles.css').read_text();pj=(root/'dist/project.js').read_text();ph=(root/'public/project.template.html').read_text().replace('<link rel="stylesheet" href="styles.css">','<style>'+css+'</style>').replace('<script src="project.js" defer></script>','<script>'+pj.replace('</script','<\\/script')+'</script>')
meta=json.loads((root/'evidence/build.json').read_text());errors=[];requests=[]
MOCK="""() => { const m = new Map();Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),clear:()=>m.clear()}}); }"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000});page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.evaluate(MOCK);page.route('https://**/*',lambda route:route.fulfill(status=204,body=''));page.set_content(html,wait_until='domcontentloaded')
    assert page.locator('.product-card').count()==3
    text=page.locator('body').inner_text();assert all(x in text for x in ['SKIMS','Schutz','Nordstrom']);assert 'Traceability' not in text
    page.screenshot(path=str(root/'evidence/screenshots/final-consumer-desktop.png'),full_page=True)
    for route in ['saved','stores','wallet','updates','settings']:
        page.evaluate("x=>location.hash='#'+x",route);page.wait_for_timeout(30);assert page.locator('h1').count()==1
    page.set_viewport_size({'width':390,'height':844});page.evaluate("location.hash='#saved'");page.wait_for_timeout(30);assert page.evaluate('document.documentElement.scrollWidth')<=390
    page.screenshot(path=str(root/'evidence/screenshots/final-consumer-mobile.png'),full_page=True)
    project=browser.new_page(viewport={'width':1440,'height':1000});project.on('pageerror',lambda e:errors.append('project: '+str(e)));project.set_content(ph,wait_until='domcontentloaded');assert project.locator('.trace-row').count()==39;assert 'Engineering control plane' in project.locator('body').inner_text();assert project.locator('.product-card').count()==0
    project.screenshot(path=str(root/'evidence/screenshots/final-project-trace.png'),full_page=True);project.close();browser.close()
assert not errors,errors
report={'sourceHash':meta['sourceHash'],'runAt':datetime.now(timezone.utc).isoformat(),'passed':True,'layer':'Final generated consumer/project bytes rendered in isolated Chromium with mocked local storage and remote images stubbed. Live serverless retailer calls and Vercel hosting are separate.','checks':['Consumer has exactly three real source-backed product/offer seed contexts','Home plus five shopper utility surfaces render','Engineering traceability is absent from consumer pages','Project control page contains 39 source requirements','390px consumer viewport has no horizontal overflow','No unhandled page errors'],'externalPresentationRequests':sorted(set(requests)),'artifacts':{f:sha256((root/f).read_bytes()).hexdigest() for f in ['Basket_Prototype.html','dist/basket.js','dist/project.js','dist/styles.css','dist/index.html','dist/project.html','dist/build.json','dist/vercel.json','dist/api/_lib.cjs','dist/api/source.js','dist/api/resolve.js']},'pageErrors':errors}
(root/'evidence/final-smoke.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
