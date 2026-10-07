from copy import deepcopy
from datetime import datetime, timezone
from decimal import Decimal
import pytest
from reference.rules import *
NOW=datetime(2026,10,4,tzinfo=timezone.utc)
FUT='2026-10-06T00:00:00Z'; PAST='2026-10-03T00:00:00Z'

@pytest.mark.parametrize('x',[-1,True,False,0.0,float('nan'),float('inf'),'100',None])
def test_minor_rejects(x):
 with pytest.raises(RuleError):minor(x)
@pytest.mark.parametrize('x',[0,1,123456789])
def test_minor_accepts(x):assert minor(x)==x
@pytest.mark.parametrize('x',['usd','US','USDD','123','',None])
def test_currency_rejects(x):
 with pytest.raises(RuleError):currency(x)
@pytest.mark.parametrize('x',['2026-10-04', 'not a date',None])
def test_naive_time_rejected(x):
 with pytest.raises(RuleError):utc(x)
def test_idempotency_payload_guard():
 h=check_idempotency(None,{'a':1,'b':2})
 assert h==check_idempotency(h,{'b':2,'a':1})
 with pytest.raises(RuleError):check_idempotency(h,{'a':2})
def test_nan_hash_rejected():
 with pytest.raises(RuleError):request_hash({'x':float('nan')})
POL={'status':'active','starts_at':'2026-10-01T00:00:00Z','valid_until':FUT,'allowed_methods':['api'],'allowed_uses':['display'],'audience':'public','field_allowlist':['price']}
def test_policy_allowed():assert policy_allows(POL,method='api',use='display',audience='public',fields={'price'},now=NOW)
@pytest.mark.parametrize('patch', [{'status':'withdrawn'},{'valid_until':PAST},{'audience':'user'},{'allowed_uses':['train']},{'field_allowlist':[]}])
def test_policy_denied(patch):
 assert not policy_allows({**POL,**patch},method='api',use='display',audience='public',fields={'price'},now=NOW)
A={'brand':'aster','model':'a1','region':'US','color':'blue','pack_count':1,'condition':'new','identifiers':{'gtin':'synthetic-001'}}
def test_same_variant():assert identity_relation(A,A)==('same_variant',[])
@pytest.mark.parametrize('field,value',[('region','EU'),('pack_count',2),('condition','used'),('brand','other'),('bundle_contents',['bag'])])
def test_contradiction_no_merge(field,value):
 b={**A,field:value}
 assert identity_relation(A,b)[0]!='same_variant'
def test_same_model_not_variant():assert identity_relation(A,{**A,'color':'red'})[0]=='same_model'
def test_missing_required_not_merge():
 b={**A};del b['region'];assert identity_relation(A,b)[0]=='unresolved'
def test_conflicting_identifiers_not_merge():assert identity_relation(A,{**A,'identifiers':{'gtin':'synthetic-002'}})[0]=='unresolved'
def test_quote_worked_example():
 q=calculate_quote(unit_minor=12000,quantity=1,currency_code='USD',discount_bps=1000,shipping_minor=800,tax_minor=945)
 assert q.cash_due_minor==12545 and q.discount_minor==1200
 q2=calculate_quote(unit_minor=11200,quantity=1,currency_code='USD',tax_minor=980,conditional_return_minor=500)
 assert q2.cash_due_minor==12180 and q2.conditional_return_minor==500
@pytest.mark.parametrize('field',['shipping_minor','tax_minor','fee_minor'])
def test_unknown_not_zero(field):
 q=calculate_quote(unit_minor=10000,quantity=1,currency_code='USD',**{field:None})
 assert q.cash_due_minor is None and q.completeness=='incomplete'
@pytest.mark.parametrize('patch',[{'quantity':0},{'quantity':True},{'discount_bps':-1},{'discount_bps':10001},{'unit_minor':-1},{'tax_minor':float('nan')}])
def test_invalid_quote_inputs(patch):
 with pytest.raises(RuleError):calculate_quote(**{'unit_minor':100,'quantity':1,'currency_code':'USD',**patch})
