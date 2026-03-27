# Product Requirements Document -- parpour (Venture Autonomy Platform)

## Product Vision

Parpour is an autonomous AI economic civilization platform: a multi-agent, event-sourced system where L1 orchestrator agents, L2 specialist agents, and L3 copilot CLI worker pools execute high-value labor tasks (writing, code, research, data services) with full financial accountability, policy enforcement, and audit trail.

The platform automates venture portfolio management, treasury compliance, artifact compilation, and agent-driven workstream orchestration under a Joule-based economic model where all agent labor produces measurable, auditable economic output.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| API framework | FastAPI + uvicorn (Python 3.14+) |
| Event bus | NATS JetStream (durable streams, at-least-once delivery) |
| State store | PostgreSQL 16 (append-only events table + projections) |
| Cache | Redis |
| Orchestration | process-compose (local dev and single-node deploy) |
| Validation | pydantic v2 + pydantic-settings |
| Auth | python-jose + passlib |
| Observability | structlog + OpenTelemetry |

## Services (from process-compose.yaml)

| Service | Port | Responsibility |
|---------|------|---------------|
| control-plane-api | 8000 | Founder REST + WebSocket interface |
| policy-engine | 8001 | Tool allowlist checks, intent validation, RBAC |
| artifact-compiler | 8002 | Deterministic artifact pipeline (SlideSpec, DocSpec, etc.) |
| treasury-api | 8003 | Double-entry Joule ledger, velocity controls |
| compliance-engine | 8004 | Policy rule evaluation, audit trail, DSAR |
| venture-orchestrator | 8005 | Portfolio mgmt, workstream DAG, L1/L2/L3 dispatch |
| agent-runtime | workers | L1/L2/L3 agent pool, copilot CLI subprocess management |
| postgres | 5432 | Event store and projection database |
| nats | 4222/8222 | JetStream event bus |
| redis | 6379 | Response cache and rate-limit state |

## E1: Venture Orchestration

### E1.1: Portfolio Management API

As a founder, I can view and manage active workstreams with allocation budgets, DAG status, and agent role assignments through the control-plane-api REST interface.

**Service**: control-plane-api (:8000), venture-orchestrator (:8005)
**Acceptance Criteria:**
- `GET /portfolios` returns active workstreams in p99 < 100ms
- Each workstream includes: id, objective, status (PLANNING, EXECUTING, PAUSED, COMPLETED), budget_allocated, budget_spent, task_count, agent_roles_active
- Response cached in Redis and refreshed on task.completed.v1 events from NATS JetStream

### E1.2: Workstream Lifecycle

As a founder, I can create, execute, pause, and complete workstreams with a full, tamper-evident audit trail.

**Service**: venture-orchestrator (:8005)
**Acceptance Criteria:**
- State machine enforced: PLANNING -> EXECUTING -> COMPLETED, with PAUSED as a lateral state from EXECUTING
- All state transitions emit typed events to NATS JetStream: workstream.created.v1, workstream.executing.v1, workstream.paused.v1, workstream.completed.v1
- Each event includes: workspace_id, workstream_id, actor_role, timestamp, prior_state, new_state
- Audit log entry written to PostgreSQL events table on every transition

### E1.3: L1/L2/L3 Task Dispatch

As an operator, the venture-orchestrator dispatches tasks to the correct agent tier (L1 orchestrator, L2 specialist, L3 copilot CLI pool) based on task type and complexity heuristic.

**Service**: venture-orchestrator (:8005), agent-runtime (workers)
**Acceptance Criteria:**
- Task classified as "write short doc" -> L3 (copilot CLI subprocess, < 5 min expected)
- Task classified as "refactor codebase" -> L2 (stateful specialist agent, tool chaining)
- Task classified as "activate new workstream" -> L1 (orchestrator, portfolio-level decision)
- Dispatch latency: p95 < 200ms
- All dispatches emit task.dispatch.initiated.v1 with agent_role, dispatch_id, workspace_id

### E1.4: L3 Agent Pool Management

As an operator, the agent-runtime manages a copilot CLI worker pool with configurable concurrency, per-task timeout, and backpressure.

**Service**: agent-runtime (workers)
**Acceptance Criteria:**
- Max concurrency: configurable N (default 10)
- Queue depth: up to 100 pending tasks; new dispatches rejected with QUEUE_FULL error if exceeded
- Per-task timeout: 30 minutes; subprocess force-killed on expiry
- Result capture: stdout polled, JSON parsed, result stored in PostgreSQL ledger

