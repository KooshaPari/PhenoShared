"""Venture Platform - Audit Logging Middleware

Audit logging for all API operations.
"""

import json
import logging
import os
import time
import uuid
from datetime import datetime, timezone
from functools import wraps
from typing import Any, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)


class AuditEventType(str):
    """Audit event types."""

    # Authentication events
    AUTH_LOGIN = "auth.login"
    AUTH_LOGOUT = "auth.logout"
    AUTH_TOKEN_REFRESH = "auth.token_refresh"
    AUTH_FAILURE = "auth.failure"

    # Workflow events
    WORKFLOW_CREATE = "workflow.create"
    WORKFLOW_READ = "workflow.read"
    WORKFLOW_UPDATE = "workflow.update"
    WORKFLOW_DELETE = "workflow.delete"
    WORKFLOW_EXECUTE = "workflow.execute"
    WORKFLOW_CANCEL = "workflow.cancel"
    WORKFLOW_PAUSE = "workflow.pause"
    WORKFLOW_RESUME = "workflow.resume"

    # Policy events
    POLICY_CREATE = "policy.create"
    POLICY_PUBLISH = "policy.publish"
    POLICY_READ = "policy.read"
    POLICY_DELETE = "policy.delete"

    # Control events
    CONTROL_FREEZE = "control.freeze"
    CONTROL_UNFREEZE = "control.unfreeze"

    # Treasury events
    TREASURY_AUTHORIZE = "treasury.authorize"
    TREASURY_DENY = "treasury.deny"

    # System events
    SYSTEM_ERROR = "system.error"
    SYSTEM_STARTUP = "system.startup"
    SYSTEM_SHUTDOWN = "system.shutdown"


def get_audit_user(request: Request) -> dict[str, Any]:
    """Extract user info for audit logging.

    Returns dict with user_id, role, and api_key indicators.
    """
    # Check request state (set by auth middleware)
    if hasattr(request.state, "user_id"):
        return {
            "user_id": request.state.user_id,
            "role": getattr(request.state, "role", "unknown"),
        }

    # Check headers for API key
    api_key = request.headers.get("X-API-Key")
    if api_key:
        return {
            "user_id": f"api_key:{api_key[:8]}...",
            "role": "api",
        }

    return {
        "user_id": "anonymous",
        "role": "anonymous",
    }


def get_client_ip(request: Request) -> str:
    """Get client IP, accounting for proxies."""
    # Check for forwarded header
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class AuditLogger:
    """Audit logger that writes to structured log format."""

    def __init__(self, log_file: str | None = None):
        self.log_file = log_file or os.environ.get("AUDIT_LOG_FILE")
        self._logger = logging.getLogger("venture.audit")

    def log(
        self,
        event_type: str,
        request: Request,
        response_status: int | None = None,
        details: dict[str, Any] | None = None,
        duration_ms: float | None = None,
    ) -> dict[str, Any]:
        """Log an audit event."""
        user = get_audit_user(request)

        event = {
            "event_id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event_type": event_type,
            "user": user,
            "client_ip": get_client_ip(request),
            "method": request.method,
            "path": request.url.path,
            "query_params": dict(request.query_params),
            "response_status": response_status,
            "duration_ms": duration_ms,
            "details": details or {},
            "trace_id": request.headers.get("X-Trace-ID", str(uuid.uuid4())),
        }

        # Log as structured JSON
        self._logger.info(json.dumps(event))

        # Also write to file if configured
        if self.log_file:
            try:
                with open(self.log_file, "a") as f:
                    f.write(json.dumps(event) + "\n")
            except Exception:
                pass

        return event


# Global audit logger instance
_audit_logger: AuditLogger | None = None


def get_audit_logger() -> AuditLogger:
    """Get or create audit logger instance."""
    global _audit_logger
    if _audit_logger is None:
        _audit_logger = AuditLogger()
    return _audit_logger


def audit_log(
    event_type: str,
    details: dict[str, Any] | None = None,
) -> Callable:
    """Decorator for audit logging endpoints.

    Usage:
        @app.post("/workflows")
        @audit_log(AuditEventType.WORKFLOW_CREATE)
        async def create_workflow(request: Request):
            ...
    """

    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(request: Request, *args, **kwargs) -> Any:
            audit_logger = get_audit_logger()
            start_time = time.time()

            try:
                result = await func(request, *args, **kwargs)

                # Calculate duration
                duration_ms = (time.time() - start_time) * 1000

                # Log successful operation
                audit_logger.log(
                    event_type=event_type,
                    request=request,
                    response_status=200,
                    details=details,
                    duration_ms=duration_ms,
                )

                return result

            except Exception as e:
                # Calculate duration
                duration_ms = (time.time() - start_time) * 1000

                # Log error
                audit_logger.log(
                    event_type=AuditEventType.SYSTEM_ERROR,
                    request=request,
                    response_status=500,
                    details={
                        "original_event": event_type,
                        "error": str(e),
                        "error_type": type(e).__name__,
                    },
                    duration_ms=duration_ms,
                )
                raise

        return wrapper

    return decorator


class AuditMiddleware(BaseHTTPMiddleware):
    """Middleware for automatic audit logging of all requests.

    Usage:
        app.add_middleware(AuditMiddleware)
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        """Process request with audit logging."""
        audit_logger = get_audit_logger()
        start_time = time.time()

        # Generate trace ID if not present
        trace_id = request.headers.get("X-Trace-ID") or str(uuid.uuid4())

        # Process request
        try:
            response = await call_next(request)

            # Calculate duration
            duration_ms = (time.time() - start_time) * 1000

            # Log the request
            audit_logger.log(
                event_type=f"http.{request.method.lower()}",
                request=request,
                response_status=response.status_code,
                duration_ms=duration_ms,
            )

            # Add trace ID to response headers
            response.headers["X-Trace-ID"] = trace_id

            return response

        except Exception as e:
            # Calculate duration
            duration_ms = (time.time() - start_time) * 1000

            # Log error
            audit_logger.log(
                event_type=AuditEventType.SYSTEM_ERROR,
                request=request,
                response_status=500,
                details={
                    "error": str(e),
                    "error_type": type(e).__name__,
                },
                duration_ms=duration_ms,
            )
            raise
