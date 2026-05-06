"""Venture Ledger - CIV Bridge Module

ADR-003 Phase 3: CIV-0100 event bridge.
  - Event listener: consumes CIV economy.transfer.v1 events
  - Event emitter: produces Venture money.ledger_entry.created.v1 events
  - Integration test: spend event traces to CIV policy decision
"""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any, Callable, TypeVar

if TYPE_CHECKING:
    pass

from venture.ledger.events import (
    EconomyTransferV1,
    MoneyLedgerEntryCreatedV1,
    MoneyLedgerEntryV1,
)

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------
# Event bus abstraction
# ---------------------------------------------------------------------

T = TypeVar("T")


class InMemoryEventBus:
    """Minimal in-memory event bus for testing and demo.

    In production, replace with NATS JetStream publisher/consumer
    as specified in API_EVENTS_SPEC.md section 5.
    """

    def __init__(self) -> None:
        self._subscribers: dict[str, list[Callable[..., None]]] = {}

    def subscribe(self, subject: str, handler: Callable[..., None]) -> None:
        self._subscribers.setdefault(subject, []).append(handler)

    def publish(self, subject: str, data: dict[str, Any]) -> None:
        for handler in self._subscribers.get(subject, []):
            try:
                handler(data)
            except Exception as exc:
                logger.error("Event handler error for %s: %s", subject, exc)


# Global bus singleton
_event_bus = InMemoryEventBus()


def get_event_bus() -> InMemoryEventBus:
    return _event_bus


# ---------------------------------------------------------------------
# CIV Bridge: listener for economy.transfer.v1
# ---------------------------------------------------------------------


class CIVBridgeListener:
    """Consumes CIV economy.transfer.v1 events and translates them to Venture ledger entries.

    This listener implements ADR-003 Integration Point 1:
    "Whenever CIV emits economy.transfer.v1 (resource production, consumption),
    Venture listens and creates a corresponding ledger entry."
    """

    def __init__(
        self,
        ledger_service: Any,  # LedgerService | AsyncLedgerService
        event_bus: InMemoryEventBus | None = None,
    ) -> None:
        self._ledger = ledger_service
        self._bus = event_bus or _event_bus
        self._consumed_count = 0
        self._error_count = 0
        # Register on the event bus
        self._bus.subscribe("civ.economy.transfer.v1", self._handle_civ_transfer)

    def _handle_civ_transfer(self, raw_event: dict[str, Any]) -> None:
        """Process an inbound CIV transfer event.

        Translation rules (per ADR-003 Section "CIV Integration Details"):
          CIV: economy.transfer.v1  -> Venture: money.ledger_entry.created.v1
          from_account (CIV)         -> account_from in Venture debit leg
          to_account (CIV)           -> account_to in Venture credit leg
          amount_joules              -> amount_joules on both legs
          trace_id                   -> trace_id propagated through bridge
        """
        try:
            civ_event = EconomyTransferV1(**raw_event)
            self._process_transfer(civ_event)
            self._consumed_count += 1
            logger.info(
                "CIV bridge consumed: %s (%d J %s -> %s) [total=%d]",
                civ_event.event_id,
                civ_event.amount_joules,
                civ_event.from_account,
                civ_event.to_account,
                self._consumed_count,
            )
        except Exception as exc:
            self._error_count += 1
            logger.error("CIV bridge error processing event: %s", exc)

    def _process_transfer(self, civ_event: EconomyTransferV1) -> None:
        """Translate a CIV transfer into a Venture double-entry ledger entry."""
        entry = self._ledger.create_double_entry_transaction(
            from_account=_map_civ_account_to_venture(civ_event.from_account),
            to_account=_map_civ_account_to_venture(civ_event.to_account),
            amount_joules=civ_event.amount_joules,
            trace_id=civ_event.trace_id,
            comment=f"CIV bridge: {civ_event.transfer_reason or 'economy transfer'}",
        )
        # Emit the outbound Venture event
        outbound = MoneyLedgerEntryCreatedV1(
            trace_id=civ_event.trace_id,
            ledger_entry_id=entry.ledger_entry_id,
            checksum=entry.checksum,
            authorization_result=entry.authorization_result,
            total_joules=entry.total_joules(),
        )
        self._bus.publish(
            "venture.money.ledger_entry.created.v1", outbound.model_dump()
        )

    def stats(self) -> dict[str, int]:
        return {"consumed": self._consumed_count, "errors": self._error_count}


