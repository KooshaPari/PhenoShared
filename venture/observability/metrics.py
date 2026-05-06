"""Venture Platform - Prometheus Metrics

Prometheus metrics collection and exposition.
"""

import logging
import time
from functools import wraps
from typing import Callable

from fastapi import Request, Response
from prometheus_client import Counter, Gauge, Histogram, Info, generate_latest, CONTENT_TYPE_LATEST
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response as StarletteResponse

logger = logging.getLogger(__name__)

# Application info
APP_INFO = Info(
    "venture_app",
    "Venture application information"
)
APP_INFO.info({
    "version": "0.1.0",
    "service": "control-plane-api"
})

# Request metrics
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "endpoint", "status"]
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "endpoint"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0)
)

REQUEST_IN_PROGRESS = Gauge(
    "http_requests_in_progress",
    "HTTP requests currently in progress",
    ["method", "endpoint"]
)

# Workflow metrics
WORKFLOW_COUNT = Counter(
    "workflow_total",
    "Total workflows created",
    ["status"]
)

WORKFLOW_DURATION = Histogram(
    "workflow_duration_seconds",
    "Workflow execution duration",
    ["type", "status"],
    buckets=(1.0, 5.0, 10.0, 30.0, 60.0, 120.0, 300.0, 600.0, 1800.0, 3600.0)
)

WORKFLOWS_ACTIVE = Gauge(
    "workflows_active",
    "Number of active workflows",
    ["state"]
)

# Database metrics
DB_QUERY_COUNT = Counter(
    "db_queries_total",
    "Total database queries",
    ["operation", "table"]
)

DB_QUERY_DURATION = Histogram(
    "db_query_duration_seconds",
    "Database query duration",
    ["operation", "table"],
    buckets=(0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0)
)

DB_CONNECTIONS = Gauge(
    "db_connections",
    "Database connection pool status",
    ["state"]  # checked_in, checked_out, overflow
)

# Event metrics
EVENTS_PUBLISHED = Counter(
    "events_published_total",
    "Total events published",
    ["subject", "event_type"]
)

EVENTS_SUBSCRIBED = Counter(
    "events_received_total",
    "Total events received",
    ["subject", "event_type"]
)

# Rate limiting metrics
RATE_LIMIT_HITS = Counter(
    "rate_limit_hits_total",
    "Total rate limit hits",
    ["endpoint"]
)

# Auth metrics
AUTH_SUCCESS = Counter(
    "auth_success_total",
    "Successful authentication attempts",
    ["method"]
)

AUTH_FAILURE = Counter(
    "auth_failure_total",
    "Failed authentication attempts",
    ["reason"]
)

# =============================================================================
# Phenotype-prefixed metrics (per observability spec)
# =============================================================================

# Agent session metrics
PHENOTYPE_SESSION_CREATED = Counter(
    "phenotype_session_created_total",
    "Total sessions created",
    ["agent_id", "model"]
)

PHENOTYPE_ACTIVE_SESSIONS = Gauge(
    "phenotype_active_sessions",
    "Currently active sessions",
    ["agent_id"]
)

# Policy decision metrics
PHENOTYPE_POLICY_DECISIONS = Counter(
    "phenotype_policy_decisions_total",
    "Total policy decisions",
    ["policy_id", "decision"]
)

# Tool execution metrics
PHENOTYPE_TOOL_EXECUTION_DURATION = Histogram(
    "phenotype_tool_execution_duration_seconds",
    "Tool execution duration in seconds",
    ["tool_name"],
    buckets=(0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0)
)


def track_request_metrics(func: Callable) -> Callable:
    """Decorator to track request metrics."""
    @wraps(func)
    async def wrapper(*args, **kwargs):
        # Extract request from args or kwargs
        request = None
        for arg in args:
            if isinstance(arg, Request):
                request = arg
                break
        request = request or kwargs.get("request")

        if request is None:
            return await func(*args, **kwargs)

        # Get endpoint path (normalize for metrics)
        endpoint = request.url.path
        method = request.method

        # Track in-progress
        REQUEST_IN_PROGRESS.labels(method=method, endpoint=endpoint).inc()

        start = time.perf_counter()
        try:
            response = await func(*args, **kwargs)

            # Record metrics
            status = getattr(response, "status_code", 200)
            REQUEST_COUNT.labels(
                method=method,
                endpoint=endpoint,
                status=str(status)
            ).inc()
            REQUEST_LATENCY.labels(
                method=method,
                endpoint=endpoint
            ).observe(time.perf_counter() - start)

            return response

        finally:
            REQUEST_IN_PROGRESS.labels(method=method, endpoint=endpoint).dec()

    return wrapper


