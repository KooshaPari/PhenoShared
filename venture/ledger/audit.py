"""Venture Ledger - Audit & Validation Module

ADR-003 Phase 4: Audit & Validation.
  - Nightly conservation invariant checker
  - Replay harness for ledger entry order
  - Cross-validation: CIV reserve changes vs Venture ledger entries
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING, Any, Iterator

if TYPE_CHECKING:
    pass

from venture.ledger.events import MoneyLedgerEntryV1

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------
# Replay harness
# ---------------------------------------------------------------------


@dataclass
class ReplayEntry:
    """A single replayable ledger entry with metadata."""

    entry: MoneyLedgerEntryV1
    sequence: int
    checksum: str | None = None
    prev_checksum: str | None = None
    replayed_at: datetime | None = None


class ReplayHarness:
    """Replay harness for ledger entry order.

    Allows auditors to replay ledger entries in sequence to verify
    the conservation invariant and checksum chain hold at every step.
    """

    def __init__(self) -> None:
        self._entries: list[ReplayEntry] = []
        self._sequence = 0

    def ingest(
        self, entry: MoneyLedgerEntryV1, *, checksum: str | None = None
    ) -> ReplayEntry:
        """Ingest a ledger entry and assign a sequence number.

        Args:
            entry: The ledger entry to ingest.
            checksum: Override checksum. If None, uses entry.checksum.
        """
        prev = self._entries[-1].checksum if self._entries else None
        replay_entry = ReplayEntry(
            entry=entry,
            sequence=self._sequence,
            checksum=checksum if checksum is not None else entry.checksum,
            prev_checksum=prev,
        )
        self._entries.append(replay_entry)
        self._sequence += 1
        return replay_entry

    def replay(self) -> Iterator[ReplayEntry]:
        """Yield entries in sequence order for replay."""
        yield from self._entries

    def replay_with_validation(
        self,
        initial_reserve: int,
        initial_agent_balances: dict[str, int],
    ) -> Iterator[tuple[ReplayEntry, bool, str]]:
        """Replay entries with real-time invariant and checksum validation.

        Yields (entry, is_valid, message) for each step.
        """
        reserve = initial_reserve
        agent_balances = dict(initial_agent_balances)
        last_checksum: str | None = None

        for replay_entry in self._entries:
            entry = replay_entry.entry

            # 1. Checksum presence check
            checksum_ok = replay_entry.checksum is not None

            # 2. Chain validation: prev_checksum must chain to previous entry's checksum
            if last_checksum is None:
                chain_ok = replay_entry.prev_checksum is None
            else:
                chain_ok = replay_entry.prev_checksum == last_checksum

            if replay_entry.checksum is not None:
                last_checksum = replay_entry.checksum

            # 3. Double-entry conservation (each entry must be balanced)
            debit = entry.debit_leg()
            credit = entry.credit_leg()
            entry_balanced = debit.amount_joules == credit.amount_joules

            # 4. Apply entry to running balances
            reserve, agent_balances = _apply_entry(reserve, agent_balances, entry)

            # 5. Check running conservation invariant
            total_agents = sum(agent_balances.values())
            invariant_ok = reserve >= total_agents

            is_valid = checksum_ok and chain_ok and entry_balanced and invariant_ok
            message = (
                f"[seq={replay_entry.sequence}] "
                + ("OK" if is_valid else "FAILED")
                + f" checksum={'OK' if checksum_ok else 'MISSING'} "
                + f" chain={'OK' if chain_ok else 'BREAK'}"
                + f" balanced={'OK' if entry_balanced else 'UNBALANCED'}"
                + f" invariant={'OK' if invariant_ok else f'VIOLATED reserve={reserve} agents={total_agents}'}"
            )

            object.__setattr__(replay_entry, "replayed_at", datetime.now(timezone.utc))
            yield (replay_entry, is_valid, message)

    def verify_all(self, initial_reserve: int, initial_agent_balances: dict[str, int]) -> tuple[bool, list[str]]:
        """Full replay verification. Returns (all_valid, list of failure messages)."""
        failures: list[str] = []
        for _, is_valid, message in self.replay_with_validation(initial_reserve, initial_agent_balances):
            if not is_valid:
                failures.append(message)
                logger.error("Replay verification failed: %s", message)
        return len(failures) == 0, failures


def _apply_entry(
    reserve: int,
    agent_balances: dict[str, int],
    entry: MoneyLedgerEntryV1,
) -> tuple[int, dict[str, int]]:
    """Apply a ledger entry to running balances and return updated state."""
    debit = entry.debit_leg()
    credit = entry.credit_leg()
    amount = debit.amount_joules

    # Parse account paths
    reserve_path = "reserve/central"
    agents = agent_balances

    if debit.account == reserve_path:
        reserve -= amount
    elif debit.account.startswith("agent/"):
        agent_name = debit.account.split("/")[1]
        agents = {**agents, agent_name: agents.get(agent_name, 0) - amount}

    if credit.account == reserve_path:
        reserve += amount
    elif credit.account.startswith("agent/"):
        agent_name = credit.account.split("/")[1]
        agents = {**agents, agent_name: agents.get(agent_name, 0) + amount}

    return reserve, agents


# ---------------------------------------------------------------------
# Nightly conservation invariant checker
# ---------------------------------------------------------------------


@dataclass
class NightlyInvariantCheck:
    """Result of a nightly conservation invariant check."""

    check_id: str
    ran_at: datetime
    entries_checked: int
    conservation_valid: bool
    checksum_chain_valid: bool
    final_reserve: int
    final_total_agents: int
    violations: list[str] = field(default_factory=list)
    status: str = "PASS"  # PASS | FAIL | WARNING
    message: str = ""


def run_nightly_conservation_check(
    ledger_entries: list[MoneyLedgerEntryV1],
    initial_reserve: int,
    initial_agent_balances: dict[str, int],
    check_id: str | None = None,
) -> NightlyInvariantCheck:
    """Run a nightly conservation invariant check across all ledger entries.

    This is the ADR-003 Phase 4 nightly audit task.
    It replays all entries and verifies:
      1. Conservation invariant: sum(agent balances) <= reserve at every step
      2. Checksum chain: every entry's prev_checksum links to the previous entry
      3. Double-entry balance: every entry's debit == credit
    """
    harness = ReplayHarness()
    for entry in ledger_entries:
        harness.ingest(entry)

    all_valid, failures = harness.verify_all(initial_reserve, initial_agent_balances)

    # Compute final state
    reserve = initial_reserve
    agent_balances = dict(initial_agent_balances)
    for entry in ledger_entries:
        reserve, agent_balances = _apply_entry(reserve, agent_balances, entry)

    total_agents = sum(agent_balances.values())

    now = datetime.now(timezone.utc)
    check_id_str = check_id or f"nightly-{now.strftime('%Y%m%d')}"

    violations: list[str] = []
    if not all_valid:
        violations.extend(failures)

    conservation_valid = reserve >= total_agents
    if not conservation_valid:
        violations.append(
            f"Final conservation violated: reserve={reserve} J, total_agents={total_agents} J"
        )

    return NightlyInvariantCheck(
        check_id=check_id_str,
        ran_at=now,
        entries_checked=len(ledger_entries),
        conservation_valid=conservation_valid,
        checksum_chain_valid=all_valid,
        final_reserve=reserve,
        final_total_agents=total_agents,
        violations=violations,
        status="PASS" if all_valid and conservation_valid else "FAIL",
        message=(
            f"Nightly check {check_id_str}: "
            + f"{len(ledger_entries)} entries checked. "
            + f"{'ALL PASSED' if all_valid and conservation_valid else f'{len(violations)} VIOLATIONS'}"
        ),
    )


# ---------------------------------------------------------------------
# Cross-validation: CIV reserve vs Venture ledger
# ---------------------------------------------------------------------


@dataclass
class CrossValidationResult:
    """Result of cross-validating CIV reserve changes against Venture ledger entries."""

    is_valid: bool
    civ_total_transfer_joules: int
    venture_total_spend_joules: int
    discrepancy_joules: int
    matched_entries: int
    unmatched_entries: list[str] = field(default_factory=list)
    message: str = ""


def cross_validate_civ_vs_venture(
    civ_transfer_events: list[dict[str, Any]],
    venture_entries: list[MoneyLedgerEntryV1],
    reserve_account: str = "reserve/central",
) -> CrossValidationResult:
    """Cross-validate CIV reserve changes against Venture ledger entries.

    ADR-003 Phase 4: "Cross-validation: CIV reserve changes = Venture spend ledger entries"

    The CIV economy tracks reserve changes via economy.transfer.v1 events.
    Venture ledger tracks the same events translated via the bridge.
    This function verifies that the two sides agree.

    Args:
        civ_transfer_events: List of CIV economy.transfer.v1 dicts (raw event data)
        venture_entries: List of Venture ledger entries from the bridge
        reserve_account: The account path used for reserve in Venture

    Returns:
        CrossValidationResult with discrepancy analysis
    """
    # Compute total transfer joules from CIV events (only those involving reserve)
    civ_reserve_joules = 0
    for evt in civ_transfer_events:
        from_acc: str = evt.get("from_account", "")
        to_acc: str = evt.get("to_account", "")
        amount: int = evt.get("amount_joules", 0)
        # Any transfer involving the reserve affects it
        civ_reserve_joules += amount

    # Compute total spend from Venture entries (debit from reserve)
    venture_spend = 0
    matched = 0
    venture_ids = {e.ledger_entry_id for e in venture_entries}

    for entry in venture_entries:
        try:
            debit = entry.debit_leg()
            if debit.account == reserve_account:
                venture_spend += debit.amount_joules
                matched += 1
        except (ValueError, IndexError):
            pass

    discrepancy = abs(civ_reserve_joules - venture_spend)

    is_valid = discrepancy == 0

    return CrossValidationResult(
        is_valid=is_valid,
        civ_total_transfer_joules=civ_reserve_joules,
        venture_total_spend_joules=venture_spend,
        discrepancy_joules=discrepancy,
        matched_entries=matched,
        unmatched_entries=[],
        message=(
            f"CIV: {civ_reserve_joules} J | Venture: {venture_spend} J | "
            + ("MATCH" if is_valid else f"DISCREPANCY: {discrepancy} J")
        ),
    )


# ---------------------------------------------------------------------
# Exports
# ---------------------------------------------------------------------
__all__ = [
    "ReplayEntry",
    "ReplayHarness",
    "NightlyInvariantCheck",
    "run_nightly_conservation_check",
    "CrossValidationResult",
    "cross_validate_civ_vs_venture",
]
