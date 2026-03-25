# Product Requirements Document -- parpour (Venture Autonomy Platform)

## Product Vision

Parpour is a spec-first planning and architecture repository for a deterministic venture/control-plane system. It houses the complete product, technical, and governance specifications for a platform that automates venture portfolio management, treasury compliance, artifact compilation, and agent-driven workstream orchestration.

## E1: Venture Orchestration

### E1.1: Portfolio Management

As a founder, I can view and manage active workstreams with allocation budgets, DAG status, and agent role assignments through a portfolio API.

**Acceptance Criteria:**
- `GET /portfolios` returns active workstreams in < 100ms
- Each workstream includes: id, objective, status, budget, task_count, agent_roles
- Response cached in Redis, refreshed on task completion events

### E1.2: Workstream Lifecycle

As a founder, I can create, execute, pause, and complete workstreams with full audit trail.

**Acceptance Criteria:**
- State machine: PLANNING -> EXECUTING -> COMPLETED (with PAUSED lateral)
- All transitions emit events to NATS JetStream
- Audit log captures who/what/when for every transition

## E2: Treasury and Compliance

### E2.1: Joule-Based Accounting

As a treasury operator, all financial transactions use Joule as the base unit with deterministic ledger entries.

**Acceptance Criteria:**
- Double-entry ledger with immutable append-only journal
- Every transaction traceable to a workstream and approval chain
- Point-in-time balance queries

### E2.2: Compliance Audit Trail

As an auditor, I can verify every financial decision through a tamper-evident audit log.

**Acceptance Criteria:**
- Audit entries are content-addressed (hash chain)
- Export to standard audit formats
- Role-based access to audit data

## E3: Artifact Compilation

### E3.1: Deterministic Artifact Pipeline

As a developer, artifacts (reports, documents, code bundles) are compiled through a deterministic pipeline producing reproducible outputs.

**Acceptance Criteria:**
- Same inputs always produce byte-identical outputs
- Artifact IR (intermediate representation) stored in PostgreSQL
- Pipeline stages emit progress events

## E4: Control Plane

### E4.1: Agent Role Management

As an operator, I can assign agent roles to workstreams with capability-based permissions.

**Acceptance Criteria:**
- Role-tool allowlist matrix enforced at dispatch time
- Agents can only invoke tools permitted by their role
- Role changes are audited

### E4.2: Event-Driven Architecture

As an operator, all system components communicate via NATS JetStream with durable subscriptions.

**Acceptance Criteria:**
- Events follow a typed schema (JSON Schema in schema registry)
- At-least-once delivery with idempotency keys
- Dead-letter queue for failed processing

## E5: Documentation and Quality

### E5.1: Spec-First Development

As a contributor, all implementation follows published specifications before code is written.

**Acceptance Criteria:**
- PRD, FR, ADR, and PLAN docs exist and are current
- Quality gate CI validates docs build and lint
- Traceability from FRs to tests
