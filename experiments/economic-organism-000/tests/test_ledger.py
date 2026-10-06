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


class DurableWriteTests(unittest.TestCase):
    def test_short_writes_complete_and_failed_prefix_is_recovered(self):
        import os
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            ledger.initialize()
            original_write = os.write
            def short(fd, data):
                return original_write(fd, data[:7])
            with patch('economic_organism.ledger.os.write', side_effect=short):
                ledger.append('owner_seed_proposal', {'proposed_cents': 5000, 'received': False}, 'short')
            self.assertEqual(ledger.read()[-1]['event_id'], 'short')
            before = ledger.path.read_bytes()
            calls = 0
            def fail(fd, data):
                nonlocal calls
                calls += 1
                if calls == 1:
                    return original_write(fd, data[:7])
                raise OSError('simulated ENOSPC')
            with patch('economic_organism.ledger.os.write', side_effect=fail):
                with self.assertRaises(OSError):
                    ledger.append('owner_seed_proposal', {'proposed_cents': 5000, 'received': False}, 'failed')
            self.assertEqual(ledger.path.read_bytes(), before)
            self.assertEqual(ledger.read()[-1]['event_id'], 'short')

    def test_event_before_initialization_is_denied_then_init_is_recorded(self):
        with tempfile.TemporaryDirectory() as root:
            ledger = Ledger(root)
            with self.assertRaises(LedgerError):
                ledger.append('minutes', {'minutes': 1, 'category': 'setup'}, 'early')
            self.assertFalse(ledger.path.exists())
            ledger.initialize()
            self.assertEqual(ledger.read()[0]['kind'], 'initialized')
            self.assertEqual(ledger.project()['context']['resources']['subscription_baseline']['stated_cents_per_30d'], 38000)
