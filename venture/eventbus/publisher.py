"""Venture Platform - Event Publisher

NATS JetStream event publishing with retry and delivery guarantees.
"""

import asyncio
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any

import nats

from venture.eventbus.schema import EventEnvelopeV1

logger = logging.getLogger(__name__)


class EventPublisher:
    """NATS JetStream event publisher.

    Publishes events with delivery guarantees and automatic retry.

    Usage:
        publisher = EventPublisher()
        await publisher.connect()

        # Publish an event
        await publisher.publish(
            subject="workflows.events",
            event_type="workflow.created",
            payload={"workflow_id": "wf-123"},
            workflow_id="wf-123",
        )

        await publisher.disconnect()
    """

    def __init__(
        self,
        nats_url: str | None = None,
        max_retries: int = 3,
        retry_delay: float = 1.0,
    ):
        self.nats_url = nats_url or os.environ.get("NATS_URL", "nats://localhost:4222")
        self.max_retries = max_retries
        self.retry_delay = retry_delay
        self._client: nats.NATS | None = None
        self._js: nats.JetStreamContext | None = None

    async def connect(self) -> None:
        """Connect to NATS server."""
        if self._client is not None:
            return

        logger.info(f"Connecting to NATS at {self.nats_url}")
        self._client = await nats.connect(self.nats_url)
        self._js = self._client.jetstream()

        # Ensure streams exist
        await self._ensure_streams()
        logger.info("Connected to NATS JetStream")

    async def _ensure_streams(self) -> None:
        """Create required streams if they don't exist."""
        if self._js is None:
            return

        try:
            # Events stream
            await self._js.add_stream(
                name="events",
                subjects=["events.*"],
                retention="limits",
                max_bytes=10_000_000_000,  # 10GB
                max_age=7 * 24 * 3600,  # 7 days
                storage="file",
                replicas=1,
            )
        except Exception as e:
            if "stream name already exists" not in str(e).lower():
                logger.warning(f"Could not create events stream: {e}")

        try:
            # Tasks stream
            await self._js.add_stream(
                name="tasks",
                subjects=["tasks.*"],
                retention="limits",
                max_bytes=5_000_000_000,  # 5GB
                max_age=3 * 24 * 3600,  # 3 days
                storage="file",
                replicas=1,
            )
        except Exception as e:
            if "stream name already exists" not in str(e).lower():
                logger.warning(f"Could not create tasks stream: {e}")

    async def disconnect(self) -> None:
        """Disconnect from NATS."""
        if self._client is not None:
            await self._client.close()
            self._client = None
            self._js = None
            logger.info("Disconnected from NATS")

    async def publish_event(
        self,
        tenant_id: str,
        domain: str,
        entity: str,
        action: str,
        payload: dict[str, Any],
        workflow_id: str | None = None,
        task_id: str | None = None,
        trace_id: str | None = None,
        policy_bundle_id: str | None = None,
        idempotency_key: str | None = None,
    ) -> str:
        """Publish an event to NATS JetStream using multi-tenant subject pattern.

        Subject pattern: VENTURE.{tenant_id}.{domain}.{entity}.{action}

        Args:
            tenant_id: Tenant identifier for multi-tenant isolation
            domain: Event domain (e.g., "workflow", "task", "policy")
            entity: Entity type (e.g., "workflow", "task", "artifact")
            action: Action performed (e.g., "created", "updated", "deleted")
            payload: Event payload data
            workflow_id: Optional workflow ID
            task_id: Optional task ID
            trace_id: Optional trace ID for distributed tracing
            policy_bundle_id: Optional policy bundle ID
            idempotency_key: Optional idempotency key for deduplication

        Returns:
            Event ID

        Raises:
            RuntimeError: If not connected to NATS
        """
        subject = f"VENTURE.{tenant_id}.{domain}.{entity}.{action}"
        event_type = f"{domain}.{entity}.{action}"
        return await self.publish(
            subject=subject,
            event_type=event_type,
            payload=payload,
            workflow_id=workflow_id,
            task_id=task_id,
            trace_id=trace_id,
            policy_bundle_id=policy_bundle_id,
            idempotency_key=idempotency_key,
        )

    async def publish(
        self,
        subject: str,
        event_type: str,
        payload: dict[str, Any],
        workflow_id: str | None = None,
        task_id: str | None = None,
        trace_id: str | None = None,
        policy_bundle_id: str | None = None,
        idempotency_key: str | None = None,
    ) -> str:
        """Publish an event to NATS JetStream.

        Args:
            subject: NATS subject (e.g., "events.workflow.created")
            event_type: Event type identifier
            payload: Event payload data
            workflow_id: Optional workflow ID
            task_id: Optional task ID
            trace_id: Optional trace ID for distributed tracing
            policy_bundle_id: Optional policy bundle ID
            idempotency_key: Optional idempotency key for deduplication

        Returns:
            Event ID

        Raises:
            RuntimeError: If not connected to NATS
        """
        if self._js is None:
            raise RuntimeError("Not connected to NATS. Call connect() first.")

        event_id = str(uuid.uuid4())
        trace_id = trace_id or str(uuid.uuid4())

        envelope = EventEnvelopeV1(
            event_id=event_id,
            event_type=event_type,
            trace_id=trace_id,
            workflow_id=workflow_id,
            task_id=task_id,
            policy_bundle_id=policy_bundle_id,
            payload=payload,
        )

        # Retry logic for delivery guarantees
        for attempt in range(self.max_retries):
            try:
                await self._js.publish(
                    subject=subject,
                    payload=json.dumps(envelope.model_dump()).encode(),
                    headers={
                        "event_id": event_id,
                        "event_type": event_type,
                        "trace_id": trace_id,
                    },
                )
                logger.debug(f"Published event {event_id} to {subject}")
                return event_id

            except Exception as e:
                logger.warning(
                    f"Publish attempt {attempt + 1}/{self.max_retries} failed: {e}"
                )
                if attempt < self.max_retries - 1:
                    await asyncio.sleep(self.retry_delay * (attempt + 1))
                else:
                    raise

    async def publish_workflow_event(
        self,
        event_type: str,
        workflow_id: str,
        payload: dict[str, Any],
        **kwargs
    ) -> str:
        """Publish a workflow event (convenience method)."""
        return await self.publish(
            subject=f"events.workflow.{event_type}",
            event_type=f"workflow.{event_type}",
            workflow_id=workflow_id,
            payload=payload,
            **kwargs
        )

    async def publish_task_event(
        self,
        event_type: str,
        task_id: str,
        workflow_id: str | None = None,
        payload: dict[str, Any] | None = None,
        **kwargs
    ) -> str:
        """Publish a task event (convenience method)."""
        return await self.publish(
            subject=f"events.task.{event_type}",
            event_type=f"task.{event_type}",
            task_id=task_id,
            workflow_id=workflow_id,
            payload=payload or {},
            **kwargs
        )

    async def publish_canonical_event(
        self,
        entity: str,
        action: str,
        version: str | None = "v1",
        payload: dict[str, Any] | None = None,
        **kwargs
    ) -> str:
        """Publish an event using the canonical NATS subject naming convention.

        Subject format: events.<entity>.<action>.<version>

        Args:
            entity: Entity type (e.g., "workflow", "task", "policy")
            action: Action/verb (e.g., "created", "updated", "deleted")
            version: Schema version suffix (default "v1")
            payload: Event payload data
            **kwargs: Additional fields forwarded to publish()

        Returns:
            Event ID

        Example:
            await publisher.publish_canonical_event(
                entity="workflow",
                action="executed",
                version="v1",
                payload={"workflow_id": "wf-123"},
            )
            # Publishes to subject: events.workflow.executed.v1
        """
        subject = f"events.{entity}.{action}.{version}" if version else f"events.{entity}.{action}"
        event_type = f"{entity}.{action}.{version}" if version else f"{entity}.{action}"
        return await self.publish(
            subject=subject,
            event_type=event_type,
            payload=payload or {},
            **kwargs
        )

    async def health_check(self) -> bool:
        """Check if connected to NATS."""
        return self._client is not None and self._client.is_connected


# Global publisher instance
_publisher: EventPublisher | None = None


async def get_publisher() -> EventPublisher:
    """Get or create the global event publisher."""
    global _publisher
    if _publisher is None:
        _publisher = EventPublisher()
        await _publisher.connect()
    return _publisher


async def close_publisher() -> None:
    """Close the global event publisher."""
    global _publisher
    if _publisher is not None:
        await _publisher.disconnect()
        _publisher = None