---

## E2: Policy and Security

### E2.1: Tool Allowlist Enforcement

As a security operator, the policy-engine blocks every tool call that is not explicitly permitted by the agent's role-tool allowlist matrix.

**Service**: policy-engine (:8001)
**Acceptance Criteria:**
- Every tool invocation passes through policy-engine before execution
- Denied calls return HTTP 403 with structured error: `{"error": "POLICY_DENIED", "tool": "...", "role": "..."}`
- Policy decisions cached in Redis; cache invalidated on policy bundle version bump
- Zero false-negatives: no tool call may bypass the policy check

### E2.2: Prompt Injection Defense

As a security operator, the policy-engine validates all external inputs against a schema registry before they reach agent workloads, preventing prompt injection attacks.

**Service**: policy-engine (:8001)
**Acceptance Criteria:**
- All task intents validated against JSON Schema before dispatch
- Inputs containing control characters or schema violations are rejected with INTENT_INVALID
- Validation failures emit policy.violation.v1 event to NATS

---

## E3: Treasury and Compliance

### E3.1: Joule-Based Double-Entry Ledger

As a treasury operator, all financial transactions use Joule as the base unit with immutable double-entry ledger entries.

**Service**: treasury-api (:8003)
**Acceptance Criteria:**
- Every transaction creates two ledger entries (debit + credit) that sum to zero
- Ledger is append-only: no UPDATE or DELETE on the events table
- Every transaction traceable to a workstream_id and approval chain
- Point-in-time balance queries supported via event replay or projection snapshots

### E3.2: Compliance Audit Trail

As an auditor, I can verify every financial and policy decision through a tamper-evident, content-addressed audit log.

**Service**: compliance-engine (:8004)
**Acceptance Criteria:**
- Audit entries are content-addressed (hash chain: each entry includes SHA-256 of prior entry)
- Export to standard audit formats (CSV, JSON)
- Role-based access: only compliance_auditor role can read full audit log
- Privacy operations (DSAR, deletion requests) handled by compliance-engine with audit entry

---

## E4: Artifact Compilation

### E4.1: Deterministic Artifact Pipeline

As a developer, artifacts (reports, documents, slide decks, code bundles) are compiled through a deterministic pipeline producing reproducible outputs from the same inputs.

**Service**: artifact-compiler (:8002)
**Accepted IR types**: SlideSpec, DocSpec, Timeline, Audio, Board
**Acceptance Criteria:**
- Same input IR always produces byte-identical output
- Artifact IR stored in PostgreSQL; build outputs stored with content hash
- Pipeline stages emit progress events: artifact.stage.started.v1, artifact.stage.completed.v1
- Pipeline stages: Validate -> Render -> Export -> Provenance

---

## E5: Control Plane and Observability

### E5.1: Founder WebSocket Dashboard

As a founder, I can observe real-time system state (active workstreams, agent pool health, event throughput) via a WebSocket feed from the control-plane-api.

**Service**: control-plane-api (:8000)
**Acceptance Criteria:**
- WebSocket endpoint `/ws/system` streams live events filtered by workspace_id
- Reconnection handled automatically by client; server buffers last 100 events per workspace
- Kill-switch endpoint `POST /admin/halt` immediately stops all L3 agent subprocesses

### E5.2: Structured Observability

As a platform operator, all services emit structured logs (structlog JSON) and OpenTelemetry traces so that system health is observable without accessing raw databases.

**Acceptance Criteria:**
- Every request includes a trace_id propagated through NATS headers and HTTP headers
- Service logs include: service_name, trace_id, level, timestamp, message, event_type
- Health endpoints: `GET /health` on every service port; returns 200 with `{"status": "ok"}` or 503 with reason

---

## E6: Documentation and Quality

### E6.1: Spec-First Development

As a contributor, all implementation follows published specifications before code is written, and every functional requirement has a corresponding test.

**Acceptance Criteria:**
- PRD, FR, ADR, and PLAN docs exist and are current
- `task quality` runs ruff, mypy/ty, pytest with coverage >= 90%
- FR traceability: every pytest test references a FR ID via `@pytest.mark.requirement("FR-...")`
- Security: bandit + gitleaks + semgrep return 0 high/critical findings
