"""Generated HTTP checks against unchanged V1 OpenAPI, synthetic loopback only.
No credentials, raw requests, or responses are emitted into evidence.
This lane checks documented status/content/schema; BDD/FA checks behavior.
"""
from pathlib import Path
import json, os, subprocess, select
import schemathesis
from schemathesis import GenerationMode
from schemathesis.core.failures import FailureGroup
from hypothesis import given, settings, seed, HealthCheck
ROOT=Path(__file__).resolve().parents[3]
server=subprocess.Popen(['node','services/core/tests/schema-server.mjs'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
report={'schema':'specification/contracts/v1/openapi.json','scope':'watch operations, manual capture, Wallet reads, deletion operations, preferences and retailer catalogue; not whole-API qualification','seed':20261008,'operations':[]}
try:
    if not select.select([server.stdout],[],[],30)[0]:raise RuntimeError('fixture startup deadline')
    env=json.loads(server.stdout.readline())
    assert env['origin'].startswith('http://127.0.0.1:')
    schema=schemathesis.openapi.from_path(ROOT/report['schema'])
    checks=[schemathesis.checks.not_a_server_error,schemathesis.checks.status_code_conformance,schemathesis.checks.content_type_conformance,schemathesis.checks.response_schema_conformance]
    for path,method in [('/watches','GET'),('/watches','POST'),('/watches/{id}','GET'),('/watches/{id}','PATCH'),('/captures/resolve','POST'),('/wallet','GET'),('/watches/{id}','DELETE'),('/wallet/{id}','DELETE'),('/operations/{id}','GET'),('/me/preferences','GET'),('/me/preferences','PATCH'),('/retailers','GET')]:
        operation=schema[path][method]
        for mode in [GenerationMode.POSITIVE,GenerationMode.NEGATIVE]:
            counts={};failures=[]
            @seed(20261008)
            @settings(max_examples=25,deadline=None,database=None,suppress_health_check=[HealthCheck.too_slow,HealthCheck.filter_too_much])
            @given(operation.as_strategy(generation_mode=mode))
            def run(case):
                # Auth is a private synthetic fixture credential. Keep all other
                # generated fields, including generated path and command keys.
                response=case.call(base_url=env['origin'],headers={'Authorization':'Bearer '+env['token']},timeout=10)
                counts[str(response.status_code)]=counts.get(str(response.status_code),0)+1
                try:case.validate_response(response,checks=checks)
                except (Exception,FailureGroup) as error:
                    failures.append(type(error).__name__)
                    raise
            try:run();status='PASS'
            except (Exception,FailureGroup) as error:status='FAIL';failures.append(type(error).__name__)
            report['operations'].append({'path':path,'method':method,'generation':mode.value,'status':status,'responses':counts,'failure_types':sorted(set(failures))})
    report['status']='PASS' if all(x['status']=='PASS' for x in report['operations']) else 'FAIL'
except (Exception,FailureGroup) as error:
    report['status']='BLOCKED';report['reason']=type(error).__name__
finally:
    server.terminate()
    try:server.wait(timeout=10)
    except subprocess.TimeoutExpired:server.kill();server.wait()
print(json.dumps(report,indent=2))
raise SystemExit({'PASS':0,'FAIL':1,'BLOCKED':2}[report['status']])
