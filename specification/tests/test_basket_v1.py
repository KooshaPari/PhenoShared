from datetime import datetime,timedelta,timezone
from decimal import Decimal
import json,re
from pathlib import Path
import pytest
from jsonschema import Draft202012Validator,FormatChecker,ValidationError
from reference.basket_v1 import *
P=Path(__file__).resolve().parents[1]
load=lambda x:json.loads((P/x).read_text())
NOW=datetime(2026,10,4,12,tzinfo=timezone.utc)

def test_local_identical_gtin_never_global_key():
 assert local_identity('store-a','same-gtin','S')!=local_identity('store-b','same-gtin','S')
 assert local_identity('store-a','same-gtin','S')!=local_identity('store-a','same-gtin','M')
 assert local_identity('store-a','same-gtin','S')==local_identity('store-a','same-gtin','S')

@pytest.mark.parametrize('operation',['searchProducts','genie','executePurchase','createMatchedWatch','connectCard','forecast'])
def test_v1_no_target_operation(operation):
 with pytest.raises(ContractError,match='release_disabled'):authorize_operation(load('release/v1.manifest.json'),operation,owned=True)

def test_owned_resource_required():
 with pytest.raises(ContractError,match='forbidden'):authorize_operation(load('release/v1.manifest.json'),'listWallet',owned=False)

@pytest.mark.parametrize('age,failures,expected',[(0,0,'fresh'),(24,0,'fresh'),(24.01,0,'recent'),(72,1,'recent'),(72.01,0,'stale'),(1,2,'stale'),(-1,0,'unknown')])
def test_freshness_boundary(age,failures,expected):assert freshness(NOW-timedelta(hours=age),NOW,failures)==expected

def test_unknown_no_success():assert freshness(None,NOW,4)=='unknown'

@pytest.mark.parametrize('changes,expected',[
 ({'variant_confirmed':False},('quarantined','low')),({'conflict':True},('quarantined','low')),
 ({'context_matches':False},('quarantined','low')),({'currency':None},('quarantined','low')),
 ({'previous_currency':'EUR'},('quarantined','low')),({'price':2900,'previous_price':10000},('quarantined','low')),
 ({'price':3000,'previous_price':10000},('accepted','high')),({'method':'adapter'},('accepted','medium')),
 ({'method':'unknown'},('rejected','low'))])
def test_qualification(changes,expected):
 d=dict(price=10000,currency='USD',variant_confirmed=True,conflict=False,context_matches=True,method='structured_page')
 d.update(changes);assert qualify_observation(**d)==expected

@pytest.mark.parametrize('value',[True,-1,1.1,float('nan'),float('inf'),9007199254740992])
def test_bad_money(value):
 with pytest.raises(ContractError):minor(value)

def sequence(prices,**kwargs):
 s=WatchState('w1',1,12000,'USD');events=[]
 for i,price in enumerate(prices):
  s,e=evaluate(s,price=price,currency='USD',stock='in_stock',observed_at=NOW+timedelta(minutes=i),now=NOW+timedelta(minutes=i),observation_id=f'o{i}',**kwargs)
  if e:events.append(e)
 return s,events

def test_any_drop_no_threshold():
 s,e=sequence([11999,11998]);assert [x.price_minor for x in e]==[11999,11998]

def test_bounce_no_duplicate():
 s,e=sequence([10000,11000,10000,9999]);assert [x.price_minor for x in e]==[10000,9999]

