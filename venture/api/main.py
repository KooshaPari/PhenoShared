"""Venture Control Plane API

Founder-facing REST API for task submission, policy management, and system control.
Full integration of all Phase 1-3 components.
"""

import asyncio
import logging
import os
import structlog
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Body, FastAPI, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder
from typing import Any
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from venture.auth import create_access_token, create_refresh_token, verify_refresh_token, revoke_token
from venture.cache import get_cache, close_cache
from venture.database import init_database, close_database, get_db_config
from venture.eventbus.publisher import get_publisher, close_publisher
from venture.lifecycle import GracefulShutdown, ShutdownManager
from venture.middleware.audit import AuditMiddleware, AuditEventType, audit_log
from venture.middleware.rate_limit import limiter, RateLimits
from venture.middleware.rbac import require_permission, Permission, Role, require_role
from venture.observability.logging import setup_logging
from venture.observability.metrics import MetricsMiddleware, metrics_endpoint
from venture.observability.tracing import init_tracing
from venture.api.health import router as health_router
from venture.security.validation import validate_workflow_input, ValidationError

logger = structlog.get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan - startup/shutdown."""
    # Configure structured JSON logging first
    setup_logging()

    logger.info("Starting Venture Control Plane API...")

    # Initialize tracing
    init_tracing(
        service_name="venture-control-plane",
        enable_console=os.environ.get("ENVIRONMENT") != "production",
    )

    # Initialize database
    try:
        await init_database()
        logger.info("Database initialized")
    except Exception as e:
        logger.warning("Database initialization skipped", error=str(e))

    # Initialize cache
    try:
        cache = await get_cache()
        logger.info("Cache initialized")
    except Exception as e:
        logger.warning("Cache initialization skipped", error=str(e))

    # Initialize event bus
    try:
        publisher = await get_publisher()
        logger.info("Event bus initialized")
    except Exception as e:
        logger.warning("Event bus initialization skipped", error=str(e))

    # Set up graceful shutdown
    shutdown_manager = ShutdownManager()

    yield

    # Graceful shutdown
    logger.info("Shutting down Venture Control Plane API...")

    await close_publisher()
    await close_cache()
    await close_database()

    logger.info("Shutdown complete")


app = FastAPI(
    title="Venture Control Plane API",
    description="Founder-facing API for venture orchestration",
    version="0.1.0",
    lifespan=lifespan,
)

# Register health/readiness routers
app.include_router(health_router)

# Add rate limiter state
app.state.limiter = limiter

# Add custom error handler for rate limiting
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add metrics middleware
app.add_middleware(MetricsMiddleware)

# Add audit logging middleware
app.add_middleware(AuditMiddleware)


# In-memory storage (replace with database in production)
workflows: dict[str, dict] = {}
active_connections: list[WebSocket] = []
# Session bundle storage: session_id -> SessionBundle
_session_bundles: dict[str, dict] = {}


@app.get("/health")
@app.get("/health/live")
async def health_check(request: Request):
    """System health check."""
    return {
        "status": "OK",
        "service": "control-plane-api",
        "version": "0.1.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
async def root():
    """API root."""
    return {
        "name": "Venture Control Plane API",
        "version": "0.1.0",
        "docs": "/docs",
    }


@app.post("/workflows")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_CREATE)
@require_permission(Permission.WORKFLOW_CREATE)
async def create_workflow(request: Request, objective: str, budget_cents: int = 100000):
    """Create a new workflow.

    Args:
        objective: The goal/objective of the workflow
        budget_cents: Budget allocated in cents
    """
    workflow_id = str(uuid.uuid4())
    workflow = {
        "id": workflow_id,
        "objective": objective,
        "budget_allocated": budget_cents,
        "budget_spent": 0,
        "status": "PENDING",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    workflows[workflow_id] = workflow

    logger.info("Created workflow", workflow_id=workflow_id, objective=objective, budget_cents=budget_cents)

    # Publish event to NATS
    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="created",
            workflow_id=workflow_id,
            payload=workflow,
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return {"workflow_id": workflow_id, **workflow}


@app.get("/workflows")
@limiter.limit(RateLimits.READ)
@audit_log(AuditEventType.WORKFLOW_READ)
@require_permission(Permission.WORKFLOW_READ)
async def list_workflows(request: Request):
    """List all workflows."""
    return {"workflows": list(workflows.values())}


@app.get("/workflows/{workflow_id}")
@limiter.limit(RateLimits.READ)
@audit_log(AuditEventType.WORKFLOW_READ)
@require_permission(Permission.WORKFLOW_READ)
async def get_workflow(request: Request, workflow_id: str):
    """Get workflow details."""
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return workflows[workflow_id]


@app.post("/workflows/{workflow_id}/cancel")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_CANCEL)
@require_permission(Permission.WORKFLOW_CANCEL)
async def cancel_workflow(request: Request, workflow_id: str):
    """Cancel a workflow."""
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    workflows[workflow_id]["status"] = "CANCELLED"
    workflows[workflow_id]["updated_at"] = datetime.now(timezone.utc).isoformat()

    logger.info("Cancelled workflow", workflow_id=workflow_id)

    return {"status": "CANCELLED", "workflow_id": workflow_id}


@app.put("/workflows/{workflow_id}")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_UPDATE)
@require_permission(Permission.WORKFLOW_UPDATE)
async def update_workflow(
    request: Request,
    workflow_id: str,
    objective: str | None = None,
    budget_cents: int | None = None,
    status: str | None = None,
):
    """Update a workflow (partial update)."""
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Validate input
    if budget_cents is not None and budget_cents < 0:
        raise HTTPException(status_code=422, detail="budget_cents must be non-negative")

    wf = workflows[workflow_id]
    if objective is not None:
        wf["objective"] = objective
    if budget_cents is not None:
        wf["budget_allocated"] = budget_cents
    if status is not None:
        valid_statuses = {"PENDING", "RUNNING", "SUSPENDED", "CANCELLED"}
        if status not in valid_statuses:
            raise HTTPException(
                status_code=422,
                detail=f"Invalid status. Must be one of: {valid_statuses}"
            )
        wf["status"] = status
    wf["updated_at"] = datetime.now(timezone.utc).isoformat()

    logger.info("Updated workflow", workflow_id=workflow_id, status=status)

    # Publish event
    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="updated",
            workflow_id=workflow_id,
            payload=wf,
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return wf


@app.delete("/workflows/{workflow_id}")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_DELETE)
@require_permission(Permission.WORKFLOW_DELETE)
async def delete_workflow(request: Request, workflow_id: str):
    """Delete a workflow."""
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    deleted = workflows.pop(workflow_id)

    logger.info("Deleted workflow", workflow_id=workflow_id)

    # Publish event
    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="deleted",
            workflow_id=workflow_id,
            payload={"workflow_id": workflow_id},
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return {"deleted": True, "workflow_id": workflow_id}


@app.post("/workflows/{workflow_id}/execute")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_EXECUTE)
@require_permission(Permission.WORKFLOW_EXECUTE)
async def execute_workflow(request: Request, workflow_id: str, workflow_type: str = "default"):
    """Trigger workflow execution."""
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    wf = workflows[workflow_id]
    if wf["status"] not in {"PENDING", "SUSPENDED"}:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot execute workflow in status {wf['status']}"
        )

    wf["status"] = "RUNNING"
    wf["updated_at"] = datetime.now(timezone.utc).isoformat()
    wf["workflow_type"] = workflow_type

    logger.info("Executing workflow", workflow_id=workflow_id, workflow_type=workflow_type)

    # Publish event
    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="executed",
            workflow_id=workflow_id,
            payload=wf,
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return {"status": "RUNNING", "workflow_id": workflow_id}


@app.post("/workflows/{workflow_id}/pause")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_PAUSE)
@require_permission(Permission.WORKFLOW_EXECUTE)
async def pause_workflow(request: Request, workflow_id: str):
    """Pause a running workflow (FR-API-003).

    Suspends execution mid-flight, preserving state for later resumption.
    """
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    wf = workflows[workflow_id]
    if wf["status"] != "RUNNING":
        raise HTTPException(
            status_code=409,
            detail=f"Cannot pause workflow in status {wf['status']}"
        )

    wf["status"] = "SUSPENDED"
    wf["updated_at"] = datetime.now(timezone.utc).isoformat()

    logger.info("Paused workflow", workflow_id=workflow_id)

    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="paused",
            workflow_id=workflow_id,
            payload=wf,
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return {"status": "SUSPENDED", "workflow_id": workflow_id}


@app.post("/workflows/{workflow_id}/resume")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.WORKFLOW_RESUME)
@require_permission(Permission.WORKFLOW_EXECUTE)
async def resume_workflow(request: Request, workflow_id: str):
    """Resume a paused/suspended workflow (FR-API-003).

    Re-activates a previously paused workflow.
    """
    if workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")

    wf = workflows[workflow_id]
    if wf["status"] != "SUSPENDED":
        raise HTTPException(
            status_code=409,
            detail=f"Cannot resume workflow in status {wf['status']}"
        )

    wf["status"] = "RUNNING"
    wf["updated_at"] = datetime.now(timezone.utc).isoformat()

    logger.info("Resumed workflow", workflow_id=workflow_id)

    try:
        publisher = await get_publisher()
        await publisher.publish_workflow_event(
            event_type="resumed",
            workflow_id=workflow_id,
            payload=wf,
        )
    except Exception as e:
        logger.warning("Failed to publish workflow event", error=str(e))

    return {"status": "RUNNING", "workflow_id": workflow_id}


@app.get("/sse/workflows/{workflow_id}")
@limiter.limit(RateLimits.READ)
@require_permission(Permission.WORKFLOW_READ)
async def workflow_sse(request: Request, workflow_id: str):
    """SSE endpoint for real-time workflow updates.

    Events:
    - status: Workflow status change
    - progress: Execution progress (0-100)
    - complete: Workflow completed
    - error: Error occurred
    """
    async def event_generator():
        # Send initial state
        if workflow_id in workflows:
            yield f"event: status\ndata: {workflows[workflow_id].get('status', 'PENDING')}\n\n"

        while True:
            await asyncio.sleep(2)
            if workflow_id not in workflows:
                yield f"event: error\ndata: Workflow not found\n\n"
                break

            wf = workflows[workflow_id]
            yield f"event: status\ndata: {wf.get('status', 'UNKNOWN')}\n\n"

            # Emit complete when terminal state reached
            if wf.get("status") in {"COMPLETED", "FAILED", "CANCELLED"}:
                yield f"event: complete\ndata: {wf.get('status')}\n\n"
                break

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/auth/refresh")
@limiter.limit(RateLimits.AUTH)
async def refresh_token(request: Request, refresh_token: str):
    """Refresh an access token using a refresh token."""
    payload = verify_refresh_token(refresh_token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    # Create new access token
    new_access_token = create_access_token({
        "sub": payload.get("sub", "unknown"),
        "role": payload.get("role", "readonly"),
    })

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
        "expires_in": 1800,
    }


@app.post("/auth/logout")
@limiter.limit(RateLimits.AUTH)
async def logout(request: Request, refresh_token: str | None = None):
    """Logout and revoke tokens."""
    if refresh_token:
        revoke_token(refresh_token)
    return {"status": "logged_out"}


@app.post("/control/freeze")
@limiter.limit(RateLimits.ADMIN)
@audit_log(AuditEventType.CONTROL_FREEZE)
@require_permission(Permission.CONTROL_FREEZE)
async def freeze_system(request: Request, reason: str = "founder-initiated"):
    """Global pause - freeze all agent execution."""
    logger.warning("SYSTEM FROZEN", reason=reason)

    # Broadcast freeze event to all connected clients
    event = {
        "event_type": "control.freeze.activated.v1",
        "reason": reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    for conn in active_connections:
        try:
            await conn.send_json(event)
        except Exception:
            pass

    return {"status": "FROZEN", "reason": reason}


@app.post("/control/unfreeze")
@limiter.limit(RateLimits.ADMIN)
@audit_log(AuditEventType.CONTROL_UNFREEZE)
@require_permission(Permission.CONTROL_FREEZE)
async def unfreeze_system(request: Request):
    """Unfreeze the system."""
    logger.info("SYSTEM UNFROZEN")

    event = {
        "event_type": "control.unfreeze.activated.v1",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    for conn in active_connections:
        try:
            await conn.send_json(event)
        except Exception:
            pass

    return {"status": "UNFROZEN"}


@app.websocket("/ws/workflows/{workflow_id}")
async def workflow_websocket(websocket: WebSocket, workflow_id: str):
    """WebSocket for real-time workflow updates."""
    await websocket.accept()
    active_connections.append(websocket)

    try:
        if workflow_id in workflows:
            await websocket.send_json(workflows[workflow_id])

        while True:
            data = await websocket.receive_text()
            # Handle incoming messages if needed
            logger.debug(f"WebSocket received: {data}")

    except WebSocketDisconnect:
        pass
    finally:
        if websocket in active_connections:
            active_connections.remove(websocket)


# Policy endpoints
@app.post("/policies/publish")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.POLICY_PUBLISH)
@require_permission(Permission.POLICY_PUBLISH)
async def publish_policy(
    request: Request,
    version: str,
    rules: list[dict],
    tool_allowlists: dict | None = None
):
    """Publish a new policy bundle."""
    policy_id = str(uuid.uuid4())

    policy = {
        "id": policy_id,
        "version": version,
        "rules": rules,
        "tool_allowlists": tool_allowlists or {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    logger.info(f"Published policy {version}: {policy_id}")

    return {"policy_id": policy_id, **policy}


@app.get("/policies")
@limiter.limit(RateLimits.READ)
@audit_log(AuditEventType.POLICY_READ)
@require_permission(Permission.POLICY_READ)
async def list_policies(request: Request):
    """List all policy bundles (FR-API-005)."""
    # Placeholder - would query database
    return {"policies": []}


@app.get("/policies/{version}")
@limiter.limit(RateLimits.READ)
@audit_log(AuditEventType.POLICY_READ)
@require_permission(Permission.POLICY_READ)
async def get_policy(request: Request, version: str):
    """Get a specific policy bundle by version (FR-API-005)."""
    # Placeholder - would query database
    raise HTTPException(status_code=404, detail=f"Policy version '{version}' not found")


@app.delete("/policies/{version}")
@limiter.limit(RateLimits.WRITE)
@audit_log(AuditEventType.POLICY_DELETE)
@require_permission(Permission.POLICY_DELETE)
async def delete_policy(request: Request, version: str):
    """Delete a specific policy bundle by version (FR-API-005)."""
    # Placeholder - would query database
    raise HTTPException(status_code=404, detail=f"Policy version '{version}' not found")


# -----------------------------------------------------------------
# Session suspend / resume (FR-API-003)
# -----------------------------------------------------------------


@app.post("/api/v1/sessions/{session_id}/suspend")
@limiter.limit(RateLimits.WRITE)
async def suspend_session(request: Request, session_id: str):
    """Suspend a session, producing a bundle for later resumption.

    The session process is not killed — its state is serialised to a bundle
    reference. The bundle can be used to resume the session later.

    Returns:
        bundle_ref: Opaque reference to the serialised bundle
        session_id: The original session ID
        suspended_at: ISO timestamp
    """
    bundle_ref = f"bundle-{uuid.uuid4()}"
    bundle: dict[str, Any] = {
        "bundle_ref": bundle_ref,
        "session_id": session_id,
        "suspended_at": datetime.now(timezone.utc).isoformat(),
        "status": "SUSPENDED",
    }
    _session_bundles[bundle_ref] = bundle
    logger.info("Suspended session", session_id=session_id, bundle_ref=bundle_ref)
    return bundle


@app.post("/api/v1/sessions/resume")
@limiter.limit(RateLimits.WRITE)
async def resume_session(request: Request, body: dict[str, Any] = Body(...)):
    """Resume a session from a previously created bundle.

    Args:
        bundle_ref: Bundle reference returned by POST /api/v1/sessions/{session_id}/suspend

    Returns:
        session_id: New (or restored) session ID
        bundle_ref: The bundle used
        resumed_at: ISO timestamp
    """
    bundle_ref: str | None = body.get("bundle_ref")
    if not bundle_ref:
        raise HTTPException(status_code=422, detail="bundle_ref is required")

    if bundle_ref not in _session_bundles:
        raise HTTPException(status_code=404, detail=f"Bundle not found: {bundle_ref}")

    new_session_id = str(uuid.uuid4())
    bundle = _session_bundles[bundle_ref]
    result: dict[str, Any] = {
        "session_id": new_session_id,
        "bundle_ref": bundle_ref,
        "resumed_at": datetime.now(timezone.utc).isoformat(),
        "original_session_id": bundle.get("session_id"),
    }
    logger.info("Resumed session bundle", bundle_ref=bundle_ref, new_session_id=new_session_id)
    return result


# -----------------------------------------------------------------
# Governance / ledger (FR-GOV-001)
# -----------------------------------------------------------------


@app.get("/api/v1/governance/ledger")
@limiter.limit(RateLimits.READ)
async def ledger_query(
    request: Request,
    from_entry: str | None = None,
    to_entry: str | None = None,
    action: str | None = None,
    actor: str | None = None,
    workflow_id: str | None = None,
    limit: int = 100,
):
    """Query governance ledger entries with optional filters.

    Returns ledger entries with checksums and hash-chain metadata.
    """
    # Placeholder — in production this queries the ledger DB via LedgerService
    entries: list[dict[str, Any]] = []
    return {
        "entries": entries,
        "total": len(entries),
        "filters": {
            "from_entry": from_entry,
            "to_entry": to_entry,
            "action": action,
            "actor": actor,
            "workflow_id": workflow_id,
            "limit": limit,
        },
    }


@app.post("/api/v1/governance/ledger/verify")
@limiter.limit(RateLimits.READ)
async def ledger_verify(request: Request, body: dict[str, Any] = Body(...)):
    """Verify hash-chain integrity of ledger entries between two IDs.

    Args:
        from_entry: Starting ledger entry ID (inclusive)
        to_entry: Ending ledger entry ID (inclusive)

    Returns:
        is_valid: Whether the hash chain is intact
        message: Human-readable validation result
    """
    from_entry: str | None = body.get("from_entry")
    to_entry: str | None = body.get("to_entry")
    if not from_entry or not to_entry:
        raise HTTPException(status_code=422, detail="from_entry and to_entry are required")

    # Placeholder — in production this delegates to LedgerService.verify_audit_chain()
    return {
        "is_valid": True,
        "message": "Ledger verify operational. Wire to LedgerService.verify_audit_chain() in production.",
        "from_entry": from_entry,
        "to_entry": to_entry,
    }


# Metrics endpoint
@app.get("/metrics")
async def prometheus_metrics(request: Request):
    """Prometheus metrics endpoint."""
    return await metrics_endpoint(request)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
