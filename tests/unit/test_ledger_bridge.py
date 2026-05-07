"""Tests for venture.ledger.bridge module.

ADR-003 Phase 3:
  - Event listener for CIV economy.transfer.v1 events
  - Event emitter for money.ledger_entry.created.v1
  - Integration test: spend event traces to CIV policy decision
"""

from venture.ledger.bridge import (
    CIVBridgeListener,
    InMemoryEventBus,
    VentureBridgeEmitter,
    run_integration_test,
)
from venture.ledger.service import LedgerService


class TestInMemoryEventBus:
    """Test suite for InMemoryEventBus."""

    def test_publish_and_subscribe(self):
        """Events published are delivered to subscribers."""
        bus = InMemoryEventBus()
        received: list[dict] = []

        def handler(data: dict) -> None:
            received.append(data)

        bus.subscribe("test.subject", handler)
        bus.publish("test.subject", {"key": "value"})

        assert len(received) == 1
        assert received[0]["key"] == "value"

    def test_multiple_subscribers(self):
        """Multiple handlers receive the same event."""
        bus = InMemoryEventBus()
        r1: list[dict] = []
        r2: list[dict] = []

        bus.subscribe("test.subject", lambda d: r1.append(d))
        bus.subscribe("test.subject", lambda d: r2.append(d))
        bus.publish("test.subject", {"msg": "hello"})

        assert len(r1) == 1
        assert len(r2) == 1

    def test_unsubscribed_subject_no_delivery(self):
        """Events to un-subscribed subjects are not delivered."""
        bus = InMemoryEventBus()
        received: list[dict] = []

        bus.subscribe("other.subject", lambda d: received.append(d))
        bus.publish("different.subject", {"msg": "hello"})

        assert len(received) == 0


class TestCIVBridgeListener:
    """Test suite for CIVBridgeListener (event consumer)."""

    def setup_method(self) -> None:
        self.bus = InMemoryEventBus()
        self.ledger = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000},
        )
        self.listener = CIVBridgeListener(self.ledger, event_bus=self.bus)

    def test_consumes_civ_transfer_event(self):
        """Listener consumes economy.transfer.v1 events."""
        self.bus.publish(
            "civ.economy.transfer.v1",
            {
                "event_id": "civ-evt-001",
                "event_type": "economy.transfer.v1",
                "trace_id": "trace-civ-001",
                "from_account": "civ/production/ai-labor",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 1000,
                "transfer_reason": "AI labor production",
            },
        )
        stats = self.listener.stats()
        assert stats["consumed"] == 1
        assert stats["errors"] == 0

    def test_creates_ledger_entry_on_civ_transfer(self):
        """Consumed CIV event results in a Venture ledger entry."""
        self.bus.publish(
            "civ.economy.transfer.v1",
            {
                "event_id": "civ-evt-001",
                "event_type": "economy.transfer.v1",
                "trace_id": "trace-civ-001",
                "from_account": "civ/production/ai-labor",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 1000,
            },
        )
        # Verify ledger entry was created
        log = self.ledger.get_audit_log()
        assert len(log) == 1
        assert "ledger-" in log[0].ledger_entry_id

    def test_account_mapping(self):
        """CIV accounts are mapped to venture prefixed paths."""
        self.bus.publish(
            "civ.economy.transfer.v1",
            {
                "event_id": "civ-evt-001",
                "event_type": "economy.transfer.v1",
                "trace_id": "trace-civ-001",
                "from_account": "civ/production/ai-labor",
                "to_account": "civ/reserve/treasury",
                "amount_joules": 100,
            },
        )
        log = self.ledger.get_audit_log()
        entry_summary = log[0].payload_summary
        assert "civ/production/ai-labor" in entry_summary["from"]
        assert "civ/reserve/treasury" in entry_summary["to"]


class TestVentureBridgeEmitter:
    """Test suite for VentureBridgeEmitter (event producer)."""

    def setup_method(self) -> None:
        self.bus = InMemoryEventBus()
        self.emitter = VentureBridgeEmitter(event_bus=self.bus)
        self.received: list[dict] = []
        self.bus.subscribe(
            "venture.money.ledger_entry.created.v1", lambda d: self.received.append(d)
        )

    def test_emits_ledger_entry_created_event(self):
        """Emitter publishes money.ledger_entry.created.v1 on ledger entry creation."""
        from venture.ledger.events import (
            AccountingEntry,
            AuthorizationResult,
            EntryDirection,
            MoneyLedgerEntryV1,
        )

        entry = MoneyLedgerEntryV1(
            ledger_entry_id="ledger-2026-02-21T10:30:00Z-ABC123",
            trace_id="trace-001",
            accounting_entries=[
                AccountingEntry(
                    account="agent/test",
                    direction=EntryDirection.DEBIT,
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
        self.emitter.emit_ledger_entry_created(entry, trace_id="trace-001")
        assert len(self.received) == 1
        assert self.received[0]["event_type"] == "money.ledger_entry.created.v1"
        assert (
            self.received[0]["ledger_entry_id"] == "ledger-2026-02-21T10:30:00Z-ABC123"
        )


class TestIntegrationTest:
    """Test suite for run_integration_test harness."""

    def test_integration_test_passes(self):
        """Integration test passes end-to-end CIV bridge flow."""
        ledger = LedgerService(
            reserve_balance_joules=10000,
            agent_balances={"agent-1": 1000},
        )
        bus = InMemoryEventBus()
        result = run_integration_test(ledger, event_bus=bus)

        assert result["pass"] is True
        assert result["listener_stats"]["consumed"] == 1
        assert result["invariant_valid"] is True
        assert result["checksum"] is not None