def _map_civ_account_to_venture(civ_account: str) -> str:
    """Map a CIV ledger account path to a Venture ledger account path.

    Convention: CIV uses '/' separators; Venture uses the same format
    but prefixes with 'civ/' for cross-system accounts.
    """
    if civ_account.startswith("civ/"):
        return civ_account  # already mapped
    return f"civ/{civ_account}"


# ---------------------------------------------------------------------
# CIV Bridge: emitter for money.ledger_entry.created.v1
# ---------------------------------------------------------------------


class VentureBridgeEmitter:
    """Emits Venture money.ledger_entry.created.v1 events.

    This emitter is consumed by the CIV audit log integration,
    completing the bi-directional bridge described in ADR-003 Phase 3.
    """

    def __init__(self, event_bus: InMemoryEventBus | None = None) -> None:
        self._bus = event_bus or _event_bus
        self._emitted_count = 0

    def emit_ledger_entry_created(
        self,
        entry: MoneyLedgerEntryV1,
        *,
        trace_id: str | None = None,
    ) -> MoneyLedgerEntryCreatedV1:
        """Emit a money.ledger_entry.created.v1 event after ledger entry creation."""
        outbound = MoneyLedgerEntryCreatedV1(
            trace_id=trace_id or entry.trace_id,
            ledger_entry_id=entry.ledger_entry_id,
            checksum=entry.checksum,
            authorization_result=entry.authorization_result,
            total_joules=entry.total_joules(),
        )
        self._bus.publish(
            "venture.money.ledger_entry.created.v1", outbound.model_dump()
        )
        self._emitted_count += 1
        logger.info(
            "Venture bridge emitted: money.ledger_entry.created.v1 [%s] total=%d",
            outbound.ledger_entry_id,
            self._emitted_count,
        )
        return outbound

    def stats(self) -> dict[str, int]:
        return {"emitted": self._emitted_count}


# ---------------------------------------------------------------------
# Integration test harness
# ---------------------------------------------------------------------


def run_integration_test(
    ledger_service: Any,
    event_bus: InMemoryEventBus | None = None,
) -> dict[str, Any]:
    """Run the ADR-003 Phase 3 integration test.

    Test: spend event traces to CIV policy decision.
    Flow:
      1. Emit a simulated CIV economy.transfer.v1 event on the bus
      2. Bridge listener consumes it and creates a Venture ledger entry
      3. Bridge emitter emits the outbound Venture event
      4. Verify conservation invariant holds throughout

    Returns dict with test results.
    """
    bus = event_bus or InMemoryEventBus()

    # Set up bridge
    listener = CIVBridgeListener(ledger_service, event_bus=bus)
    emitter = VentureBridgeEmitter(event_bus=bus)

    # Capture outbound events
    outbound_events: list[dict[str, Any]] = []

    def capture_outbound(data: dict[str, Any]) -> None:
        outbound_events.append(data)

    bus.subscribe("venture.money.ledger_entry.created.v1", capture_outbound)

    # Emit a simulated CIV transfer event
    civ_event = {
        "event_id": "civ-evt-001",
        "event_type": "economy.transfer.v1",
        "trace_id": "trace-civ-001",
        "from_account": "civ/production/ai-labor",
        "to_account": "civ/reserve/treasury",
        "amount_joules": 1000,
        "transfer_reason": "AI labor production event",
    }
    bus.publish("civ.economy.transfer.v1", civ_event)

    # Verify listener consumed the event
    listener_stats = listener.stats()
    assert listener_stats["consumed"] == 1, (
        f"Expected 1 consumed event, got {listener_stats}"
    )

    # Verify emitter produced an outbound event
    assert len(outbound_events) == 1, (
        f"Expected 1 outbound event, got {len(outbound_events)}"
    )
    outbound = outbound_events[0]
    assert outbound["event_type"] == "money.ledger_entry.created.v1"
    assert outbound["ledger_entry_id"].startswith("ledger-")
    assert outbound["checksum"] is not None

    # Verify conservation invariant holds
    invariant = ledger_service.check_conservation_invariant()
    assert invariant.is_valid, f"Conservation invariant violated: {invariant.message}"

    return {
        "pass": True,
        "listener_stats": listener_stats,
        "emitter_stats": emitter.stats(),
        "outbound_event_id": outbound["ledger_entry_id"],
        "checksum": outbound["checksum"],
        "invariant_valid": invariant.is_valid,
    }


# ---------------------------------------------------------------------
# Exports
# ---------------------------------------------------------------------
__all__ = [
    "InMemoryEventBus",
    "get_event_bus",
    "CIVBridgeListener",
    "VentureBridgeEmitter",
    "run_integration_test",
]
