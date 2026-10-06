import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


class ProjectionTests(unittest.TestCase):
    def test_fresh_process_recovers_unfavorable_evidence_and_zero_cash_context(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary) / 'state'

            def invoke(*args):
                result = subprocess.run(
                    [sys.executable, '-m', 'economic_organism', '--data', str(data), *args],
                    cwd=ROOT, env={**os.environ, 'PYTHONPATH': str(ROOT)},
                    capture_output=True, text=True, timeout=10,
                )
                self.assertEqual(result.returncode, 0, result.stderr)
                return json.loads(result.stdout)

            invoke('init')
            invoke('hypothesis', '--id', 'h', '--text', 'bounded candidate',
                   '--downside', 'no paid demand', '--owner-minutes', '5')
            invoke('evidence', '--id', 'negative', '--source', 'local:test-fixture',
                   '--sha256', 'a' * 64, '--class', 'internal',
                   '--description', 'unfavorable observation: no responses; synthetic fixture')
            invoke('decision', '--id', 'reject', '--choice', 'reject', '--hypothesis', 'h',
                   '--evidence', 'negative', '--reason', 'stop this bounded candidate')
            invoke('minutes', '--id', 'kyc', '--minutes', '5', '--category', 'KYC')
            invoke('liability', '--id', 'duty', '--cents', '100')
            invoke('freeze', '--id', 'stop', '--reason', 'preserve unresolved duty')
            before = invoke('status')
            recovered = invoke('status')
            self.assertEqual(recovered, before)
            self.assertEqual(json.loads((data / 'restart.json').read_text()), recovered)
            self.assertEqual(recovered['cash_cents'], 0)
            self.assertEqual(recovered['verified_external_revenue_cents'], 0)
            self.assertEqual(recovered['liabilities_cents'], 100)
            self.assertTrue(recovered['frozen'])
            context = recovered['context']
            self.assertFalse(context['seed_received'])
            self.assertEqual(context['proposed_seed_cents'], 5000)
            self.assertEqual(context['latest_decisions']['h']['event_id'], 'reject')
            self.assertEqual(context['failures'][0]['event_id'], 'reject')
            self.assertIn('unfavorable', context['evidence'][0]['data']['description'])
            resources = context['resources']
            self.assertEqual(resources['subscription_baseline']['stated_cents_per_30d'], 38000)
            self.assertEqual(resources['subscription_baseline']['cash_effect_cents'], 0)
            self.assertIsNone(resources['subscription_baseline']['verified_paid_bills_cents'])
            self.assertEqual(resources['owner_minutes_by_category']['KYC'], 5)
            self.assertEqual(context['external_grants'], [])
