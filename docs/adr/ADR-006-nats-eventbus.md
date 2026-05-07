# ADR-006: NATS for Event Bus

**Status:** Accepted
**Date:** 2026-02-23
**Updated:** 2026-05-05

## Context

PARPOUR needs an event bus for asynchronous communication between services, event sourcing, and real-time updates.

## Decision

Adopt **NATS with JetStream** as the event backbone because it provides low-latency pub/sub plus durable, ordered stream semantics with a comparatively small operational footprint, which is a better fit for current service scale than heavier brokers. NATS was selected over Redis Pub/Sub (no persistence), RabbitMQ (operationally heavier for this use case), and Kafka (higher complexity and operational overhead).

```python
import nats

await nats.connect("nats://localhost:4222")
js = await nats.jetstream()

# Publish
await js.publish("events.workflow.created", json.dumps(event).encode())

# Subscribe
await js.subscribe("events.workflow.>")
```

### Subject Naming Convention

**Decision:** `VENTURE.{tenant}.{domain}.{entity}.{action}` with version suffix.

```
VENTURE.{tenant}.{domain}.{entity}.{action}.{version}
```

**Components:**
- `VENTURE`: Namespace prefix (fixed)
- `tenant`: Multi-tenant isolation (e.g., `default`, `prod`, `staging`)
- `domain`: Functional domain (e.g., `ledger`, `artifact`, `workflow`, `compliance`)
- `entity`: Entity type (e.g., `entry`, `build`, `task`, `case`)
- `action`: Action/state (e.g., `created`, `updated`, `deleted`, `failed`)
- `version`: Schema version (e.g., `v1`, `v2`)

**Examples:**
```
VENTURE.default.ledger.entry.created.v1
VENTURE.default.artifact.build.started.v1
VENTURE.default.workflow.task.completed.v1
VENTURE.default.compliance.case.opened.v1
VENTURE.default.civ.economy.transfer_booked.v1
```

**Subject hierarchy for subscriptions:**
- `VENTURE.default.>` — All events for a tenant
- `VENTURE.default.ledger.>` — All ledger events
- `VENTURE.default.ledger.entry.created.>` — Specific event type
- `VENTURE.+.ledger.>` — All tenants, ledger domain

### Backpressure Strategy

**Decision:** Pull consumers with `max_ack_pending` limit.

```python
# Consumer configuration
consumer_config = {
    "durable_name": "workflow-processor",
    "deliver_policy": "all",  # or "last", "new_only"
    "ack_policy": "explicit",
    "max_ack_pending": 100,  # Max unacknowledged messages
    "max_deliver": 3,  # Max redelivery attempts before DLQ
    "ack_wait": 30,  # seconds before redelivery
}

# Pull-based subscription
async def process_workflow_events():
    js = await nats.connect("nats://localhost:4222")
    ps = await js.pull_subscribe(
        "VENTURE.default.workflow.task.>",
        durable="workflow-processor"
    )

    while True:
        # Fetch batch (respects max_ack_pending)
        msgs = await ps.fetch(batch=10, timeout=5)

        for msg in msgs:
            try:
                await process_event(msg)
                await msg.ack()
            except RetryableError:
                # Will be redelivered up to max_deliver times
                await msg.nak()
            except NonRetryableError:
                # Send to DLQ immediately
                await msg.term()
```

**Backpressure rules:**
- `max_ack_pending`: Controls prefetch buffer size
- Pull consumers: Client controls fetch rate (preferred)
- Push consumers: Set `max_msgs` to limit burst
- Monitor `consumer_info.delivered` vs `consumer_info.ack_floor`

### Dead Letter Queue Configuration

**Decision:** DLQ via separate subject with max redelivery tracking.

```python
# Main stream configuration
stream_config = {
    "name": "VENTURE_EVENTS",
    "subjects": ["VENTURE.>"],
    "retention": "limits",
    "max_bytes": "10GB",
    "max_age": 7 * 24 * 60 * 60,  # 7 days
    "max_msg_size": 1024 * 1024,  # 1MB
    "storage": "file",
    "replicas": 3,
}

# Dead letter subject (DLQ)
DLQ_SUBJECT = "VENTURE.default._DLQ.>"

# DLQ stream
dlq_stream_config = {
    "name": "VENTURE_DLQ",
    "subjects": [DLQ_SUBJECT],
    "retention": "limits",
    "max_bytes": "1GB",
    "max_age": 30 * 24 * 60 * 60,  # 30 days
    "storage": "file",
}

# Message processing with DLQ routing
async def process_with_dlq(msg):
    try:
        await process_event(msg)
        await msg.ack()
    except NonRetryableError as e:
        # Send to DLQ with metadata
        await js.publish(
            msg.subject.replace("VENTURE.", "VENTURE.default._DLQ."),
            payload=msg.data,
            headers={
                "original_subject": msg.subject,
                "error": str(e),
                "redelivery_count": str(msg.redelivered),
                "failed_at": str(int(time.time())),
            }
        )
        await msg.ack()  # Ack original to remove from queue
```