def test_no_baseline_first_point_no_alert():
 s=WatchState('w',1,None,'USD');s,e=evaluate(s,price=100,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o')
 assert e is None and s.floor_minor==100

def test_unknown_to_stock_is_not_restock():
 s=WatchState('w',1,100,'USD');s,e=evaluate(s,price=100,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o')
 assert e is None

def test_oos_restock_one_episode():
 s=WatchState('w',1,100,'USD',last_stock='out_of_stock')
 s,e=evaluate(s,price=100,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o')
 assert e.reasons==('restock',)
 _,e2=evaluate(s,price=100,currency='USD',stock='in_stock',observed_at=NOW+timedelta(minutes=1),now=NOW+timedelta(minutes=1),observation_id='o2')
 assert e2 is None

def test_target_and_drop_consolidated():
 s=WatchState('w',1,120,'USD',last_price_minor=110)
 _,e=evaluate(s,price=99,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o',target_minor=100)
 assert e.reasons==('any_drop','target')

@pytest.mark.parametrize('changes',[{'accepted':False},{'confidence':'low'},{'failures':2},{'currency':'EUR'}])
def test_invalid_trigger_leaves_floor(changes):
 s=WatchState('w',1,100,'USD');d=dict(price=1,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o');d.update(changes)
 s2,e=evaluate(s,**d);assert e is None and s2.floor_minor==100

def test_late_result_not_current():
 s=WatchState('w',1,100,'USD',last_seen_at=NOW)
 s2,e=evaluate(s,price=1,currency='USD',stock='in_stock',observed_at=NOW-timedelta(minutes=1),now=NOW,observation_id='old')
 assert e is None and s2==s

def test_retry_same_observation_dedup():
 s=WatchState('w',1,100,'USD');kw=dict(price=90,currency='USD',stock='in_stock',observed_at=NOW,now=NOW,observation_id='o')
 s,e=evaluate(s,**kw);s2,e2=evaluate(s,**kw);assert e and e2 is None and s2==s

def test_reminder_calendar_windows():
 r=reminder_schedule(item_id='x',revision=1,expiry_date='2026-10-31',expiry_instant=None,timezone_name='America/Los_Angeles',now=NOW)
 assert [datetime.fromisoformat(x['at']).day for x in r]==[17,24,28,30]

def test_late_creation_one_catchup():
 r=reminder_schedule(item_id='x',revision=1,expiry_date='2026-10-31',expiry_instant=None,timezone_name='America/Los_Angeles',now=datetime(2026,10,29,20,tzinfo=timezone.utc))
 assert len(r)==2 and sum(x['catch_up'] for x in r)==1

def test_expiry_date_valid_through_local_day():
 r=reminder_schedule(item_id='x',revision=1,expiry_date='2026-10-31',expiry_instant=None,timezone_name='America/Los_Angeles',now=datetime(2026,11,1,1,tzinfo=timezone.utc))
 assert r  # still October31 locally

def test_expired_no_reminder():
 assert reminder_schedule(item_id='x',revision=1,expiry_date='2026-10-31',expiry_instant=None,timezone_name='America/Los_Angeles',now=datetime(2026,11,1,9,tzinfo=timezone.utc))==[]

def test_dst_calendar_not_24h_subtraction():
 r=reminder_schedule(item_id='x',revision=1,expiry_date='2026-11-02',expiry_instant=None,timezone_name='America/Los_Angeles',now=NOW,windows=[3,1])
 assert datetime.fromisoformat(r[0]['at']).utcoffset()!=datetime.fromisoformat(r[1]['at']).utcoffset()

@pytest.mark.parametrize('revision,status,muted,expected',[(1,'active',False,True),(2,'active',False,False),(1,'used',False,False),(1,'expired',False,False),(1,'active',True,False)])
def test_dispatch_current_revision(revision,status,muted,expected):
 assert reminder_dispatch_allowed(1,revision,status,muted,NOW+timedelta(days=1),NOW)==expected

def test_unknown_expiry_no_countdown():
 assert reminder_schedule(item_id='x',revision=1,expiry_date=None,expiry_instant=None,timezone_name='UTC',now=NOW)==[]

def test_crispi_cash_and_future_separate():
 q=value_breakdown(24999,0,0,0,future_benefits=[{'origin_id':'portal','amount_minor':10000},{'origin_id':'macys','amount_minor':4000}])
 assert q['checkout_total_minor']==24999 and q['new_external_payment_minor']==24999 and q['face_value_scenario_minor']==10999

def test_gift_card_is_not_new_discount():
 q=value_breakdown(10000,0,0,0,purchased_tender_minor=5000)
 assert q['new_external_payment_minor']==5000 and q['face_value_scenario_minor']==10000

def test_missing_total_not_zero():
 q=value_breakdown(24999,0,None,None);assert not q['complete'] and q['checkout_total_minor'] is None

def test_same_origin_not_earned_and_redeemed():
 with pytest.raises(ContractError,match='double count'):value_breakdown(10000,0,0,0,consumed_origin_ids=['x'],future_benefits=[{'origin_id':'x','amount_minor':4000}])

def test_portal_routes_not_automatically_stackable():
 assert not compatible_routes(['portal_a','basket_affiliate'])
 assert compatible_routes(['portal_a'])
 assert compatible_routes(['coupon_x','portal_a'],[frozenset(['coupon_x','portal_a'])])

@pytest.mark.parametrize('rates,expected',[(['.4','.25','.2','.90'],'proceed_source_gate'),(['.1','.1','.2','.90'],'iterate_behavior'),(['.5','.5','.5','.80'],'hold_iterate_reliability'),(['.5','.5','.5','.69'],'pause_or_narrow'),(['.5','.5','.09','.95'],'pause_or_narrow')])
def test_source_beta_rules(rates,expected):assert beta_decision(*map(Decimal,rates))==expected

def test_business_metrics_never_waive_security():assert beta_decision(*[Decimal('1')]*4,critical_defect=True)=='blocked_critical_defect'

@pytest.mark.parametrize('name',sorted(load('contracts/v1/openapi.json')['components']['schemas']))
def test_v1_schema_meta(name):Draft202012Validator.check_schema(load(f'contracts/v1/{name}.schema.json'))

@pytest.mark.parametrize('schema,fixture',[('WalletCreate','wallet_create'),('CaptureRequest','capture_request'),('WatchRule','watch_rule')])
def test_v1_schema_examples(schema,fixture):Draft202012Validator(load(f'contracts/v1/{schema}.schema.json'),format_checker=FormatChecker()).validate(load(f'fixtures/v1/{fixture}.json'))

def test_wallet_patch_validates_merged_record_not_only_patch():
 row=load('fixtures/v1/wallet_create.json');row['percent_bps']=None
 with pytest.raises(ValidationError):Draft202012Validator(load('contracts/v1/WalletCreate.schema.json')).validate(row)

def test_target_requires_amount():
 r=load('fixtures/v1/watch_rule.json');r['events']=['target']
 with pytest.raises(ValidationError):Draft202012Validator(load('contracts/v1/WatchRule.schema.json')).validate(r)

def test_source39_preserved():
 r=load('data/source_requirements.json');assert len(r)==39
 assert {x['id'] for x in r}=={f'{p}-{i:02}' for p,n in [('SF',7),('WL',6),('WA',5),('PE',6),('RS',4),('OP',5),('BP',4),('GE',2)] for i in range(1,n+1)}
 assert all(x['source']['id']=='I03' and x['source']['page'] for x in r)

def test_v1_source14_operations_and_manifest():
 a=load('contracts/v1/openapi.json');ops=[v for x in a['paths'].values() for k,v in x.items() if k in ('get','post','patch','delete','put')]
 assert sum(not x['x-design-addition'] for x in ops)==14
 assert {x['operationId'] for x in ops}==set(load('release/v1.manifest.json')['allowed_operations'])
 assert all(x['x-product-release']=='V1' for x in ops)

def test_f7_and_seed_are_distinct():
 c=load('qualification/cohorts.json');assert len(c['F7'])==7 and len(c['FS2'])==2
 assert {x['name'] for x in c['F7']}.isdisjoint(x['name'] for x in c['FS2'])
 assert c['Q10']['status']=='frame_and_sampling_pending'

def test_v1_sql_and_future_bridge_are_not_global_bootstrap():
 sql=(P/'db/v1/001_foundation.reference.sql').read_text()
 assert 'NOT EXECUTED' in sql and 'CREATE TABLE retailer_product' in sql and 'FORCE ROW LEVEL SECURITY' in sql
 assert 'CREATE TABLE canonical_variant' not in sql and 'CREATE TABLE wallet_secret' in sql
 bridge=(P/'db/v2/002_identity_bridge.reference.sql').read_text();assert 'UPDATE basket_v1.observation' not in bridge

def test_release_sources_and_no_zero_status_claims():
 rs=load('data/requirements.json');assert all(r['status']=='specified' and r['implementation_evidence'] is None for r in rs)
 assert load('release/v1.manifest.json')['deployed'] is False


@pytest.mark.parametrize('operation', ['getOperatorSourceHealth','setSourceControl','correctObservation','listOperatorReviewCases','suppressSourceAlerts'])
def test_operator_api_denies_shopper(operation):
 manifest=load('release/v1.manifest.json')
 with pytest.raises(ContractError,match='forbidden_role'):
  authorize_operation(manifest,operation,owned=True,role='shopper')
 authorize_operation(manifest,operation,owned=True,role='operator')

def test_resume_requires_qualification_reference():
 data={'action':'resume','capabilities':['price'],'expected_version':1,'reason':'Operator reviewed current source evidence','qualification_ref':None}
 schema=load('contracts/v1/SourceControlRequest.schema.json')
 with pytest.raises(ValidationError):Draft202012Validator(schema).validate(data)
 data['qualification_ref']='qualified_release_1'
 Draft202012Validator(schema).validate(data)

def test_invalidated_price_is_not_replacement():
 schema=load('contracts/v1/ObservationCorrectionRequest.schema.json')
 data={'action':'invalidate','expected_context_version':1,'reason':'Incorrect selected variant','evidence_ref':'evidence_1','replacement':None}
 Draft202012Validator(schema).validate(data)
 data['action']='replace'
 with pytest.raises(ValidationError):Draft202012Validator(schema).validate(data)


@pytest.mark.parametrize('key,value', [('code','SYNTHETIC-EDIT'),('title','New title'),('notes','Updated notes')])
def test_metadata_edit_retains_sent_reminder_windows(key,value):
    old={'expiry':{'date':'2026-10-31','timezone':'America/Los_Angeles'},'reminder_days':[14,7,3,1]}
    new={**old,key:value}
    assert next_reminder_revision(3,old,new)==3

@pytest.mark.parametrize('key,value', [('expiry',{'date':'2026-11-30','timezone':'UTC'}),('reminder_days',[3,1]),('reminder_local_hour',10),('reminder_channel','digest')])
def test_schedule_edit_creates_new_revision(key,value):
    old={'expiry':{'date':'2026-10-31','timezone':'America/Los_Angeles'},'reminder_days':[14,7,3,1]}
    assert next_reminder_revision(3,old,{**old,key:value})==4
