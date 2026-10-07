import shutil
"""Tests OF the iteration handoff/verifier, not evidence for a completed Shopping Home service.
Ephemeral driver programs below deliberately respond incorrectly. None implements product behavior.
"""
from pathlib import Path
import copy,json,os,sys,tempfile,unittest
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from agentlib.core import *
from agentlib.protocol import pointer,assertion,same,Driver,MISSING
from agentlib.contracts import request_schema_errors,observed_contract_gaps
from alpha_acceptance import selected,evaluate
from agent_check import choose
from types import SimpleNamespace

class Receipts(unittest.TestCase):
    def good(self):return {'passed':1,'failed':0,'total':1,'results':[{'id':'required','status':'PASS'}]}
    def test_complete_case_pass(self):self.assertEqual(receipt_verdict(self.good(),['required']),'PASS')
    def test_empty_suite_not_green(self):self.assertNotEqual(receipt_verdict({'passed':0,'results':[]},[]),'PASS')
    def test_missing_required_case(self):self.assertEqual(receipt_verdict(self.good(),['missing']),'MISSING_CASES')
    def test_duplicate_identifier(self):
        r=self.good();r['results']*=2;r['passed']=2;r['total']=2
        self.assertEqual(receipt_verdict(r,['required']),'DUPLICATE_OR_INVALID_CASE')
    def test_forged_pass_counter(self):
        r=self.good();r['passed']=50000;self.assertEqual(receipt_verdict(r,['required']),'INCONSISTENT_COUNTER')
    def test_hidden_row_failure(self):
        r=self.good();r['results'][0]['status']='FAIL';self.assertEqual(receipt_verdict(r,['required']),'FAIL')
    def test_boolean_failure_cannot_be_hidden(self):
        r=self.good();r['results'][0]['passed']=False;self.assertEqual(receipt_verdict(r,['required']),'FAIL')
    def test_skipped_is_not_success(self):
        for state in ['SKIP','SKIPPED','XFAIL','XPASS','NOT_RUN','BLOCKED']:
            r=self.good();r['results'][0]['status']=state;self.assertEqual(receipt_verdict(r,['required']),'UNEXECUTED_CASE')
    def test_delegation_requires_exact_allowance(self):
        r=self.good();r['results'].append({'id':'delegate','status':'DEFERRED_TO_GRADER_SELF_TEST'});r.update(deferred=1,total=2)
        self.assertNotEqual(receipt_verdict(r,['required','delegate']),'PASS')
        self.assertEqual(receipt_verdict(r,['required','delegate'],['delegate']),'PASS')
    def test_unexecuted_boolean_record(self):
        r=self.good();r['results'][0]={'id':'required'};self.assertEqual(receipt_verdict(r,['required']),'UNEXECUTED_CASE')
    def test_counter_claim_cannot_replace_results(self):self.assertNotEqual(receipt_verdict({'passed':1,'failed':0},['required']),'PASS')
    def test_junit_skip_and_zero_are_not_success(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'x.xml';p.write_text('<testsuite><testcase name="a"><skipped/></testcase></testsuite>');self.assertNotEqual(junit_verdict(p)[0],'PASS')
            p.write_text('<testsuite/>');self.assertNotEqual(junit_verdict(p)[0],'PASS')

class Integrity(unittest.TestCase):
    def test_original_oracle_unchanged(self):self.assertEqual(check_lock(ROOT,'behavior/oracle.lock.json'),[])
    def test_complete_228_row_matrix(self):
        r=validate_trace(ROOT);self.assertEqual(r['status'],'PASS',r['errors']);self.assertEqual(r['requirements'],228);self.assertEqual(r['source_requirements'],39);self.assertEqual(r['verification_plans'],61)
    def test_service_cases_do_not_claim_implementation(self):
        c=load(ROOT/'agent/alpha_scenarios.json');self.assertEqual(c['independent_review'],'not obtained')
        for t in c['cases']:self.assertEqual(t['status_at_delivery'],'NOT_IMPLEMENTED')
    def test_plan_only_never_qualified(self):
        for r in load(ROOT/'agent/traceability_matrix.json'):
            self.assertEqual(r['full_requirement_status'],'NOT_QUALIFIED')
            if r['verification_readiness']=='PLAN_ONLY':self.assertEqual(r['case_ids'],[])
    def test_original_normative_wording_preserved(self):
        old={r['id']:r for r in load(ROOT/'specification/data/requirements.json')}
        for r in load(ROOT/'agent/traceability_matrix.json'):self.assertEqual(r['requirement'],old[r['requirement_id']]['requirement']);self.assertEqual(r['source'],old[r['requirement_id']]['source'])
    def test_local_integrity_detects_changed_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'x').write_text('a');write(p/'lock.json',{'files':{'x':sha(p/'x')}});self.assertEqual(check_lock(p,'lock.json'),[]);(p/'x').write_text('b');self.assertEqual(check_lock(p,'lock.json'),['x'])
    def test_missing_protected_file_fails(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);write(p/'lock.json',{'files':{'absent':'0'*64}});self.assertEqual(check_lock(p,'lock.json'),['absent'])
    def test_traversal_rejected(self):
        for p in ['../outside','/etc/passwd','a/../../x']:
            with self.assertRaises(CheckError):contained(ROOT,p,False)
    def test_symlinks_rejected(self):
        if os.name=='nt':
            self.assertRaises(CheckError,contained,ROOT,'../outside',False)
            return # Portable path check only; actual Windows symlinks remain a device qualification.
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'a').write_text('x');(p/'b').symlink_to(p/'a')
            with self.assertRaises(CheckError):contained(p,'b')
    def test_nonfinite_json_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'x';p.write_text('{"a":NaN}')
            with self.assertRaises(CheckError):load(p)
    def test_no_customer_private_defaults_in_fixture(self):
        b=load(ROOT/'agent/fixtures/alpha_base.json');self.assertEqual(b['data_class'],'synthetic_test_only')
        self.assertIn('TEST-ONLY-NOT-REDEEMABLE',canonical(b))
    def test_version_streams_are_not_renumbered(self):
        old=load(ROOT/'release/versions.json');new=load(ROOT/'release/current.json')
        for k in ['system_spec','source_prd','drop','behavior_contract','extension_package']:self.assertEqual(old[k],new[k])
        self.assertNotEqual(old['kit_id'],new['kit_id'])