**DLQ rules:**
- Max redeliveries: 3 (via `max_deliver` in consumer config)
- DLQ retention: 30 days (longer than main stream for debugging)
- DLQ messages include original subject and error metadata
- Periodic DLQ review process for root cause analysis

### Consumer Group Naming

**Decision:** `{domain}-{entity}-{processor}-{version}`

```
{domain}-{entity}-{processor}-v{version}
```

**Examples:**
```
ledger-entry-auditor-v1      # Ledger entry auditing processor
artifact-build-compiler-v1   # Artifact build processor
workflow-task-scheduler-v1  # Workflow task scheduler
compliance-case-manager-v1   # Compliance case processor
```

**Naming rules:**
- Use kebab-case
- Include version suffix for schema evolution
- One consumer group per processor type
- Shared consumer group = load-balanced processing
- Unique consumer group = separate processing per instance

## Decisions

The following open questions were resolved during ADR acceptance:

| Open Question | Decision | Rationale |
|---------------|----------|-----------|
| Subject naming convention | `VENTURE.{tenant}.{domain}.{entity}.{action}.{version}` | `VENTURE` namespace prevents collisions; tenant segment enables multi-tenant isolation; version suffix allows schema evolution without breaking consumers; hierarchical wildcards (`>`, `*`) enable flexible subscription scopes |
| Consumer type (pull vs push) | Pull consumers (client-controlled fetch rate) | Push consumers buffer messages server-side with no backpressure; pull consumers let the client acknowledge and fetch the next batch, naturally throttling when processing is slower than publishing |
| Backpressure configuration | `max_ack_pending: 100` + `ack_wait: 30s` + `max_deliver: 3` | 100-message prefetch cap prevents memory blowup on slow consumers; 30-second `ack_wait` bounds redelivery latency; 3 delivery attempts before DLQ routes messages out of the processing queue |
| Dead Letter Queue routing | Separate `VENTURE_DLQ` stream with `VENTURE.default._DLQ.>` subject prefix; DLQ messages carry `original_subject`, `error`, `redelivery_count`, `failed_at` headers | Isolates failed messages from the main stream; 30-day DLQ retention exceeds main stream (7 days) for debugging; headers enable root cause analysis without parsing payload |
| DLQ entry trigger | `NonRetryableError` (immediate `term()`) or `max_deliver` exhaustion (automatic after 3 attempts) | Distinguishes permanently bad messages (schema mismatch, missing dependency) from transient failures (network blip, resource lock); explicit `term()` avoids unnecessary redelivery cycles |
| Consumer group naming | `{domain}-{entity}-{processor}-v{version}` in kebab-case | Unambiguous identity per processing pipeline; version suffix allows parallel consumer groups during schema migrations without coordination; `ledger-entry-auditor-v1` pattern is self-documenting |
| Stream retention policy | `limits` retention (cap by bytes and age) | Prevents unbounded growth; 10GB + 7-day window is sufficient for event replay within a week while keeping operational costs predictable |

## Configuration

```yaml
nats:
  url: "nats://localhost:4222"
  stream: "VENTURE_EVENTS"
  retention: "limits"
  max_bytes: 10GB
  max_age: 7d
  dlq_stream: "VENTURE_DLQ"
  dlq_subject_prefix: "VENTURE.default._DLQ"

consumers:
  default:
    max_ack_pending: 100
    max_deliver: 3
    ack_wait: 30s
```

## Consequences

- Adds a dedicated message broker process and client lifecycle management to deployment and local development stacks.
- Introduces stream/backpressure semantics and consumer state handling, so event schema and retention policies must be owned as part of operations.
- Enables durable async workflows and replayability with explicit subject naming conventions, improving reliability of workflow state propagation across services.
- Subject naming convention enforces consistency but requires coordination across teams.
- DLQ adds operational overhead for error monitoring and resolution.
- Pull consumers preferred over push for better backpressure control.
