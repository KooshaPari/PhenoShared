"""Run the same fixed cases through prior Python reference and current TypeScript.
Parity is not a substitute for independent expected-value or live-source tests.
"""
from pathlib import Path
from datetime import datetime,timedelta,timezone
import importlib.util,json,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('basket_reference',ROOT/'tests/reference/basket_v1.py');ref=importlib.util.module_from_spec(spec);sys.modules[spec.name]=ref;spec.loader.exec_module(ref)
now=datetime.fromisoformat('2026-10-05T19:00:00+00:00')
def dt(v):return datetime.fromisoformat(v.replace('Z','+00:00'))
def iso(v):return v.astimezone(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
cases=json.loads((ROOT/'fixtures/parity.json').read_text());node={r['id']:r['output'] for r in json.loads(subprocess.check_output(['node','tests/parity-node.cjs'],cwd=ROOT))};results=[]
for c in cases:
 if c['type']=='freshness':out=ref.freshness(dt(c['last']) if c['last'] else None,now,c['failures'])
 elif c['type']=='wallet':
  rows=ref.reminder_schedule(item_id='p',revision=1,expiry_date=c['expiry'],expiry_instant=None,timezone_name=c['zone'],now=dt(c['now']),muted=c['muted'],active=not c['used'])
  out=[{'window':j['window_days'],'at':iso(dt(j['at'])),'catchUp':j['catch_up']} for j in rows]
 else:
  initial=c.get('initialPrice',12000)
  w=ref.WatchState('p',1,initial,'USD',last_seen_at=now-timedelta(hours=2) if initial is not None else None,last_stock=c.get('initialStock','in_stock') if initial is not None else 'unknown',last_price_minor=initial,active=c.get('active',True),tracking_confirmed=c.get('confirmed',True));events=[]
  for i,price in enumerate(c['prices']):
   at=now+timedelta(seconds=i+1)
   w,event=ref.evaluate(w,price=price,currency=c.get('currency','USD'),stock='in_stock',observed_at=at,now=at,observation_id='o'+str(i),accepted=c.get('accepted',True),confidence=c.get('confidence','high'),any_drop=c.get('anyDrop',True),target_minor=c.get('target'))
   if event:events.append({'price':event.price_minor,'baseline':event.baseline_minor,'reasons':list(event.reasons)})
  out={'events':events,'floor':w.floor_minor,'lastPrice':w.last_price_minor}
 results.append({'id':c['id'],'passed':out==node[c['id']],'python':out,'typescript':node[c['id']]})
report={'layer':'Cross-language parity on fixed fixtures, not independent source truth','sourceHash':json.loads((ROOT/'evidence/build.json').read_text())['sourceHash'],'runAt':datetime.now(timezone.utc).isoformat(),'passed':sum(r['passed'] for r in results),'failed':sum(not r['passed'] for r in results),'total':len(results),'results':results}
(ROOT/'evidence/parity-tests.json').write_text(json.dumps(report,indent=2))
for r in results:
 if not r['passed']:print('FAIL',r)
print(f"{report['passed']}/{report['total']} Python / TypeScript parity cases pass.")
raise SystemExit(1 if report['failed'] else 0)
