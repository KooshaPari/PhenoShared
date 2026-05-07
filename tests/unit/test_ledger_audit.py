"""Tests for venture.ledger.audit module.

ADR-003 Phase 4:
  - Nightly conservation invariant checker
  - Replay harness for ledger entry order
  - Cross-validation: CIV reserve changes vs Venture ledger entries
"""

import hashlib

from venture.ledger.events import (
    AccountingEntry,
    AuthorizationResult,
    EntryDirection,
    MoneyLedgerEntryV1,
)
from venture.ledger.audit import (
    ReplayHarness,
    cross_validate_civ_vs_venture,
    run_nightly_conservation_check,
)
from venture.ledger.service import LedgerService


def _compute_checksum(entry: MoneyLedgerEntryV1) -> str:
    """Compute BLAKE2s checksum over canonical entry JSON (mirrors LedgerService._compute_checksum)."""
    canonical = entry.model_dump_json(exclude={"checksum"})
    return hashlib.blake2s(canonical.encode(), digest_size=32).hexdigest()


def _sample_entry(with_checksum: bool = True) -> MoneyLedgerEntryV1:
    """Create a sample balanced ledger entry."""
    entry = MoneyLedgerEntryV1(
        ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
        trace_id="trace-001",
        accounting_entries=[
            AccountingEntry(
                account="agent/agent-1/spend-account",
                direction=EntryDirection.DEBIT,
                amount_joules=100,
            ),
            AccountingEntry(
                account="reserve/central",
                direction=EntryDirection.CREDIT,
                amount_joules=100,
            ),
        ],
        authorization_result=AuthorizationResult.APPROVED,
    )
    if with_checksum:
        checksum = _compute_checksum(entry)
        object.__setattr__(entry, "checksum", checksum)
    return entry


class TestReplayHarness:
    """Test suite for ReplayHarness."""

    def test_ingest_and_replay_order(self):
        """ReplayHarness stores entries in insertion order with sequence."""
        harness = ReplayHarness()
        first = harness.ingest(_sample_entry())
        second = harness.ingest(_sample_entry())

        assert first.sequence == 0
        assert second.sequence == 1
        assert list(h.sequence for h in harness.replay()) == [0, 1]

    def test_replay_with_validation_success(self):
        """Replay with validation marks entries as valid for a balanced run."""
        harness = ReplayHarness()
        harness.ingest(_sample_entry())
        harness.ingest(_sample_entry())

        results = list(
            harness.replay_with_validation(
                initial_reserve=1000,
                initial_agent_balances={"agent-1": 200},
            )
        )
        assert len(results) == 2
        assert all(valid for _, valid, _ in results)

    def test_replay_detects_conservation_violation_in_running_state(self):
        """Replay detects when running balance state violates conservation invariant."""
        harness = ReplayHarness()
        # DEBIT reserve (decreases reserve) + CREDIT agent (increases agent balance).
        # Starting state: reserve=1000, agents={"agent-1": 0}
        # After entry: reserve=0 (1000-1000), agents={"agent-1": 1000} -> violates: 0 < 1000
        entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC124",
            trace_id="trace-002",
            accounting_entries=[
                AccountingEntry(
                    account="reserve/central",
                    direction=EntryDirection.DEBIT,
                    amount_joules=1000,
                ),
                AccountingEntry(
                    account="agent/agent-1/spend-account",
                    direction=EntryDirection.CREDIT,
                    amount_joules=1000,
                ),
            ],
            authorization_result=AuthorizationResult.APPROVED,
        )
        object.__setattr__(entry, "checksum", _compute_checksum(entry))
        harness.ingest(entry)

        results = list(
            harness.replay_with_validation(
                initial_reserve=1000,
                initial_agent_balances={"agent-1": 0},
            )
        )
        assert len(results) == 1
        _, valid, message = results[0]
        assert valid is False
        assert "VIOLATED" in message


class TestNightlyCheck:
    """Test suite for nightly conservation checks."""

    def test_nightly_check_passes_for_balanced_entries(self):
        """run_nightly_conservation_check passes for healthy ledger history."""
        entries = [_sample_entry(), _sample_entry()]
        check = run_nightly_conservation_check(
            ledger_entries=entries,
            initial_reserve=1000,
            initial_agent_balances={"agent-1": 200},
            check_id="nightly-2026-05-05",
        )
        assert check.status == "PASS"
        assert check.conservation_valid is True
        assert check.checksum_chain_valid is True
        assert check.entries_checked == 2

    def test_nightly_check_report_failure(self):
        """run_nightly_conservation_check reports failure on conservation violations."""
        # Construct a violating entry: DEBIT reserve, CREDIT agent.
        violation_entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC125",
            trace_id="trace-003",
            accounting_entries=[
                AccountingEntry(
                    account="reserve/central",
                    direction=EntryDirection.DEBIT,
                    amount_joules=1000,
                ),
                AccountingEntry(
                    account="agent/agent-1/spend-account",
                    direction=EntryDirection.CREDIT,
                    amount_joules=1000,
                ),
            ],
            authorization_result=AuthorizationResult.APPROVED,
        )
        object.__setattr__(
            violation_entry, "checksum", _compute_checksum(violation_entry)
        )

        check = run_nightly_conservation_check(
            ledger_entries=[violation_entry],
            initial_reserve=50,
            initial_agent_balances={"agent-1": 200},
            check_id="nightly-fail",
        )
        assert check.status == "FAIL"
        assert check.conservation_valid is False
        assert check.violations


class TestCrossValidation:
    """Test suite for cross-validation CIV reserve changes vs Venture ledger entries."""

    def test_cross_validation_matches(self):
        """CIV and Venture values match in a healthy case."""
        civ_events = [
            {
                "from_account": "civ/production/ai-labor",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 1000,
            },
            {
                "from_account": "civ/other",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 500,
            },
        ]

        ledger = LedgerService(
            reserve_balance_joules=10000, agent_balances={"agent-1": 200}
        )
        # Create a debit from reserve entry manually by direct service transaction
        entry = ledger.create_double_entry_transaction(
            from_account="reserve/central",
            to_account="agent/agent-1/spend-account",
            amount_joules=1500,
            trace_id="trace-cross-1",
        )

        result = cross_validate_civ_vs_venture(civ_events, [entry])
        assert result.civ_total_transfer_joules == 1500
        assert result.venture_total_spend_joules == 1500
        assert result.discrepancy_joules == 0
        assert result.is_valid is True

    def test_cross_validation_detects_discrepancy(self):
        """Discrepancy is flagged when CIV and Venture totals disagree."""
        civ_events = [
            {
                "from_account": "civ/production/ai-labor",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 100,
            }
        ]
        ledger = LedgerService(
            reserve_balance_joules=10000, agent_balances={"agent-1": 200}
        )
        entry = ledger.create_double_entry_transaction(
            from_account="reserve/central",
            to_account="agent/agent-1/spend-account",
            amount_joules=200,
            trace_id="trace-cross-2",
        )

        result = cross_validate_civ_vs_venture(civ_events, [entry])
        assert result.discrepancy_joules == 100
        assert result.is_valid is False
        assert "DISCREPANCY" in result.message