class MetricsMiddleware(BaseHTTPMiddleware):
    """Middleware for automatic metrics collection."""

    async def dispatch(self, request: Request, call_next) -> Response:
        """Process request with metrics tracking."""
        # Skip metrics endpoint itself
        if request.url.path == "/metrics":
            return await call_next(request)

        endpoint = request.url.path
        method = request.method

        REQUEST_IN_PROGRESS.labels(method=method, endpoint=endpoint).inc()

        start = time.perf_counter()
        try:
            response = await call_next(request)

            # Record metrics
            status = response.status_code
            REQUEST_COUNT.labels(
                method=method,
                endpoint=endpoint,
                status=str(status)
            ).inc()
            REQUEST_LATENCY.labels(
                method=method,
                endpoint=endpoint
            ).observe(time.perf_counter() - start)

            return response

        finally:
            REQUEST_IN_PROGRESS.labels(method=method, endpoint=endpoint).dec()


# Helper functions for recording business metrics
def record_workflow_created(status: str = "created") -> None:
    """Record a workflow creation."""
    WORKFLOW_COUNT.labels(status=status).inc()


def record_workflow_completed(workflow_type: str, status: str, duration_seconds: float) -> None:
    """Record workflow completion."""
    WORKFLOW_COUNT.labels(status=status).inc()
    WORKFLOW_DURATION.labels(type=workflow_type, status=status).observe(duration_seconds)


def set_active_workflows(state: str, count: int) -> None:
    """Set the number of active workflows."""
    WORKFLOWS_ACTIVE.labels(state=state).set(count)


def record_db_query(operation: str, table: str, duration_seconds: float) -> None:
    """Record a database query."""
    DB_QUERY_COUNT.labels(operation=operation, table=table).inc()
    DB_QUERY_DURATION.labels(operation=operation, table=table).observe(duration_seconds)


def record_event_published(subject: str, event_type: str) -> None:
    """Record an event published."""
    EVENTS_PUBLISHED.labels(subject=subject, event_type=event_type).inc()


def record_event_received(subject: str, event_type: str) -> None:
    """Record an event received."""
    EVENTS_SUBSCRIBED.labels(subject=subject, event_type=event_type).inc()


def record_rate_limit_hit(endpoint: str) -> None:
    """Record a rate limit hit."""
    RATE_LIMIT_HITS.labels(endpoint=endpoint).inc()


def update_db_pool_status(pool_status: dict) -> None:
    """Update database pool status metrics."""
    DB_CONNECTIONS.labels(state="checked_in").set(pool_status.get("checked_in", 0))
    DB_CONNECTIONS.labels(state="checked_out").set(pool_status.get("checked_out", 0))
    DB_CONNECTIONS.labels(state="overflow").set(pool_status.get("overflow", 0))


async def metrics_endpoint(request: Request) -> StarletteResponse:
    """Prometheus metrics endpoint."""
    return StarletteResponse(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST
    )


# =============================================================================
# Phenotype metric helper functions
# =============================================================================

def record_session_created(agent_id: str, model: str) -> None:
    """Record a new session creation."""
    PHENOTYPE_SESSION_CREATED.labels(agent_id=agent_id, model=model).inc()


def set_active_sessions(agent_id: str, count: int) -> None:
    """Set the number of active sessions for an agent."""
    PHENOTYPE_ACTIVE_SESSIONS.labels(agent_id=agent_id).set(count)


def increment_active_sessions(agent_id: str) -> None:
    """Increment active sessions count for an agent."""
    PHENOTYPE_ACTIVE_SESSIONS.labels(agent_id=agent_id).inc()


def decrement_active_sessions(agent_id: str) -> None:
    """Decrement active sessions count for an agent."""
    PHENOTYPE_ACTIVE_SESSIONS.labels(agent_id=agent_id).dec()


def record_policy_decision(policy_id: str, decision: str) -> None:
    """Record a policy decision (allow/deny)."""
    PHENOTYPE_POLICY_DECISIONS.labels(policy_id=policy_id, decision=decision).inc()


def record_tool_execution(tool_name: str, duration_seconds: float) -> None:
    """Record tool execution duration."""
    PHENOTYPE_TOOL_EXECUTION_DURATION.labels(tool_name=tool_name).observe(duration_seconds)
