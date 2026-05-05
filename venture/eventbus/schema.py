"""Venture Platform - Event Registry

Registry mapping event types to Pydantic models with parsing support.
"""

from datetime import datetime, timezone
from typing import Any, Type
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field

from venture.ledger.events import (
    AuthorizationResult,
    EconomyTransferV1,
    MoneyLedgerEntryCreatedV1,
    MoneyLedgerEntryV1,
    PolicyEvaluationResult,
)


# Event registry mapping event type strings to Pydantic model classes
EVENT_REGISTRY: dict[str, Type[BaseModel]] = {
    # Ledger events
    "money.ledger_entry.created.v1": MoneyLedgerEntryV1,
    "money.ledger_entry_created.v1": MoneyLedgerEntryCreatedV1,

    # Economy events
    "economy.transfer.v1": EconomyTransferV1,

    # Policy events
    "policy.evaluation.result.v1": PolicyEvaluationResult,

    # Workflow events (generic envelope style)
    "workflow.created": dict,
    "workflow.updated": dict,
    "workflow.completed": dict,
    "workflow.failed": dict,

    # Task events
    "task.created": dict,
    "task.started": dict,
    "task.completed": dict,
    "task.failed": dict,

    # Artifact events
    "artifact.created": dict,
    "artifact.compiled": dict,
    "artifact.deployed": dict,

    # Compliance events
    "compliance.checked": dict,
    "compliance.violation": dict,
}


def parse_event(data: dict[str, Any]) -> BaseModel | dict:
    """Parse event data into the appropriate Pydantic model.

    Looks up the event type in EVENT_REGISTRY and validates
    the data against the corresponding model.

    Args:
        data: Raw event data containing 'event_type' key.

    Returns:
        Parsed and validated event model.

    Raises:
        KeyError: If event_type is not found in registry.
        ValidationError: If data doesn't match the model schema.
    """
    from pydantic import ValidationError

    event_type = data.get("event_type")
    if not event_type:
        raise KeyError("Event data missing 'event_type' field")

    model_class = EVENT_REGISTRY.get(event_type)
    if model_class is None:
        raise KeyError(f"Unknown event type: {event_type}. Register it in EVENT_REGISTRY.")

    # For dict-typed events, return as-is
    if model_class is dict:
        return data

    return model_class.model_validate(data)


def parse_event_safe(data: dict[str, Any]) -> tuple[bool, BaseModel | dict | str]:
    """Parse event data with error handling.

    Args:
        data: Raw event data containing 'event_type' key.

    Returns:
        Tuple of (success, parsed_event_or_error).
        On success: (True, parsed_model)
        On failure: (False, error_message)
    """
    from pydantic import ValidationError

    try:
        event = parse_event(data)
        return True, event
    except (KeyError, ValidationError) as e:
        return False, str(e)
    except Exception as e:
        return False, f"Unexpected error: {e}"


def register_event(event_type: str, model_class: Type[BaseModel]) -> None:
    """Register a new event type in the registry.

    Args:
        event_type: The event type string (e.g., "workflow.created").
        model_class: Pydantic model class for this event type.
    """
    EVENT_REGISTRY[event_type] = model_class


def get_event_model(event_type: str) -> Type[BaseModel] | None:
    """Get the model class for an event type.

    Args:
        event_type: The event type string.

    Returns:
        The model class or None if not registered.
    """
    return EVENT_REGISTRY.get(event_type)


def list_event_types() -> list[str]:
    """List all registered event types.

    Returns:
        List of registered event type strings.
    """
    return list(EVENT_REGISTRY.keys())


# Event type constants
class EventTypes:
    """Canonical event type prefixes."""
    POLICY = "policy"
    WORKFLOW = "workflow"
    TASK = "task"
    ARTIFACT = "artifact"
    MONEY = "money"
    LEDGER = "ledger"
    COMPLIANCE = "compliance"
    PRIVACY = "privacy"
    CONTROL = "control"


class EventEnvelopeV1(BaseModel):
    """Standard event envelope for all Venture events."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "event_id": "evt-550e8400-e29b-41d4-a716-446655440000",
                "event_type": "policy.published.v1",
                "trace_id": "trace-550e8400-e29b-41d4-a716-446655440001",
                "workflow_id": None,
                "task_id": None,
                "policy_bundle_id": "policy-550e8400-e29b-41d4-a716-446655440002",
                "created_at": "2026-02-23T12:00:00Z",
                "payload": {"version": "1.0", "rules": []}
            }
        }
    )

    event_id: UUID = Field(default_factory=uuid4, description="Unique event identifier")
    event_type: str = Field(..., description="Event type, e.g., 'policy.published.v1'")
    trace_id: UUID = Field(..., description="Correlation ID for causal chains")
    workflow_id: UUID | None = Field(None, description="Workflow this event belongs to")
    task_id: UUID | None = Field(None, description="Task this event belongs to")
    policy_bundle_id: UUID | None = Field(None, description="Policy version in effect")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    payload: dict[str, Any] = Field(default_factory=dict)
