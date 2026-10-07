from __future__ import annotations
from .core import load,ROOT,CheckError

def request_schema_errors(method,path,body):
    """Validate actual request shape; aliases in URL paths do not weaken body validation."""
    from jsonschema import Draft202012Validator,FormatChecker
    import re
    api=load(ROOT/'specification/contracts/v1/openapi.json')
    for route,ops in api['paths'].items():
        rx='^'+re.sub(r'\{[^}]+\}',r'[^/]+',route)+'$'
        if not re.fullmatch(rx,path):continue
        op=ops.get(method.lower())
        if not op:raise CheckError('Unknown operation '+method+' '+path)
        rb=op.get('requestBody')
        if not rb:return [] if body is None else ['Unexpected body on bodyless operation']
        schema=rb['content']['application/json']['schema']
        top={**schema,'components':api.get('components',{})}
        return [e.message for e in Draft202012Validator(top,format_checker=FormatChecker()).iter_errors(body)]
    raise CheckError('Unknown API path '+path)

def observed_contract_gaps(root=ROOT):
    api=load(root/'specification/contracts/v1/openapi.json')['components']['schemas'];issues=[]
    comparisons=[('CD-001','WatchCreate','notes','Watch','notes'),('CD-001','WatchPatch','notes','Watch','notes'),('CD-002','WatchCreate','manual_title','Watch','title')]
    for id,i,ip,o,op in comparisons:
        x=api[i]['properties'][ip];y=api[o]['properties'][op]
        if x.get('maxLength',0)>y.get('maxLength',float('inf')):
            issues.append({'id':id,'input':i+'.'+ip,'input_max_length':x['maxLength'],'output':o+'.'+op,'output_max_length':y['maxLength'],'status':'BLOCKED_CONTRACT_DECISION'})
    return issues
