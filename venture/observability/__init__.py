"""Venture Platform - Observability Package.

Metrics, tracing, structured logging, and health monitoring.
"""

from venture.observability.logging import (
    setup_logging,
    get_logger,
)
from venture.observability.metrics import (
    MetricsMiddleware,
    metrics_endpoint,
    record_workflow_created,
    record_workflow_completed,
    record_db_query,
    record_event_published,
    record_event_received,
    update_db_pool_status,
    # Phenotype metrics helpers
    record_session_created,
    set_active_sessions,
    increment_active_sessions,
    decrement_active_sessions,
    record_policy_decision,
    record_tool_execution,
)
from venture.observability.tracing import (
    init_tracing,
    get_tracer,
    create_span,
    traced,
    inject_context,
    extract_context,
    get_current_span,
    set_span_attribute,
    add_event,
    record_exception,
)

__all__ = [
    # Logging
    "setup_logging",
    "get_logger",
    # Metrics
    "MetricsMiddleware",
    "metrics_endpoint",
    "record_workflow_created",
    "record_workflow_completed",
    "record_db_query",
    "record_event_published",
    "record_event_received",
    "update_db_pool_status",
    # Phenotype metrics helpers
    "record_session_created",
    "set_active_sessions",
    "increment_active_sessions",
    "decrement_active_sessions",
    "record_policy_decision",
    "record_tool_execution",
    # Tracing
    "init_tracing",
    "get_tracer",
    "create_span",
    "traced",
    "inject_context",
    "extract_context",
    "get_current_span",
    "set_span_attribute",
    "add_event",
    "record_exception",
]
