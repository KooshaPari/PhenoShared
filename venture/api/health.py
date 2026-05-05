"""Venture Platform - Health Check Endpoints

Comprehensive health checks for all system components.
"""

import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Request

from venture.database import get_db_config
from venture.eventbus.publisher import get_publisher

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/health", tags=["health"])


@dataclass
class ComponentHealth:
    """Health status of a single component."""

    name: str
    healthy: bool
    latency_ms: float | None = None
    message: str | None = None
    details: dict[str, Any] | None = None


@dataclass
class HealthStatus:
    """Overall system health status."""

    status: str  # "healthy", "degraded", "unhealthy"
    timestamp: str
    components: dict[str, ComponentHealth]
    total_latency_ms: float | None = None


async def check_database() -> ComponentHealth:
    """Check database connectivity."""
    import time
    start = time.perf_counter()

    try:
        db = get_db_config()
        healthy = await db.health_check()
        latency = (time.perf_counter() - start) * 1000

        return ComponentHealth(
            name="database",
            healthy=healthy,
            latency_ms=round(latency, 2),
            message="OK" if healthy else "Connection failed",
            details=db.get_pool_status() if healthy else None,
        )
    except Exception as e:
        latency = (time.perf_counter() - start) * 1000
        return ComponentHealth(
            name="database",
            healthy=False,
            latency_ms=round(latency, 2),
            message=str(e),
        )


async def check_nats() -> ComponentHealth:
    """Check NATS connectivity."""
    import time
    start = time.perf_counter()

    try:
        publisher = await get_publisher()
        healthy = await publisher.health_check()
        latency = (time.perf_counter() - start) * 1000

        return ComponentHealth(
            name="nats",
            healthy=healthy,
            latency_ms=round(latency, 2),
            message="OK" if healthy else "Not connected",
        )
    except Exception as e:
        latency = (time.perf_counter() - start) * 1000
        return ComponentHealth(
            name="nats",
            healthy=False,
            latency_ms=round(latency, 2),
            message=str(e),
        )


async def check_redis() -> ComponentHealth:
    """Check Redis connectivity."""
    import time
    try:
        import redis.asyncio as redis
    except ImportError:
        return ComponentHealth(
            name="redis",
            healthy=False,
            message="Redis client not installed",
        )

    start = time.perf_counter()

    try:
        import os
        redis_url = os.environ.get("REDIS_URL", "redis://localhost:6379")
        client = redis.from_url(redis_url)
        await client.ping()
        await client.close()

        latency = (time.perf_counter() - start) * 1000
        return ComponentHealth(
            name="redis",
            healthy=True,
            latency_ms=round(latency, 2),
            message="OK",
        )
    except Exception as e:
        latency = (time.perf_counter() - start) * 1000
        return ComponentHealth(
            name="redis",
            healthy=False,
            latency_ms=round(latency, 2),
            message=str(e),
        )


@router.get("/live", summary="Liveness probe")
async def liveness():
    """Basic liveness check - is the app running?"""
    return {
        "status": "alive",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/ready", summary="Readiness probe")
async def readiness(request: Request):
    """Readiness check - is the app ready to serve traffic?"""
    # Check critical components
    checks = await asyncio.gather(
        check_database(),
        check_nats(),
        return_exceptions=True,
    )

    # Filter failed checks
    failed = [c for c in checks if isinstance(c, Exception) or not c.healthy]

    if failed:
        # Not ready
        return {
            "status": "not_ready",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "failed_checks": len(failed),
        }

    return {
        "status": "ready",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("", summary="Full health check")
async def health_check(request: Request):
    """Full health check of all system components."""
    import time
    start = time.perf_counter()

    # Run all checks in parallel
    db_check = asyncio.create_task(check_database())
    nats_check = asyncio.create_task(check_nats())
    redis_check = asyncio.create_task(check_redis())

    db_health = await db_check
    nats_health = await nats_check
    redis_health = await redis_check

    # Build component dict
    components = {
        db_health.name: db_health,
        nats_health.name: nats_health,
        redis_health.name: redis_health,
    }

    # Determine overall status
    all_healthy = all(c.healthy for c in components.values())
    any_healthy = any(c.healthy for c in components.values())
    total_latency = (time.perf_counter() - start) * 1000

    if all_healthy:
        status = "healthy"
    elif any_healthy:
        status = "degraded"
    else:
        status = "unhealthy"

    return {
        "status": status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "components": {
            name: {
                "healthy": c.healthy,
                "latency_ms": c.latency_ms,
                "message": c.message,
                "details": c.details,
            }
            for name, c in components.items()
        },
        "total_latency_ms": round(total_latency, 2),
    }


@router.get("/details", summary="Detailed component status")
async def health_details(request: Request):
    """Get detailed status of each component."""
    checks = await asyncio.gather(
        check_database(),
        check_nats(),
        check_redis(),
    )

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "components": {
            c.name: c for c in checks
        },
    }
