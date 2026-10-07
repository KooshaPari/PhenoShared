#!/usr/bin/env python3
"""Case-level receipts for the verifier's own tests. No product-release attestation."""
import unittest,json,sys,datetime
from pathlib import Path
K=Path(__file__).resolve().parents[1];sys.path.insert(0,str(K/'tests_handoff'));import test_handoff
class Recorded(unittest.TextTestResult):
 def __init__(self,*a,**kw):super().__init__(*a,**kw);self.rows=[]
 def addSuccess(self,t):super().addSuccess(t);self.rows.append({'id':t.id(),'status':'PASS'})
 def addFailure(self,t,e):super().addFailure(t,e);self.rows.append({'id':t.id(),'status':'FAIL','reason':str(e[1])[:2000]})
 def addError(self,t,e):super().addError(t,e);self.rows.append({'id':t.id(),'status':'FAIL','reason':str(e[1])[:2000]})
 def addSkip(self,t,r):super().addSkip(t,r);self.rows.append({'id':t.id(),'status':'SKIPPED','reason':str(r)})
 def addExpectedFailure(self,t,e):super().addExpectedFailure(t,e);self.rows.append({'id':t.id(),'status':'XFAIL'})
 def addUnexpectedSuccess(self,t):super().addUnexpectedSuccess(t);self.rows.append({'id':t.id(),'status':'XPASS'})
s=unittest.defaultTestLoader.loadTestsFromModule(test_handoff);r=unittest.TextTestRunner(verbosity=1,resultclass=Recorded).run(s)
build=json.loads((K/'prototype/evidence/build.json').read_text())
report={'sourceHash':build['sourceHash'],'runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':sum(x['status']=='PASS' for x in r.rows),'failed':sum(x['status']=='FAIL' for x in r.rows),'total':len(r.rows),'results':r.rows,'scope':'Tests of handoff/selection/protocol/trace integrity, NOT completed product services.'}
(K/'evidence/handoff-self.json').write_text(json.dumps(report,indent=2)+'\n');raise SystemExit(0 if r.wasSuccessful() and all(x['status']=='PASS' for x in r.rows) else 1)
