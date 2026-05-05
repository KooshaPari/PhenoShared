"""Venture Ledger - Database schemas for event sourcing and double-entry accounting."""

from venture.ledger.schema import (
    AuditCheckpoint,
    AuthorizationDecision,
    Base,
    Event,
    LedgerEntry,
    MoneyIntent,
    PolicyBundle,
    Workflow,
)

# ADR-003 Phase 1: Pydantic event schemas aligned with CIV-0100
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

# ADR-003 Phase 1: joule-to-USD conversion
from venture.ledger.conversion import (
    configure_joule_rates,
    current_rate_model,
    format_joules_for_display,
    format_usd_for_display,
    joules_to_usd,
    usd_to_joules,
    JouleRateModel,
)

# ADR-003 Phase 2: ledger service (conservation, double-entry, policy)
from venture.ledger.service import (
    Account,
    AuditRecord,
    ConservationInvariantError,
    ConservationInvariantResult,
    LedgerService,
)

# ADR-003 Phase 3: CIV bridge
from venture.ledger.bridge import (
    CIVBridgeListener,
    InMemoryEventBus,
    VentureBridgeEmitter,
    get_event_bus,
    run_integration_test,
)

# ADR-003 Phase 4: audit & replay
from venture.ledger.audit import (
    CrossValidationResult,
    NightlyInvariantCheck,
    ReplayEntry,
    ReplayHarness,
    cross_validate_civ_vs_venture,
    run_nightly_conservation_check,
)

__all__ = [
    # DB schemas
    "Base",
    "Event",
    "AuditCheckpoint",
    "MoneyIntent",
    "AuthorizationDecision",
    "LedgerEntry",
    "PolicyBundle",
    "Workflow",
    # ADR-003 Phase 1: event schemas
    "AccountingEntry",
    "AuthorizationResult",
    "EconomyTransferV1",
    "EntryDirection",
    "LedgerEntryCategory",
    "MoneyLedgerEntryCreatedV1",
    "MoneyLedgerEntryV1",
    "PolicyEvaluationResult",
    # ADR-003 Phase 1: conversion
    "configure_joule_rates",
    "current_rate_model",
    "format_joules_for_display",
    "format_usd_for_display",
    "joules_to_usd",
    "usd_to_joules",
    "JouleRateModel",
    # ADR-003 Phase 2: service
    "Account",
    "AuditRecord",
    "ConservationInvariantError",
    "ConservationInvariantResult",
    "LedgerService",
    # ADR-003 Phase 3: bridge
    "CIVBridgeListener",
    "InMemoryEventBus",
    "VentureBridgeEmitter",
    "get_event_bus",
    "run_integration_test",
    # ADR-003 Phase 4: audit
    "CrossValidationResult",
    "NightlyInvariantCheck",
    "ReplayEntry",
    "ReplayHarness",
    "cross_validate_civ_vs_venture",
    "run_nightly_conservation_check",
]
