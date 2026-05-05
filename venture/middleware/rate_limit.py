"""Venture Platform - Rate Limiting Middleware

Rate limiting using slowapi.
Implements FR-SEC-001: per-IP and per-user rate limits with configurable thresholds.
"""

import os
from functools import wraps
from typing import Callable

from fastapi import Request, Response
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address


def get_rate_limit_key(request: Request) -> str:
    """Get rate limit key from request.

    Uses API key if present (for service-to-service auth),
    falls back to JWT subject for authenticated users,
    then to IP address.
    """
    # 1. API key (service-to-service)
    api_key = request.headers.get("X-API-Key")
    if api_key:
        return f"api_key:{api_key[:16]}"

    # 2. JWT Bearer token (authenticated user)
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        # Use the token hash as key (safe, stable)
        token = auth[7:]
        if token:
            return f"bearer:{hash(token) & 0xFFFFFFFFFFFFFFFF}"

    # 3. IP address (anonymous)
    return get_remote_address(request)


# Create limiter instance
# storage_uri: Redis if REDIS_URL is set, else in-memory (dev)
_limiter: Limiter | None = None


def get_limiter() -> Limiter:
    """Get or create the Limiter instance (lazy init for testability)."""
    global _limiter
    if _limiter is None:
        storage = os.environ.get("REDIS_URL")
        _limiter = Limiter(
            key_func=get_rate_limit_key,
            default_limits=["100/minute"],
            storage_uri=storage,
        )
    return _limiter


limiter = get_limiter()


def rate_limit(limit: str) -> Callable:
    """Decorator for rate limiting endpoints.

    Wraps slowapi's limit() decorator for use with async FastAPI handlers.
    Raises RateLimitExceeded with a descriptive message on limit breach.

    Usage:
        @app.get("/workflows")
        @rate_limit("100/minute")
        async def list_workflows(request: Request):
            ...

    Args:
        limit: Rate limit string, e.g. "10/minute", "100/hour", "5/second"
    """
    # Delegate to the underlying slowapi limit decorator
    return limiter.limit(limit)


class RateLimitMiddleware:
    """Rate limiting middleware for FastAPI.

    FR-SEC-001: Validates that the limiter is attached to app state
    so slowapi's exception handler can reach it.

    Usage:
        app.add_middleware(RateLimitMiddleware)
        app.state.limiter = limiter
    """

    def __init__(self, app):
        self.app = app
        self.limiter = limiter

    async def __call__(self, scope, receive, send):
        """ASGI middleware call - attaches limiter to app state."""
        # Attach limiter to app state so slowapi can find it
        app = scope.get("app")
        if app is not None and not hasattr(app.state, "limiter"):
            app.state.limiter = self.limiter
        await self.app(scope, receive, send)


# Rate limit presets (FR-SEC-001: configurable thresholds)
class RateLimits:
    """Rate limit presets for different endpoint types.

    Tune these to match your SLA targets (FR-PERF-001).
    """

    # Auth endpoints - strict limits (credential-related attacks)
    AUTH = "5/minute"

    # Write operations (workflow/policy mutations)
    WRITE = "30/minute"

    # Read operations (safe, higher throughput)
    READ = "100/minute"

    # Health/readiness checks - effectively unlimited
    HEALTH = "99999/minute"

    # Admin operations (sensitive, low frequency expected)
    ADMIN = "10/minute"

    # Burst allowance for short spikes
    BURST = "5/second"

    # SSE streams (keepalive pings ~2s apart)
    SSE = "30/minute"

    # Per-IP defaults
    IP_DEFAULT = "60/minute"
    IP_STRICT = "10/minute"
    IP_BURST = "10/second"
