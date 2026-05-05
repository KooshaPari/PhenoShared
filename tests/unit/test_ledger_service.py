"""Tests for venture.ledger.service module.

ADR-003 Phase 2:
  - Conservation invariant check: sum(agent budgets) <= reserve
  - Double-entry transaction creation
  - Policy evaluation (market clearing logic)
  - Immutable audit log with checksums
"""

import pytest

from venture.ledger.events import AuthorizationResult, EntryDirection
from venture.ledger.service import (
    Account,
    AuditRecord,
    ConservationInvariantError,
    ConservationInvariantResult,
    LedgerService,
)


class TestLedgerServiceInitialization:
    """Test suite for LedgerService initialization."""

    def test_initial_reserve_set(self):
        """Reserve balance is initialized correctly."""
        service = LedgerService(reserve_balance_joules=10000)
        assert service.get_reserve_balance() == 10000

    def test_initial_agent_balances(self):
        """Agent balances are initialized correctly."""
        service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000, "agent-2": 500},
        )
        assert service.get_agent_balance("agent-1") == 1000
        assert service.get_agent_balance("agent-2") == 500

    def test_missing_agent_returns_zero(self):
        """Unknown agent returns 0 balance."""
        service = LedgerService(reserve_balance_joules=10000)
        assert service.get_agent_balance("unknown") == 0


class TestConservationInvariant:
    """Test suite for conservation invariant checks."""

    def test_invariant_valid_when_agents_within_reserve(self):
        """Invariant holds when sum(agent balances) <= reserve."""
        service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 5000, "agent-2": 3000},
        )
        result = service.check_conservation_invariant()
        assert result.is_valid is True
        assert result.reserve_balance_joules == 10000
        assert result.sum_agent_balances_joules == 8000
        assert result.shortfall_joules == 0

    def test_invariant_violated_when_agents_exceed_reserve(self):
        """Invariant violated when sum(agent balances) > reserve."""
        service = LedgerService(
            reserve_balance_joules=5000,
            agent_balances={"agent-1": 3000, "agent-2": 3000},  # 6000 > 5000
        )
        result = service.check_conservation_invariant()
        assert result.is_valid is False
        assert result.shortfall_joules == 1000
        assert "INVARIANT VIOLATED" in result.message

    def test_require_conservation_invariant_passes(self):
        """require_conservation_invariant() succeeds when valid."""
        service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 5000},
        )
        # Should not raise
        service.require_conservation_invariant()

    def test_require_conservation_invariant_raises(self):
        """require_conservation_invariant() raises when violated."""
        service = LedgerService(
            reserve_balance_joules=3000,
            agent_balances={"agent-1": 5000},
        )
        with pytest.raises(ConservationInvariantError):
            service.require_conservation_invariant()


class TestReserveAndAllocation:
    """Test suite for reserve top-up and agent allocation."""

    def test_top_up_reserve(self):
        """top_up_reserve() increases reserve balance."""
        service = LedgerService(reserve_balance_joules=1000)
        service.top_up_reserve(500)
        assert service.get_reserve_balance() == 1500

    def test_top_up_reserve_rejects_zero_or_negative(self):
        """top_up_reserve() rejects non-positive amounts."""
        service = LedgerService(reserve_balance_joules=1000)
        with pytest.raises(ValueError):
            service.top_up_reserve(0)
        with pytest.raises(ValueError):
            service.top_up_reserve(-100)

    def test_allocate_to_agent(self):
        """allocate_to_agent() transfers from reserve to agent."""
        service = LedgerService(
            reserve_balance_joules=1000,
            agent_balances={"agent-1": 0},
        )
        service.allocate_to_agent("agent-1", 300)
        assert service.get_reserve_balance() == 700
        assert service.get_agent_balance("agent-1") == 300

    def test_allocate_insufficient_reserve_raises(self):
        """allocate_to_agent() raises when reserve is insufficient."""
        service = LedgerService(
            reserve_balance_joules=100,
            agent_balances={"agent-1": 0},
        )
        with pytest.raises(ValueError, match="Reserve insufficient"):
            service.allocate_to_agent("agent-1", 500)


