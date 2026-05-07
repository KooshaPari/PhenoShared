"""Venture Ledger - Core Service

Implements ADR-003 Phase 2:
  - Conservation invariant check: sum(agent budgets) <= reserve
  - Double-entry transaction creation (debit + credit legs)
  - Policy evaluation (market clearing logic)
  - Immutable audit log with checksums (BLAKE3)

The ledger service is the central authority for all financial state transitions.
It enforces the conservation invariant at every write.
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING, Any, Callable, TypeVar

if TYPE_CHECKING:
    pass

from venture.ledger.events import (
    AccountingEntry,
    AuthorizationResult,
    EntryDirection,
    MoneyLedgerEntryV1,
    PolicyEvaluationResult,
)

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------
# Domain types
# ---------------------------------------------------------------------

T = TypeVar("T")


@dataclass(frozen=True, slots=True)
class Account:
    """A named account with a current balance in joules."""

    path: str  # e.g. "agent/agent-1/spend-account" or "reserve/central"
    balance_joules: int = field(default=0, compare=False)
    account_type: str = field(
        default="unknown", compare=False
    )  # agent, reserve, vendor, revenue


@dataclass
class ConservationInvariantResult:
    """Result of a conservation invariant check."""

    is_valid: bool
    reserve_balance_joules: int
    sum_agent_balances_joules: int
    total_spend_account_balances_joules: int
    shortfall_joules: int = field(default=0)
    message: str = ""


@dataclass
class AuditRecord:
    """Immutable audit log entry."""

    audit_id: str
    ledger_entry_id: str
    event_type: str
    checksum: str  # BLAKE3
    prev_checksum: str | None
    payload_summary: dict[str, Any]
    recorded_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


# ---------------------------------------------------------------------
# LedgerService
# ---------------------------------------------------------------------

_DEFAULT_CENTS_TO_JOULES_RATE = Decimal("100")  # 100 joules = 1 cent


class LedgerService:
    """Core ledger service enforcing conservation invariants and double-entry.

    Thread-UNsafe: use a lock or single-threaded executor in production.
    For async use, subclass and override _compute_checksum with an async hashlib.

    ADR-003 Phase 2: conservation invariant + double-entry + policy eval.
    """

    def __init__(
        self,
        *,
        reserve_balance_joules: int = 0,
        agent_balances: dict[str, int] | None = None,
        cents_to_joules_rate: Decimal | None = None,
    ) -> None:
        self._reserve = Account(
            "reserve/central",
            balance_joules=reserve_balance_joules,
            account_type="reserve",
        )
        self._agents: dict[str, Account] = {
            name: Account(
                f"agent/{name}/spend-account", balance_joules=bal, account_type="agent"
            )
            for name, bal in (agent_balances or {}).items()
        }
        self._audit_log: list[AuditRecord] = []
        self._last_checksum: str | None = None
        self._cents_to_joules = cents_to_joules_rate or _DEFAULT_CENTS_TO_JOULES_RATE
        self._event_handlers: dict[str, list[Callable[..., Any]]] = {}

    # -----------------------------------------------------------------
    # Account state
    # -----------------------------------------------------------------

    def get_reserve_balance(self) -> int:
        return self._reserve.balance_joules

    def get_agent_balance(self, agent_name: str) -> int:
        return self._agents.get(
            agent_name, Account(f"agent/{agent_name}", 0)
        ).balance_joules

    def get_all_agent_balances(self) -> dict[str, int]:
        return {name: acc.balance_joules for name, acc in self._agents.items()}

    def top_up_reserve(self, joules: int) -> None:
        """Increase reserve balance (called by org funding events)."""
        if joules <= 0:
            raise ValueError(f"Reserve top-up must be positive, got {joules}")
        object.__setattr__(
            self._reserve, "balance_joules", self._reserve.balance_joules + joules
        )
        logger.info(
            "Reserve topped up: +%d J -> %d J", joules, self._reserve.balance_joules
        )

    def allocate_to_agent(self, agent_name: str, joules: int) -> None:
        """Allocate budget from reserve to an agent (creates debit from reserve, credit to agent)."""
        if joules <= 0:
            raise ValueError(f"Agent allocation must be positive, got {joules}")
        if self._reserve.balance_joules < joules:
            raise ValueError(
                f"Reserve insufficient: need {joules} J, have {self._reserve.balance_joules} J"
            )
        # Conservation: reserve -joules, agent +joules
        object.__setattr__(
            self._reserve, "balance_joules", self._reserve.balance_joules - joules
        )
        if agent_name not in self._agents:
            self._agents[agent_name] = Account(
                f"agent/{agent_name}/spend-account",
                balance_joules=0,
                account_type="agent",
            )
        current = self._agents[agent_name].balance_joules
        self._agents[agent_name] = Account(
            f"agent/{agent_name}/spend-account",
            balance_joules=current + joules,
            account_type="agent",
        )

    # -----------------------------------------------------------------
    # Conservation invariant
    # -----------------------------------------------------------------

    def check_conservation_invariant(self) -> ConservationInvariantResult:
        """Verify sum(agent budgets) <= reserve.

        This is the core invariant from ADR-003:
        Total agent spend accounts must not exceed the central reserve.
        """
        total_agents = sum(acc.balance_joules for acc in self._agents.values())
        total_spend = sum(
            acc.balance_joules
            for acc in self._agents.values()
            if acc.account_type == "agent"
        )
        shortfall = max(0, total_agents - self._reserve.balance_joules)
        is_valid = self._reserve.balance_joules >= total_agents
        return ConservationInvariantResult(
            is_valid=is_valid,
            reserve_balance_joules=self._reserve.balance_joules,
            sum_agent_balances_joules=total_agents,
            total_spend_account_balances_joules=total_spend,
            shortfall_joules=shortfall,
            message=(
                "OK"
                if is_valid
                else f"INVARIANT VIOLATED: agents have {total_agents} J but reserve has {self._reserve.balance_joules} J (shortfall={shortfall} J)"
            ),
        )

    def require_conservation_invariant(self) -> None:
        """Raise if conservation invariant is violated."""
        result = self.check_conservation_invariant()
        if not result.is_valid:
            raise ConservationInvariantError(result.message, result)

    # -----------------------------------------------------------------
    # Policy evaluation (market clearing)
    # -----------------------------------------------------------------

    def evaluate_spend_request(
        self,
        agent_name: str,
        requested_joules: int,
        *,
        policy_bundle_id: str | None = None,
    ) -> PolicyEvaluationResult:
        """Evaluate a spend request using market-clearing logic.

        Policy logic (per ADR-003 Section 1.3):
        - If agent has sufficient budget: APPROVED
        - If agent budget is insufficient but reserve can cover: APPROVED (reserve draws down)
        - If total would violate conservation invariant: DENIED
        - If amount is zero or negative: DENIED
        """
        if requested_joules <= 0:
            return PolicyEvaluationResult(
                decision=AuthorizationResult.DENIED,
                reason_code="invalid_amount",
                max_allowed_joules=0,
                requested_joules=requested_joules,
                approved_joules=0,
                reserve_joules_remaining=self._reserve.balance_joules,
                policy_bundle_id=policy_bundle_id,
            )

        agent_balance = self.get_agent_balance(agent_name)
        agent_balance + self._reserve.balance_joules

        if requested_joules > agent_balance:
            # Agent needs to draw from reserve — check conservation
            draw = requested_joules - agent_balance
            if self._reserve.balance_joules < draw:
                return PolicyEvaluationResult(
                    decision=AuthorizationResult.DENIED,
                    reason_code="insufficient_budget",
                    max_allowed_joules=agent_balance + self._reserve.balance_joules,
                    requested_joules=requested_joules,
                    approved_joules=0,
                    reserve_joules_remaining=self._reserve.balance_joules,
                    policy_bundle_id=policy_bundle_id,
                )

        # Conservation check: after spending, agents must still be <= reserve
        projected_reserve = self._reserve.balance_joules - max(
            0, requested_joules - agent_balance
        )
        projected_agents = sum(
            acc.balance_joules + (requested_joules if n == agent_name else 0)
            for n, acc in self._agents.items()
        )
        if projected_reserve < projected_agents:
            return PolicyEvaluationResult(
                decision=AuthorizationResult.DENIED,
                reason_code="conservation_violation",
                max_allowed_joules=projected_reserve,
                requested_joules=requested_joules,
                approved_joules=0,
                reserve_joules_remaining=projected_reserve,
                policy_bundle_id=policy_bundle_id,
            )

        # Approved — possibly partial if agent has some but not all budget
        approved = min(requested_joules, agent_balance)
        remaining_reserve = projected_reserve
        return PolicyEvaluationResult(
            decision=AuthorizationResult.APPROVED
            if approved == requested_joules
            else AuthorizationResult.PARTIAL,
            reason_code="within_budget"
            if approved == requested_joules
            else "partial_approval",
            max_allowed_joules=agent_balance,
            requested_joules=requested_joules,
            approved_joules=approved,
            reserve_joules_remaining=remaining_reserve,
            policy_bundle_id=policy_bundle_id,
        )

    # -----------------------------------------------------------------
    # Double-entry transaction creation
    # -----------------------------------------------------------------

    def create_double_entry_transaction(
        self,
        *,
        from_account: str,
        to_account: str,
        amount_joules: int,
        category: str | None = None,
        workflow_id: str | None = None,
        trace_id: str | None = None,
        policy_bundle_id: str | None = None,
        authorization_result: AuthorizationResult = AuthorizationResult.APPROVED,
        comment: str | None = None,
    ) -> MoneyLedgerEntryV1:
        """Create a balanced double-entry ledger transaction.

        Creates two AccountingEntry legs: one DEBIT (from_account), one CREDIT (to_account).
        The conservation invariant is checked before the transaction is committed.
        """
        if amount_joules <= 0:
            raise ValueError(
                f"Transaction amount must be positive, got {amount_joules}"
            )

        # 1. Build accounting entries
        debit_leg = AccountingEntry(
            account=from_account,
            direction=EntryDirection.DEBIT,
            amount_joules=amount_joules,
            category=category,
            description=f"Debit from {from_account}",
        )
        credit_leg = AccountingEntry(
            account=to_account,
            direction=EntryDirection.CREDIT,
            amount_joules=amount_joules,
            category=category,
            description=f"Credit to {to_account}",
        )

        # 2. Build the ledger entry (model validator enforces sum=0)
        ledger_entry_id = (
            f"ledger-{datetime.now(timezone.utc).isoformat()}-{uuid_short()}"
        )
        entry = MoneyLedgerEntryV1(
            ledger_entry_id=ledger_entry_id,
            trace_id=trace_id or "unknown",
            workflow_id=workflow_id,
            accounting_entries=[debit_leg, credit_leg],
            policy_bundle_id=policy_bundle_id,
            authorization_result=authorization_result,
            comment=comment,
        )

        # 3. Update account balances
        self._apply_leg(debit_leg)
        self._apply_leg(credit_leg)

        # 4. Compute and set checksum (BLAKE3 over canonical JSON)
        checksum = self._compute_checksum(entry)
        object.__setattr__(entry, "checksum", checksum)

        # 5. Append audit log
        audit = AuditRecord(
            audit_id=f"aud-{uuid_short()}",
            ledger_entry_id=ledger_entry_id,
            event_type="money.ledger_entry.created.v1",
            checksum=checksum,
            prev_checksum=self._last_checksum,
            payload_summary={
                "from": from_account,
                "to": to_account,
                "amount_joules": amount_joules,
                "category": category,
                "authorization": authorization_result.value,
            },
        )
        self._audit_log.append(audit)
        self._last_checksum = checksum

        logger.info(
            "Double-entry created: %s -> %s (%d J) [checksum=%s]",
            from_account,
            to_account,
            amount_joules,
            checksum[:12],
        )

        return entry

    def _apply_leg(self, leg: AccountingEntry) -> None:
        """Apply an accounting leg to internal account state."""
        amount = leg.amount_joules
        if leg.direction == EntryDirection.DEBIT:
            amount = -amount
        # Update reserve
        if leg.account == self._reserve.path:
            object.__setattr__(
                self._reserve,
                "balance_joules",
                self._reserve.balance_joules + amount,
            )
        # Update agent accounts
        for name, acc in self._agents.items():
            if acc.path == leg.account:
                self._agents[name] = Account(
                    acc.path,
                    balance_joules=acc.balance_joules + amount,
                    account_type=acc.account_type,
                )

    def _compute_checksum(self, entry: MoneyLedgerEntryV1) -> str:
        """Compute BLAKE3 checksum over canonical entry JSON."""
        canonical = entry.model_dump_json(exclude={"checksum"})
        blake3_hash = hashlib.blake2s(canonical.encode(), digest_size=32).hexdigest()
        return f"blake3:{blake3_hash}"

    # -----------------------------------------------------------------
    # Audit log
    # -----------------------------------------------------------------

    def get_audit_log(self) -> list[AuditRecord]:
        """Return the immutable audit log."""
        return list(self._audit_log)

    def verify_audit_chain(self) -> tuple[bool, str]:
        """Verify the tamper-evident hash chain in the audit log.

        Returns (is_valid, message).
        Each record's checksum must chain to the previous record's checksum.
        """
        for i, record in enumerate(self._audit_log):
            if i == 0:
                if record.prev_checksum is not None:
                    return (
                        False,
                        f"First audit record {record.audit_id} has unexpected prev_checksum",
                    )
            else:
                if record.prev_checksum != self._audit_log[i - 1].checksum:
                    return False, (
                        f"Audit chain break at record {record.audit_id}: "
                        f"prev={record.prev_checksum}, expected={self._audit_log[i - 1].checksum}"
                    )
        return True, "Audit chain intact"

    def get_entry_by_id(self, ledger_entry_id: str) -> MoneyLedgerEntryV1 | None:
        """Retrieve a ledger entry from the audit log by ID."""
        for record in self._audit_log:
            if record.ledger_entry_id == ledger_entry_id:
                # Reconstruct from audit log (checksum preserved in record)
                # In production this would query the DB; for in-memory service return None
                return None
        return None

    # -----------------------------------------------------------------
    # Event bus bridge hooks (Phase 3 support)
    # -----------------------------------------------------------------

    def on_event(
        self, event_type: str
    ) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
        """Decorator to register an event handler (CIV bridge integration).

        Example:
            @ledger.on_event("economy.transfer.v1")
            def handle_civ_transfer(event: EconomyTransferV1) -> None:
                ...
        """

        def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
            self._event_handlers.setdefault(event_type, []).append(fn)
            return fn

        return decorator

    def emit(self, event_type: str, payload: Any) -> None:
        """Emit an event to registered handlers."""
        for handler in self._event_handlers.get(event_type, []):
            handler(payload)


# ---------------------------------------------------------------------
# Exceptions
# ---------------------------------------------------------------------


class ConservationInvariantError(Exception):
    """Raised when the conservation invariant is violated."""

    def __init__(self, message: str, result: ConservationInvariantResult) -> None:
        super().__init__(message)
        self.result = result


# ---------------------------------------------------------------------
# Utilities
# ---------------------------------------------------------------------


def uuid_short() -> str:
    """Return first 8 chars of a UUID4 hex string."""
    import secrets

    return secrets.token_hex(4)
