"""Venture Ledger - Ledger Entry Pydantic Schemas

Implements money.ledger_entry.v1 aligned with CIV-0100 double-entry model.
ADR-003 Phase 1: defines Venture's aligned event shapes.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Annotated, Literal, Self
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator


# ---------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------


class EntryDirection(str, Enum):
    """Double-entry direction: DEBIT reduces account balance, CREDIT increases."""

    DEBIT = "debit"
    CREDIT = "credit"


class AuthorizationResult(str, Enum):
    """Outcome of policy evaluation for a ledger entry."""

    APPROVED = "APPROVED"
    DENIED = "DENIED"
    PARTIAL = "PARTIAL"  # reduced amount approved


class LedgerEntryCategory(str, Enum):
    """Spend categories aligned with CIV-0100 economy model."""

    API_CALLS = "api_calls"
    ARTIFACT_GENERATION = "artifact_generation"
    EXTERNAL_REQUESTS = "external_requests"
    RESERVE_TOP_UP = "reserve_top_up"
    REVENUE_RECEIPT = "revenue_receipt"
    REFUND = "refund"
    FEE = "fee"


# ---------------------------------------------------------------------
# AccountingEntry: single debit or credit leg
# ---------------------------------------------------------------------


class AccountingEntry(BaseModel):
    """Single debit or credit leg of a double-entry ledger transaction.

    Mirrors CIV-0100 `transfers` structure.
    """

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "account": "agent/agent-1/spend-account",
                "direction": "debit",
                "amount_joules": 50,
                "category": "api_calls",
            }
        }
    )

    account: str = Field(
        ...,
        description="Full account path, e.g. 'agent/agent-1/spend-account' or 'reserve/central'.",
        examples=["agent/agent-1/spend-account", "reserve/central"],
        min_length=1,
        max_length=200,
    )
    direction: EntryDirection = Field(..., description="DEBIT or CREDIT.")
    amount_joules: Annotated[
        int, Field(gt=0, description="Positive integer joules for this leg.")
    ] = Field(
        ...,
        ge=1,
        description="Amount in joules. Must be positive; sign is determined by direction.",
    )
    category: LedgerEntryCategory | None = Field(
        default=None,
        description="Optional spend category for policy evaluation.",
    )
    description: str | None = Field(
        default=None,
        description="Human-readable description of this leg.",
        max_length=500,
    )

    def amount_signed(self) -> int:
        """Return signed amount: positive for CREDIT, negative for DEBIT."""
        return (
            self.amount_joules
            if self.direction == EntryDirection.CREDIT
            else -self.amount_joules
        )


# ---------------------------------------------------------------------
# MoneyLedgerEntryV1: full double-entry ledger entry
# ---------------------------------------------------------------------


class MoneyLedgerEntryV1(BaseModel):
    """Double-entry ledger entry aligned with CIV-0100 economy.transfer.v1.

    Every ledger entry contains two AccountingEntry legs: one debit, one credit.
    The sum of all signed amounts across a transaction MUST equal zero
    (conservation invariant).

    ADR-003 reference: ledger entry schema aligned with CIV-0100.
    """

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "ledger_entry_id": "ledger-2026-02-21T10:30:00Z-ABC123",
                "event_id": "money.ledger_entry.created.v1",
                "trace_id": "trace-XYZ789",
                "workflow_id": "workflow-ABC123",
                "timestamp": "2026-02-21T10:30:00Z",
                "accounting_entries": [
                    {
                        "account": "agent/agent-1/spend-account",
                        "direction": "debit",
                        "amount_joules": 50,
                        "category": "api_calls",
                    },
                    {
                        "account": "reserve/central",
                        "direction": "credit",
                        "amount_joules": 50,
                        "category": "api_calls",
                    },
                ],
                "policy_bundle_id": "policy-v1.2.3",
                "authorization_result": "APPROVED",
                "spent_event_id": "money.spent.v1-XYZ",
                "comment": "10 API calls, customer search, $0.50 cost",
            }
        }
    )

    ledger_entry_id: str = Field(
        ...,
        description="Unique ledger entry ID in format 'ledger-{iso_timestamp}-{slug}'.",
        examples=["ledger-2026-02-21T10:30:00Z-ABC123"],
        min_length=1,
        max_length=200,
    )
    event_id: Literal["money.ledger_entry.created.v1"] = Field(
        default="money.ledger_entry.created.v1",
        description="Event type emitted when this entry is created.",
    )
    trace_id: str = Field(
        ...,
        description="Distributed trace ID for causal chaining.",
        examples=["trace-XYZ789"],
        min_length=1,
    )
    workflow_id: str | None = Field(
        default=None,
        description="Workflow that triggered this entry.",
        examples=["workflow-ABC123"],
    )
    timestamp: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="ISO-8601 UTC timestamp when entry was recorded.",
    )

    # Double-entry legs: exactly 2 (one debit, one credit)
    accounting_entries: Annotated[
        list[AccountingEntry],
        Field(
            min_length=2,
            max_length=2,
            description="Exactly 2 legs: one DEBIT, one CREDIT.",
        ),
    ] = Field(..., description="The two accounting legs.")

    policy_bundle_id: str | None = Field(
        default=None,
        description="Policy bundle version in effect when entry was created.",
        examples=["policy-v1.2.3"],
    )
    authorization_result: AuthorizationResult = Field(
        ...,
        description="Outcome of spend authorization policy evaluation.",
    )
    spent_event_id: str | None = Field(
        default=None,
        description="Reference to the money.spent.v1 event that triggered this entry.",
        examples=["money.spent.v1-XYZ"],
    )
    comment: str | None = Field(
        default=None,
        description="Human-readable description of the transaction.",
        max_length=1000,
    )
    checksum: str | None = Field(
        default=None,
        description="BLAKE3 checksum of the entry for tamper evidence.",
        examples=["blake3:a3f4c2..."],
    )

    @model_validator(mode="after")
    def _validate_double_entry_balanced(self) -> Self:
        """Conservation invariant: sum of signed joules must equal zero."""
        total = sum(entry.amount_signed() for entry in self.accounting_entries)
        if total != 0:
            raise ValueError(
                f"Conservation invariant violation: accounting_entries sum to {total} joules, expected 0. "
                "Every DEBIT must have an equal CREDIT."
            )
        return self

    @model_validator(mode="after")
    def _validate_has_debit_and_credit(self) -> Self:
        """Ensure exactly one DEBIT and one CREDIT leg."""
        directions = [e.direction for e in self.accounting_entries]
        if EntryDirection.DEBIT not in directions:
            raise ValueError("Double-entry requires at least one DEBIT leg.")
        if EntryDirection.CREDIT not in directions:
            raise ValueError("Double-entry requires at least one CREDIT leg.")
        return self

    def total_joules(self) -> int:
        """Return total absolute joules transacted (sum of both legs)."""
        return sum(abs(entry.amount_joules) for entry in self.accounting_entries) // 2

    def debit_leg(self) -> AccountingEntry:
        """Return the DEBIT leg."""
        for leg in self.accounting_entries:
            if leg.direction == EntryDirection.DEBIT:
                return leg
        raise ValueError("No DEBIT leg found.")

    def credit_leg(self) -> AccountingEntry:
        """Return the CREDIT leg."""
        for leg in self.accounting_entries:
            if leg.direction == EntryDirection.CREDIT:
                return leg
        raise ValueError("No CREDIT leg found.")


# ---------------------------------------------------------------------
# CIV-0100 bridge event shapes
# ---------------------------------------------------------------------


class EconomyTransferV1(BaseModel):
    """CIV-0100 economy.transfer.v1 event shape.

    This is the inbound event type that the CIV bridge listens for.
    It is NOT produced by Venture; it is consumed from the CIV event stream.
    """

    event_id: str = Field(..., description="Unique CIV event ID.")
    event_type: Literal["economy.transfer.v1"] = "economy.transfer.v1"
    trace_id: str = Field(..., description="CIV trace ID.")
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    # CIV transfer fields (mirrored from CIV-0100 spec)
    from_account: str = Field(..., description="Source account path in CIV ledger.")
    to_account: str = Field(..., description="Destination account path in CIV ledger.")
    amount_joules: int = Field(..., ge=1, description="Transfer amount in joules.")
    transfer_reason: str | None = Field(
        default=None, description="Reason for transfer."
    )


class MoneyLedgerEntryCreatedV1(BaseModel):
    """Venture's outbound event: money.ledger_entry.created.v1.

    Emitted by Venture after creating a ledger entry.
    Consumed by CIV bridge to feed back into CIV audit log.
    """

    event_id: str = Field(default_factory=lambda: str(uuid4()))
    event_type: Literal["money.ledger_entry.created.v1"] = Field(
        default="money.ledger_entry.created.v1", description="Event type."
    )
    trace_id: str = Field(..., description="Distributed trace ID.")
    ledger_entry_id: str = Field(..., description="The created ledger entry ID.")
    checksum: str | None = Field(
        default=None, description="BLAKE3 checksum for tamper evidence."
    )
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    authorization_result: AuthorizationResult = Field(
        ..., description="Policy decision."
    )
    total_joules: int = Field(
        ..., ge=0, description="Total absolute joules transacted."
    )


# ---------------------------------------------------------------------
# Policy evaluation result
# ---------------------------------------------------------------------


class PolicyEvaluationResult(BaseModel):
    """Result of market-clearing / conservation policy evaluation."""

    decision: AuthorizationResult = Field(..., description="Policy decision.")
    reason_code: str = Field(..., description="Machine-readable reason.")
    max_allowed_joules: int = Field(
        ..., ge=0, description="Maximum joules allowed by policy."
    )
    requested_joules: int = Field(..., ge=0, description="Joules requested.")
    approved_joules: int = Field(..., ge=0, description="Joules actually approved.")
    reserve_joules_remaining: int = Field(
        ..., ge=0, description="Reserve after this transaction."
    )
    policy_bundle_id: str | None = Field(
        default=None, description="Policy bundle used."
    )
    evaluated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# ---------------------------------------------------------------------
# Exports
# ---------------------------------------------------------------------
__all__ = [
    "EntryDirection",
    "AuthorizationResult",
    "LedgerEntryCategory",
    "AccountingEntry",
    "MoneyLedgerEntryV1",
    "EconomyTransferV1",
    "MoneyLedgerEntryCreatedV1",
    "PolicyEvaluationResult",
]
