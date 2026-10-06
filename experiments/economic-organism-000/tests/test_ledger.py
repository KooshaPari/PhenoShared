import tempfile
import unittest

from economic_organism.ledger import Ledger, LedgerError


class LedgerRegressionTests(unittest.TestCase):
    def test_concurrent_reservations_cannot_overspend_synthetic_unit_budget(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from unittest.mock import patch

        original = Ledger.project

        def synthetic_projection(ledger, rows=None):
            state = original(ledger, rows)
            state['cash_cents'] += 1000
            state['available_cents'] += 1000
            return state

        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            ledger.append('hypothesis', {'text': 'unit fixture', 'downside': 'none',
                                        'owner_minutes': 0}, 'h')
            ledger.append('decision', {'choice': 'fund', 'hypothesis': 'h',
                                      'evidence': 'synthetic-test-only', 'reason': 'unit fixture'}, 'd')
            barrier = Barrier(2)

            def reserve(identifier):
                barrier.wait(timeout=5)
                try:
                    Ledger(root).append('allocation_funded', {
                        'cents': 700, 'hypothesis': 'h', 'decision': 'd',
                        'evidence': 'synthetic-test-only'}, identifier)
                    return True
                except LedgerError:
                    return False

            with patch.object(Ledger, 'project', synthetic_projection):
                with ThreadPoolExecutor(max_workers=2) as workers:
                    outcomes = list(workers.map(reserve, ('a', 'b')))
                self.assertEqual(sum(outcomes), 1)
                self.assertEqual(ledger.project()['reserved_cents'], 700)
                self.assertEqual(ledger.project()['available_cents'], 300)
            self.assertEqual(ledger.project()['verified_external_revenue_cents'], 0)
            self.assertFalse(any(row['kind'] == 'cash_received' for row in ledger.read()))

    def test_malformed_event_does_not_poison_append_only_state(self):
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            before = ledger.path.read_bytes()
            malformed = [
                ('resource', {'status': 'unverified'}),
                ('decision', {'choice': 'fund'}),
                ('minutes', {'minutes': '5', 'category': 'setup'}),
                ('expense', {'cents': True, 'allocation': 'missing'}),
            ]
            for index, (kind, data) in enumerate(malformed):
                with self.subTest(kind=kind), self.assertRaises(LedgerError):
                    ledger.append(kind, data, f'bad-{index}')
                self.assertEqual(ledger.path.read_bytes(), before)
            ledger.append('minutes', {'minutes': 3, 'category': 'setup'}, 'good')
            self.assertEqual(ledger.project()['owner_minutes'], 3)

    def test_freeze_thaw_and_unverified_settlement_are_denied(self):
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            ledger.append('freeze', {'frozen': True, 'reason': 'owner stop'}, 'freeze')
            before = ledger.path.read_bytes()
            denied = [
                ('freeze', {'frozen': False, 'reason': 'agent resume'}),
                ('expense', {'cents': 1, 'allocation': 'absent'}),
                ('allocation_funded', {'cents': 1, 'hypothesis': 'h',
                                       'decision': 'd', 'evidence': 'e'}),
                ('liability_settled', {'cents': 1}),
                ('cash_received', {'cents': 1, 'source': 'customer',
                                   'evidence_class': 'independent_external'}),
            ]
            for index, (kind, data) in enumerate(denied):
                with self.subTest(kind=kind), self.assertRaises(LedgerError):
                    ledger.append(kind, data, f'deny-{index}')
                self.assertEqual(ledger.path.read_bytes(), before)
            self.assertTrue(ledger.project()['frozen'])
            self.assertEqual(ledger.project()['cash_cents'], 0)
