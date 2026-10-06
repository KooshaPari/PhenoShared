import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
ENV = {**os.environ, "PYTHONPATH": str(ROOT)}


class CliTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.data = Path(self.temp.name) / "state"

    def tearDown(self):
        self.temp.cleanup()

    def call_cli(self, *args, ok=True):
        result = subprocess.run([sys.executable, "-m", "economic_organism", "--data",
                                 str(self.data), *args], cwd=ROOT, env=ENV, text=True,
                                capture_output=True)
        self.assertEqual(result.returncode == 0, ok, result.stderr)
        return json.loads(result.stdout) if ok else result.stderr

    def test_initial_state_does_not_count_proposed_seed_or_subsidy_as_cash(self):
        state = self.call_cli("init")
        self.assertEqual(state["cash_cents"], 0)
        self.call_cli("owner-seed-proposal", "--id", "proposal")
        self.call_cli("resource", "--id", "ai", "--name", "AI subscriptions",
                      "--stated-cents", "38000")
        state = self.call_cli("status")
        self.assertEqual(state["cash_cents"], 0)
        self.assertEqual(state["received_owner_capital_cents"], 0)
        self.assertEqual(state["verified_external_revenue_cents"], 0)

    def test_dedupe_and_hash_chain_detect_mutation(self):
        self.call_cli("init")
        first = self.call_cli("owner-seed-proposal", "--id", "same")
        again = self.call_cli("owner-seed-proposal", "--id", "same")
        self.assertEqual(first["hash"], again["hash"])
        with (self.data / "ledger.jsonl").open("ab") as stream:
            stream.write(b" ")
        self.call_cli("verify", ok=False)

    def test_revenue_requires_independent_evidence_and_preserves_zero_claims(self):
        self.call_cli("init")
        self.call_cli("evidence", "--id", "e1", "--source", "provider receipt",
                      "--sha256", "a" * 64, "--class", "internal", "--description", "test")
        self.call_cli("revenue", "--id", "r1", "--cents", "5000", "--evidence", "e1", ok=False)
        self.call_cli("evidence", "--id", "e2", "--source", "provider receipt ref",
                      "--sha256", "b" * 64, "--class", "independent_external", "--description", "receipt")
        self.call_cli("revenue", "--id", "r2", "--cents", "5000", "--evidence", "e2", ok=False)
        self.call_cli("revenue", "--id", "r3", "--cents", "5000", "--evidence", "e2", ok=False)
        state = self.call_cli("verify")["state"]
        self.assertEqual(state["verified_external_revenue_cents"], 0)
        self.assertEqual(state["received_owner_capital_cents"], 0)
        rows = [json.loads(line) for line in (self.data / "ledger.jsonl").read_text().splitlines()]
        observation = next(row for row in rows if row["event_id"] == "e2")
        self.assertEqual(observation["data"]["class"], "unverified")

    def test_funding_expense_attribution_and_freeze(self):
        self.call_cli("init")
        self.call_cli("evidence", "--id", "e", "--source", "independent source",
                      "--sha256", "c" * 64, "--class", "independent_external", "--description", "observed")
        self.call_cli("hypothesis", "--id", "h", "--text", "bounded offer", "--downside", "none",
                      "--owner-minutes", "10")
        self.call_cli("decision", "--id", "d", "--choice", "fund", "--hypothesis", "h",
                      "--evidence", "e", "--reason", "validated resource")
        error = self.call_cli("expense", "--id", "x", "--cents", "1",
                              "--allocation", "missing", "--decision", "d", ok=False)
        self.assertIn("funded allocation", error)
        self.call_cli("freeze", "--id", "f", "--reason", "owner freeze")
        error = self.call_cli("expense", "--id", "x2", "--cents", "1",
                              "--allocation", "missing", "--decision", "d", ok=False)
        self.assertIn("freeze blocks", error)
        self.assertTrue(self.call_cli("public-read")["frozen"])

    def test_owner_minutes_and_restart_projection_are_durable(self):
        self.call_cli("init")
        self.call_cli("minutes", "--id", "m", "--minutes", "23", "--category", "setup")
        state = self.call_cli("status")
        saved = json.loads((self.data / "restart.json").read_text())
        self.assertEqual(state, saved)
        self.assertEqual(state["owner_minutes"], 23)




import tempfile
import unittest

from economic_organism.ledger import Ledger, LedgerError