class Selection(unittest.TestCase):
    def args(self,**kw):return SimpleNamespace(tier='fast',requirement=None,packet=None,changed=None,**kw) if not kw else SimpleNamespace(**{**dict(tier='fast',requirement=None,packet=None,changed=None),**kw})
    def test_default_fast_includes_all_core(self):self.assertEqual(choose(ROOT,self.args())[0],['domain','parity','replay','acceptance','grader-self','package'])
    def test_unknown_requirement_blocked(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(requirement='NO-SUCH-REQUIREMENT'))
    def test_unknown_packet_blocked(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(packet='P99'))
    def test_unknown_path_gets_conservative_suite(self):self.assertIn('domain',choose(ROOT,self.args(changed=['unknown/file.ts']))[0])
    def test_services_select_blocked_integration(self):self.assertIn('alpha',choose(ROOT,self.args(changed=['services/api.ts']))[0])
    def test_new_client_cannot_inherit_preview_qualification(self):
        with tempfile.TemporaryDirectory() as t:
            k=Path(t)
            for f in ['agent/test_catalog.json','agent/traceability_matrix.json','agent/work_packets.json']:
                (k/f).parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/f,k/f)
            (k/'apps/web').mkdir(parents=True)
            self.assertIn('new-client-binding',choose(k,self.args(tier='full'))[0])

    def test_full_cannot_be_filtered(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(tier='full',requirement='SF-05'))
    def test_empty_alpha_selection_rejected(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),packet='P99')
    def test_alpha_explicit_subset_retains_case(self):
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);self.assertEqual(len(c),1)
    def test_v2_migration_does_not_gate_v1(self):
        c=load(ROOT/'agent/alpha_scenarios.json')
        v1=selected(c,profile='founder-alpha');allc=selected(c,profile='all-planned')
        self.assertEqual(len(v1),54);self.assertEqual(len(allc),55)
        self.assertNotIn('FA-DATA-08',[x['id'] for x in v1])
        self.assertEqual(next(x for x in allc if x['id']=='FA-DATA-08')['packet'],'P10')
    def test_future_case_requires_explicit_phase(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-DATA-08'],profile='founder-alpha')
    def test_unknown_alpha_case_rejected(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['BOGUS'])

class CandidateScenarios(unittest.TestCase):
    def test_unique_cases_and_assertions(self):
        c=load(ROOT/'agent/alpha_scenarios.json')['cases'];self.assertEqual(len(c),len({x['id'] for x in c}));self.assertTrue(c)
        for x in c:
            self.assertTrue(x['requirements']);self.assertTrue(any(s['assertions'] for s in x['steps']));self.assertEqual([s['step_id'] for s in x['steps']],list(range(1,len(x['steps'])+1)))
            for s in x['steps']:
                for a in s['assertions']:self.assertIn(a['op'],['eq','absent','length','one_of']);self.assertTrue(a['path'].startswith('/'))
    def test_negative_auth_request_shapes_are_otherwise_valid(self):
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:
            for s in c['steps']:
                if s['action']!='request':continue
                p=s['params'];body=copy.deepcopy(p['body'])
                if c['id']=='FA-AUTH-03':
                    self.assertTrue(request_schema_errors(p['method'],p['path'],body));body.pop('owner_id')
                self.assertEqual(request_schema_errors(p['method'],p['path'],body),[],c['id'])
    def test_contract_gaps_remain_visible_not_silently_fixed(self):
        records=load(ROOT/'agent/contract_decisions.json');self.assertEqual(observed_contract_gaps(),records['observed_schema_mismatches']);self.assertTrue(records['observed_schema_mismatches'])
        self.assertTrue(all(x['status']=='UNRESOLVED' for x in records['decisions']))
    def test_no_unlinked_service_requirements(self):
        req={r['id'] for r in load(ROOT/'specification/data/requirements.json')}
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:self.assertTrue(set(c['requirements']).issubset(req),c['id'])
    def test_service_cases_have_reciprocal_matrix_edges(self):
        m={r['requirement_id']:r for r in load(ROOT/'agent/traceability_matrix.json')}
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:
            for r in c['requirements']:self.assertIn(c['id'],m[r]['service_case_ids'])
    def test_named_seller_cohorts_are_not_collapsed(self):
        text=(ROOT/'agent/work_packets.json').read_text();self.assertIn('F7/FS2',text);self.assertIn('Q5+Q10',text)

class Protocol(unittest.TestCase):
    def test_json_pointer_arrays_and_escapes(self):self.assertEqual(pointer({'a/b':[{'x~y':9}]},'/a~1b/0/x~0y'),9)
    def test_absent_is_not_null(self):self.assertTrue(assertion({},dict(path='/x',op='absent')));self.assertFalse(assertion({'x':None},dict(path='/x',op='absent')))
    def test_bool_is_not_money(self):self.assertFalse(same(True,1));self.assertFalse(same(False,0))
    def test_one_of_requires_exact_values(self):self.assertTrue(assertion({'status':403},dict(path='/status',op='one_of',value=[403,404])));self.assertFalse(assertion({'status':400},dict(path='/status',op='one_of',value=[403,404])))
    def test_missing_required_field_fails(self):self.assertFalse(assertion({},dict(path='/x',op='eq',value=None)))
    def test_unknown_operator_fails(self):
        with self.assertRaises(CheckError):assertion({},dict(path='/x',op='execute_python',value=1))
    def run_driver(self,code,expected):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'driver.py').write_text(code)
            with Driver([sys.executable,'driver.py'],p,p/'stderr',0.25 if expected=='TIMEOUT' else 3) as driver:
                with self.assertRaisesRegex(CheckError,expected):driver.call('inspect',{})
    def test_wrong_sequence_rejected(self):self.run_driver('import sys,json\nfor l in sys.stdin: print(json.dumps({"seq":99,"status":"OK","result":{}}),flush=True)\n','SEQUENCE')
    def test_non_json_driver_rejected(self):self.run_driver('import sys\nfor l in sys.stdin: print("bogus",flush=True)\n','INVALID_JSON')
    def test_false_status_rejected(self):self.run_driver('import sys,json\nfor l in sys.stdin: print(json.dumps({"seq":json.loads(l)["seq"],"status":"PASS","result":{}}),flush=True)\n','INVALID_STATUS')
    def test_timeout_is_not_skip_or_pass(self):self.run_driver('import time\ntime.sleep(10)\n','TIMEOUT')
    def test_oversized_driver_line_rejected(self):self.run_driver('import sys\nfor l in sys.stdin: print("x"*1048580,flush=True)\n','LINE_LIMIT')
    def test_missing_implementation_blocks(self):
        class D:
            def call(self,*_):return {'status':'NOT_IMPLEMENTED'}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'BLOCKED')
    def test_unsafe_reset_cannot_run_actions(self):
        class D:
            def call(self,*_):return {'status':'OK','result':{'isolated_test_environment':False,'external_payments_enabled':True}}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'FAIL');self.assertEqual(r[0]['steps'],[])
    def test_expected_values_never_passed_to_driver(self):
        seen=[]
        class D:
            def call(self,action,params):
                seen.append((action,params));return {'status':'OK','result':{'isolated_test_environment':True,'external_payments_enabled':False}} if action=='reset' else {'status':'OK','result':{'status':401}}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'PASS');self.assertTrue(all('assertions' not in p and 'case_id' not in p for _,p in seen))

if __name__=='__main__':unittest.main()