class TestPolicyEvaluation:
    """Test suite for spend policy evaluation (market clearing logic)."""

    def setup_method(self) -> None:
        self.service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000},
        )

    def test_approve_within_budget(self):
        """Spend within agent budget is approved."""
        result = self.service.evaluate_spend_request("agent-1", 500)
        assert result.decision == AuthorizationResult.APPROVED
        assert result.approved_joules == 500
        assert result.reason_code == "within_budget"

    def test_deny_zero_amount(self):
        """Zero or negative spend is denied."""
        result = self.service.evaluate_spend_request("agent-1", 0)
        assert result.decision == AuthorizationResult.DENIED
        assert result.reason_code == "invalid_amount"

    def test_insufficient_budget_returns_partial(self):
        """Spend exceeding agent's own budget returns PARTIAL (agent budget approved, shortfall from reserve).

        The policy approves up to the agent's available balance; any shortfall is drawn from reserve
        if the conservation invariant holds. PARTIAL is returned when the full requested amount
        cannot be covered, but a portion can.
        """
        result = self.service.evaluate_spend_request("agent-1", 2000)
        assert result.decision == AuthorizationResult.PARTIAL
        assert result.approved_joules == 1000  # Agent's full balance approved
        assert result.reason_code == "partial_approval"

    def test_deny_conservation_violation(self):
        """Spend that would violate conservation invariant is denied."""
        # agent-1 has 1000 J; another agent also has a large balance
        # that would exceed reserve after this spend
        service = LedgerService(
            reserve_balance_joules=1000,
            agent_balances={"agent-1": 500, "agent-2": 600},
        )
        result = service.evaluate_spend_request("agent-1", 600)
        # agent-1 has 500, needs 600, so 100 from reserve
        # after: reserve=900, agents=500+600=1100 -> 900 < 1100 -> DENIED
        assert result.decision == AuthorizationResult.DENIED
        assert result.reason_code == "conservation_violation"


class TestDoubleEntryTransaction:
    """Test suite for double-entry transaction creation."""

    def setup_method(self) -> None:
        self.service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000},
        )

    def test_create_transaction_balances(self):
        """Transaction creates a balanced double-entry ledger entry."""
        entry = self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            workflow_id="workflow-001",
            trace_id="trace-001",
        )
        assert entry.total_joules() == 500
        debit = entry.debit_leg()
        credit = entry.credit_leg()
        assert debit.direction == EntryDirection.DEBIT
        assert credit.direction == EntryDirection.CREDIT
        assert debit.amount_joules == credit.amount_joules == 500

    def test_transaction_updates_balances(self):
        """Transaction updates internal account balances."""
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            trace_id="trace-001",
        )
        assert self.service.get_agent_balance("agent-1") == 500
        assert self.service.get_reserve_balance() == 10500

    def test_transaction_adds_checksum(self):
        """Transaction entry has a BLAKE3 checksum."""
        entry = self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            trace_id="trace-001",
        )
        assert entry.checksum is not None
        assert entry.checksum.startswith("blake3:")

    def test_transaction_rejects_zero_amount(self):
        """Transaction rejects zero or negative amounts."""
        with pytest.raises(ValueError):
            self.service.create_double_entry_transaction(
                from_account="agent/agent-1",
                to_account="reserve/central",
                amount_joules=0,
                trace_id="trace-001",
            )

    def test_multiple_transactions_respect_conservation(self):
        """Multiple transactions maintain conservation invariant."""
        # Create two transactions
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=300,
            trace_id="trace-001",
        )
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=200,
            trace_id="trace-002",
        )
        # Verify invariant
        result = self.service.check_conservation_invariant()
        assert result.is_valid is True


class TestAuditLog:
    """Test suite for immutable audit log."""

    def setup_method(self) -> None:
        self.service = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000},
        )

    def test_audit_log_records_transactions(self):
        """Audit log records every ledger transaction."""
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            trace_id="trace-001",
        )
        log = self.service.get_audit_log()
        assert len(log) == 1
        assert log[0].event_type == "money.ledger_entry.created.v1"

    def test_audit_chain_verifies_intact(self):
        """verify_audit_chain() confirms the hash chain is intact."""
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            trace_id="trace-001",
        )
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=200,
            trace_id="trace-002",
        )
        is_valid, message = self.service.verify_audit_chain()
        assert is_valid is True
        assert message == "Audit chain intact"

    def test_audit_chain_records_prev_checksum(self):
        """Each audit record chains to the previous checksum."""
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=500,
            trace_id="trace-001",
        )
        self.service.create_double_entry_transaction(
            from_account="agent/agent-1/spend-account",
            to_account="reserve/central",
            amount_joules=200,
            trace_id="trace-002",
        )
        log = self.service.get_audit_log()
        # Second record's prev_checksum should be first record's checksum
        assert log[1].prev_checksum == log[0].checksum