class ObservationSchemaTests(unittest.TestCase):
    def test_public_adapter_shape_is_accepted_but_fixture_is_denied(self):
        observation = {
            'source': 'https://example.com', 'final_url': 'https://example.com',
            'http_status': 404, 'observed_at': '2026-10-05T00:00:00+00:00',
            'sha256': 'a' * 64, 'bytes_observed': 1, 'truncated': False,
            'partial_error': None, 'hash_scope': 'observed_bytes',
            'class': 'unverified', 'test_only': False, 'wall_time_ms': 1,
        }
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            ledger.append('public_observation', observation, 'observation')
            self.assertEqual(ledger.project()['verified_external_revenue_cents'], 0)
            before = ledger.path.read_bytes()
            with self.assertRaises(LedgerError):
                ledger.append('public_observation', {**observation, 'test_only': True}, 'fixture')
            with self.assertRaises(LedgerError):
                ledger.append('public_observation', {**observation, 'partial_error': 1}, 'bad-error')
            self.assertEqual(ledger.path.read_bytes(), before)




class CliRegressionTests(unittest.TestCase):
    def test_intervention_records_category_cost_and_subsidy_without_cash(self):
        from economic_organism.cli import parser, run
        with tempfile.TemporaryDirectory() as root:
            def invoke(*args):
                return run(parser().parse_args(['--data', root, *args]))
            invoke('init')
            invoke('intervention', '--id', 'kyc', '--minutes', '15', '--category', 'KYC',
                   '--hourly-rate-cents', '6000')
            state = invoke('status')
            resources = state['context']['resources']
            self.assertEqual(resources['owner_minutes_by_category']['KYC'], 15)
            self.assertEqual(resources['estimated_owner_cost_cents'], 1500)
            self.assertEqual(resources['subscription_baseline']['stated_cents_per_30d'], 38000)
            self.assertEqual(state['cash_cents'], 0)

    def test_valid_expense_uses_decision_id_and_rejects_hypothesis_id(self):
        from economic_organism.cli import parser, run
        from unittest.mock import patch
        original = Ledger.project
        def synthetic(ledger, rows=None):
            state = original(ledger, rows)
            state['cash_cents'] += 100
            state['available_cents'] += 100
            return state
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            ledger.append('hypothesis', {'text': 'synthetic fixture', 'downside': 'none',
                                        'owner_minutes': 0}, 'h')
            ledger.append('decision', {'choice': 'fund', 'hypothesis': 'h',
                                      'evidence': 'unit-only', 'reason': 'synthetic'}, 'd')
            with patch.object(Ledger, 'project', synthetic):
                ledger.append('allocation_funded', {'cents': 50, 'hypothesis': 'h',
                              'decision': 'd', 'evidence': 'unit-only'}, 'a')
                def spend(identifier, decision):
                    return run(parser().parse_args(['--data', root, 'expense', '--id', identifier,
                               '--cents', '10', '--allocation', 'a', '--decision', decision]))
                with self.assertRaisesRegex(LedgerError, 'latest funding decision id'):
                    spend('bad', 'h')
                result = spend('good', 'd')
                self.assertEqual(result['data']['decision'], 'd')
                self.assertEqual(ledger.project()['cash_cents'], 90)
                self.assertEqual(ledger.project()['verified_external_revenue_cents'], 0)

    def test_observation_retry_recovers_companion_without_refetch(self):
        from economic_organism.cli import parser, run
        from unittest.mock import patch
        observation = {'source': 'https://example.com', 'final_url': 'https://example.com',
                       'http_status': 200, 'observed_at': '2026-10-05T00:00:00Z',
                       'sha256': 'a'*64, 'bytes_observed': 1, 'truncated': False,
                       'partial_error': None, 'hash_scope': 'observed_bytes',
                       'class': 'unverified', 'test_only': False, 'wall_time_ms': 9}
        original = Ledger.append
        def failing_resource(ledger, kind, data, identifier):
            if kind == 'resource':
                raise OSError('simulated companion failure')
            return original(ledger, kind, data, identifier)
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            args = parser().parse_args(['--data', root, 'observe-public',
                                       'https://example.com', '--id', 'o'])
            with patch('economic_organism.adapters.observe', return_value=observation) as fetch:
                with patch.object(Ledger, 'append', failing_resource):
                    with self.assertRaisesRegex(OSError, 'companion failure'):
                        run(args)
                run(args)
                run(args)
                self.assertEqual(fetch.call_count, 1)
            resources = [r for r in ledger.read() if r['kind'] == 'resource']
            self.assertEqual(len(resources), 1)
            self.assertEqual(resources[0]['data']['units'], 9)
            self.assertEqual(resources[0]['event_id'], 'o-resource')


if __name__ == '__main__':
    unittest.main()