def test_declared_rounding():assert calculate_quote(unit_minor=101,quantity=1,currency_code='USD',discount_bps=5000).discount_minor==51
PROMO={'verified':True,'expires_at':FUT,'minimum_minor':10000,'required_memberships':['member'],'stackability':'allowed','exclusive_with':['OTHER']}
def test_promo_eligibility():assert promo_eligible(PROMO,subtotal_minor=12000,now=NOW,owner_id='u',memberships={'member'},applied_codes=set())
@pytest.mark.parametrize('patch',[{'verified':False},{'expires_at':PAST},{'minimum_minor':15000},{'owner_id':'another'},{'required_memberships':['missing']},{'stackability':'unknown'}])
def test_promo_denial(patch):assert not promo_eligible({**PROMO,**patch},subtotal_minor=12000,now=NOW,owner_id='u',memberships={'member'},applied_codes={'EXISTING'})
def test_exclusive_promo():assert not promo_eligible(PROMO,subtotal_minor=12000,now=NOW,owner_id='u',memberships={'member'},applied_codes={'OTHER'})
W={'state':'ACTIVE','expires_at':FUT,'target_ids':['v1'],'currency':'USD','price_basis':'cash_due','condition':'at_or_below','threshold_minor':10000}
Q=calculate_quote(unit_minor=10000,quantity=1,currency_code='USD')
def test_watch_threshold():assert watch_qualifies(W,Q,variant_id='v1',in_stock=True,now=NOW)
@pytest.mark.parametrize('patch',[{'state':'PAUSED'},{'expires_at':PAST},{'target_ids':['v2']},{'currency':'EUR'},{'condition':'below'},{'threshold_minor':9999}])
def test_watch_not_qualifying(patch):assert not watch_qualifies({**W,**patch},Q,variant_id='v1',in_stock=True,now=NOW)
@pytest.mark.parametrize('stock',[False,None])
def test_watch_stock_unknown(stock):assert not watch_qualifies(W,Q,variant_id='v1',in_stock=stock,now=NOW)
def test_watch_unknown_cash():
 q=calculate_quote(unit_minor=1000,quantity=1,currency_code='USD',shipping_minor=None)
 assert not watch_qualifies(W,q,variant_id='v1',in_stock=True,now=NOW)
def test_episode_dedupe():
 assert episode_key('w',1,'v','drop1')==episode_key('w',1,'v','drop1')
 assert episode_key('w',1,'v','drop1')!=episode_key('w',2,'v','drop1')
def test_commission_does_not_rank():
 a={'offer_id':'a','currency':'USD','cash_due_minor':12000,'completeness':'complete','exact_match':True,'commission':1000}
 b={**a,'offer_id':'b','cash_due_minor':11000,'commission':0}
 c={**a,'offer_id':'c','cash_due_minor':None,'completeness':'incomplete'}
 ranked,incomplete=rank_complete_offers([a,b,c])
 assert [x['offer_id'] for x in ranked]==['b','a'] and incomplete==[c]
@pytest.mark.parametrize('current,target',[('DRAFT','CONFIRMED'),('OUTCOME_UNKNOWN','SUBMITTING'),('CONFIRMED','SUBMITTING'),('APPROVED','CONFIRMED')])
def test_invalid_purchase_transition(current,target):
 with pytest.raises(RuleError):purchase_transition(current,target)
def test_unknown_requires_reconcile():
 with pytest.raises(RuleError):purchase_transition('OUTCOME_UNKNOWN','CONFIRMED')
 assert purchase_transition('OUTCOME_UNKNOWN','CONFIRMED',reconciled=True)=='CONFIRMED'
PQ={'completeness':'complete','expires_at':FUT,'quote_hash':'hash1','currency':'USD','cash_due_minor':10000}
PA={'intent_id':'i1','quote_hash':'hash1','currency':'USD','max_cash_due_minor':11000,'expires_at':FUT}
def test_purchase_preflight():assert authorize_purchase(quote=PQ,approval=PA,now=NOW,expected_quote_hash='hash1',intent_id='i1',available_budget_minor=20000)==10000
@pytest.mark.parametrize('qpatch,apatch,budget',[({'completeness':'incomplete'},{},20000),({'expires_at':PAST},{},20000),({'quote_hash':'other'},{},20000),({}, {'revoked':True},20000),({}, {'currency':'EUR'},20000),({}, {'intent_id':'i2'},20000),({}, {'max_cash_due_minor':9000},20000),({}, {},9000)])
def test_purchase_preflight_denial(qpatch,apatch,budget):
 with pytest.raises(RuleError):authorize_purchase(quote={**PQ,**qpatch},approval={**PA,**apatch},now=NOW,expected_quote_hash='hash1',intent_id='i1',available_budget_minor=budget)
def test_workload_reproduces_spec():
 r=workload(active_contexts=200,checks_daily=4,cold_contexts=15000,cold_interval_days=7,days=30,browser_share=Decimal('.1'),browser_seconds=30,artifact_bytes=150000)
 assert round(r['checks'])==88286
 assert round(r['browser_hours'],1)==Decimal('73.6')
 assert round(r['artifact_GB'],2)==Decimal('13.24')

def test_future_policy_denied():
 assert not policy_allows({**POL,'starts_at':FUT},method='api',use='display',audience='public',fields={'price'},now=NOW)
def test_malformed_policy_denied():
 p={**POL};del p['starts_at']
 assert not policy_allows(p,method='api',use='display',audience='public',fields={'price'},now=NOW)
def test_unknown_model_not_sibling():
 assert identity_relation({'color':'blue'},{'color':'red'})[0]!='same_model'
