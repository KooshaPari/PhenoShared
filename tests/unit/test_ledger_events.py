"""Tests for venture.ledger.events module.

ADR-003 Phase 1: schema alignment.
"""

import pytest

from venture.ledger.events import (
    AccountingEntry,
    AuthorizationResult,
    EconomyTransferV1,
    EntryDirection,
    LedgerEntryCategory,
    MoneyLedgerEntryCreatedV1,
    MoneyLedgerEntryV1,
    PolicyEvaluationResult,
)


class TestAccountingEntry:
    """Test suite for AccountingEntry Pydantic model."""

    def test_debit_leg_amount_signed_negative(self):
        """DEBIT leg amount_signed() returns negative value."""
        leg = AccountingEntry(
            account="agent/test/spend-account",
            direction=EntryDirection.DEBIT,
            amount_joules=100,
        )
        assert leg.amount_signed() == -100

    def test_credit_leg_amount_signed_positive(self):
        """CREDIT leg amount_signed() returns positive value."""
        leg = AccountingEntry(
            account="reserve/central",
            direction=EntryDirection.CREDIT,
            amount_joules=100,
        )
        assert leg.amount_signed() == 100

    def test_leg_with_category(self):
        """Leg supports optional spend category."""
        leg = AccountingEntry(
            account="agent/test/spend-account",
            direction=EntryDirection.DEBIT,
            amount_joules=50,
            category=LedgerEntryCategory.API_CALLS,
        )
        assert leg.category == LedgerEntryCategory.API_CALLS


class TestMoneyLedgerEntryV1:
    """Test suite for MoneyLedgerEntryV1 double-entry model."""

    def test_balanced_entry_passes_validation(self):
        """A balanced double-entry with equal debit/credit passes."""
        entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
            trace_id="trace-XYZ789",
            workflow_id="workflow-ABC123",
            accounting_entries=[
                AccountingEntry(
                    account="agent/agent-1/spend-account",
                    direction=EntryDirection.DEBIT,
                    amount_joules=50,
                    category=LedgerEntryCategory.API_CALLS,
                ),
                AccountingEntry(
                    account="reserve/central",
                    direction=EntryDirection.CREDIT,
                    amount_joules=50,
                    category=LedgerEntryCategory.API_CALLS,
                ),
            ],
            authorization_result=AuthorizationResult.APPROVED,
            comment="10 API calls",
        )
        assert entry.ledger_entry_id == "ledger-2026-02-21T10:30:00Z-ABC123"
        assert entry.authorization_result == AuthorizationResult.APPROVED
        assert entry.total_joules() == 50

    def test_unbalanced_entry_raises(self):
        """An unbalanced entry (debit != credit) raises ValidationError."""
        with pytest.raises(ValueError, match="Conservation invariant violation"):
            MoneyLedgerEntryV1(
                ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
                trace_id="trace-XYZ789",
                accounting_entries=[
                    AccountingEntry(
                        account="agent/agent-1/spend-account",
                        direction=EntryDirection.DEBIT,
                        amount_joules=50,
                    ),
                    AccountingEntry(
                        account="reserve/central",
                        direction=EntryDirection.CREDIT,
                        amount_joules=100,  # Not equal!
                    ),
                ],
                authorization_result=AuthorizationResult.APPROVED,
            )

    def test_missing_debit_raises(self):
        """Entry with no DEBIT leg raises ValidationError.

        Pydantic model validators run in definition order. The conservation
        invariant check fires first; if that passes, the debit/credit check runs.
        Both checks produce ValueError.
        """
        with pytest.raises(
            ValueError, match="Conservation invariant|requires at least one DEBIT"
        ):
            MoneyLedgerEntryV1(
                ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
                trace_id="trace-XYZ789",
                accounting_entries=[
                    AccountingEntry(
                        account="reserve/central",
                        direction=EntryDirection.CREDIT,
                        amount_joules=50,
                    ),
                    AccountingEntry(
                        account="reserve/central",
                        direction=EntryDirection.CREDIT,
                        amount_joules=50,
                    ),
                ],
                authorization_result=AuthorizationResult.APPROVED,
            )

    def test_missing_credit_raises(self):
        """Entry with no CREDIT leg raises ValidationError."""
        with pytest.raises(
            ValueError, match="Conservation invariant|requires at least one CREDIT"
        ):
            MoneyLedgerEntryV1(
                ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
                trace_id="trace-XYZ789",
                accounting_entries=[
                    AccountingEntry(
                        account="reserve/central",
                        direction=EntryDirection.DEBIT,
                        amount_joules=50,
                    ),
                    AccountingEntry(
                        account="reserve/central",
                        direction=EntryDirection.DEBIT,
                        amount_joules=50,
                    ),
                ],
                authorization_result=AuthorizationResult.APPROVED,
            )

    def test_debit_leg_retrieval(self):
        """debit_leg() returns the DEBIT leg."""
        entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
            trace_id="trace-XYZ789",
            accounting_entries=[
                AccountingEntry(
                    account="agent/test",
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
        debit = entry.debit_leg()
        assert debit.direction == EntryDirection.DEBIT
        assert debit.account == "agent/test"

    def test_credit_leg_retrieval(self):
        """credit_leg() returns the CREDIT leg."""
        entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
            trace_id="trace-XYZ789",
            accounting_entries=[
                AccountingEntry(
                    account="agent/test",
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
        credit = entry.credit_leg()
        assert credit.direction == EntryDirection.CREDIT
        assert credit.account == "reserve/central"


class TestEconomyTransferV1:
    """Test suite for CIV-0100 inbound bridge event."""

    def test_civ_transfer_event(self):
        """CIV transfer event deserializes correctly."""
        evt = EconomyTransferV1(
            event_id="civ-evt-001",
            trace_id="trace-civ-001",
            from_account="civ/production/ai-labor",
            to_account="civ/reserve/treasury",
            amount_joules=1000,
            transfer_reason="AI labor production",
        )
        assert evt.event_type == "economy.transfer.v1"
        assert evt.amount_joules == 1000


class TestMoneyLedgerEntryCreatedV1:
    """Test suite for outbound Venture bridge event."""

    def test_outbound_event(self):
        """Outbound event contains required fields."""
        outbound = MoneyLedgerEntryCreatedV1(
            trace_id="trace-001",
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
            checksum="blake3:abc123",
            authorization_result=AuthorizationResult.APPROVED,
            total_joules=50,
        )
        assert outbound.event_type == "money.ledger_entry.created.v1"
        assert outbound.ledger_entry_id == "ledger-2026-02-21T10:30:00Z-ABC123"
        assert outbound.total_joules == 50


class TestPolicyEvaluationResult:
    """Test suite for policy evaluation result model."""

    def test_policy_result_fields(self):
        """Policy result contains all required fields."""
        result = PolicyEvaluationResult(
            decision=AuthorizationResult.APPROVED,
            reason_code="within_budget",
            max_allowed_joules=1000,
            requested_joules=500,
            approved_joules=500,
            reserve_joules_remaining=5000,
            policy_bundle_id="policy-v1.0.0",
        )
        assert result.decision == AuthorizationResult.APPROVED
        assert result.approved_joules == 500
        assert result.reserve_joules_remaining == 5000
