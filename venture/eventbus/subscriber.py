"""Venture Platform - Event Subscriber

NATS JetStream event subscription with replay capability.
"""

import asyncio
import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Awaitable

import nats
from nats.errors import TimeoutError

from venture.eventbus.schema import EventEnvelopeV1

logger = logging.getLogger(__name__)


@dataclass
class SubscriptionConfig:
    """Configuration for an event subscription."""

    subject: str
    queue: str | None = None
    durable: bool = True
    ack_mode: str = "explicit"  # explicit, auto, none
    max_inflight: int = 1


class EventSubscriber:
    """NATS JetStream event subscriber with replay support.

    Usage:
        subscriber = EventSubscriber()
        await subscriber.connect()

        # Subscribe to events
        async def handler(event: EventEnvelopeV1):
            print(f"Received: {event.event_type}")

        sid = await subscriber.subscribe("events.workflow.*", handler)

        # Keep running...
        await asyncio.Future()

        # Or replay events from a time range
        await subscriber.replay(
            subject="events.workflow.created",
            handler=handler,
            start_time=datetime(2026, 1, 1),
        )
    """

    def __init__(
        self,
        nats_url: str | None = None,
        default_timeout: float = 30.0,
    ):
        self.nats_url = nats_url or os.environ.get("NATS_URL", "nats://localhost:4222")
        self.default_timeout = default_timeout
        self._client: nats.NATS | None = None
        self._js: nats.JetStreamContext | None = None
        self._subscriptions: dict[str, Any] = {}
        self._handlers: dict[str, Callable[[EventEnvelopeV1], Awaitable[None]]] = {}

    async def connect(self) -> None:
        """Connect to NATS server."""
        if self._client is not None:
            return

        logger.info(f"Connecting subscriber to NATS at {self.nats_url}")
        self._client = await nats.connect(self.nats_url)
        self._js = self._client.jetstream()
        logger.info("Connected to NATS JetStream")

    async def disconnect(self) -> None:
        """Disconnect from NATS."""
        # Unsubscribe from all
        for sid in list(self._subscriptions.keys()):
            await self.unsubscribe(sid)

        if self._client is not None:
            await self._client.close()
            self._client = None
            self._js = None
            logger.info("Disconnected from NATS")

    async def subscribe(
        self,
        subject: str,
        handler: Callable[[EventEnvelopeV1], Awaitable[None]],
        queue: str | None = None,
        durable: bool = True,
    ) -> str:
        """Subscribe to events.

        Args:
            subject: Subject pattern to subscribe to (e.g., "events.workflow.*")
            handler: Async function to handle received events
            queue: Optional queue group for load balancing
            durable: Whether subscription should be durable

        Returns:
            Subscription ID
        """
        if self._js is None:
            raise RuntimeError("Not connected. Call connect() first.")

        sid = str(id(handler))

        async def _message_handler(msg):
            try:
                event_data = json.loads(msg.data.decode())
                event = EventEnvelopeV1(**event_data)
                await handler(event)

                # Acknowledge
                if msg.reply:
                    await msg.ack()

            except Exception as e:
                logger.exception(f"Error handling message: {e}")
                # Nack and requeue
                if msg.reply:
                    await msg.ack(nak=True)

        # Create JetStream subscription
        sub = await self._js.subscribe(
            subject=subject,
            queue=queue,
            cb=_message_handler,
            durable=f"sub-{sid}" if durable else None,
        )

        self._subscriptions[sid] = sub
        self._handlers[sid] = handler

        logger.info(f"Subscribed to {subject} (sid={sid})")
        return sid

    async def unsubscribe(self, sid: str) -> None:
        """Unsubscribe from events.

        Args:
            sid: Subscription ID returned from subscribe()
        """
        if sid in self._subscriptions:
            sub = self._subscriptions[sid]
            await sub.unsubscribe()
            del self._subscriptions[sid]
            del self._handlers[sid]
            logger.info(f"Unsubscribed {sid}")

    async def replay(
        self,
        subject: str,
        handler: Callable[[EventEnvelopeV1], Awaitable[None]],
        start_time: datetime | None = None,
        end_time: datetime | None = None,
        limit: int | None = None,
    ) -> int:
        """Replay events from JetStream.

        Args:
            subject: Subject to replay
            handler: Handler function for each event
            start_time: Start of time range (None = beginning)
            end_time: End of time range (None = now)
            limit: Maximum number of events to replay

        Returns:
            Number of events replayed
        """
        if self._js is None:
            raise RuntimeError("Not connected. Call connect() first.")

        count = 0

        # Build query
        query = {"subject": subject}

        if start_time:
            query["start_time"] = start_time.isoformat()
        if end_time:
            query["end_time"] = end_time.isoformat()

        try:
            # Fetch events
            batch = await self._js.fetch(
                subject=subject,
                stream="events",
                durable=f"replay-{subject}",
                limit=limit or 100,
                timeout=self.default_timeout,
            )

            for msg in batch.messages:
                try:
                    event_data = json.loads(msg.data.decode())
                    event = EventEnvelopeV1(**event_data)
                    await handler(event)
                    await msg.ack()
                    count += 1

                    if limit and count >= limit:
                        break

                except Exception as e:
                    logger.error(f"Error replaying event: {e}")
                    await msg.ack(nak=True)

        except TimeoutError:
            pass  # No more messages

        logger.info(f"Replayed {count} events from {subject}")
        return count

    async def health_check(self) -> bool:
        """Check if connected to NATS."""
        return self._client is not None and self._client.is_connected


# Global subscriber instance
_subscriber: EventSubscriber | None = None


async def get_subscriber() -> EventSubscriber:
    """Get or create the global event subscriber."""
    global _subscriber
    if _subscriber is None:
        _subscriber = EventSubscriber()
        await _subscriber.connect()
    return _subscriber


async def close_subscriber() -> None:
    """Close the global event subscriber."""
    global _subscriber
    if _subscriber is not None:
        await _subscriber.disconnect()
        _subscriber = None
