# Parpour Agentic Governance Contracts: RND Wave 001–005

**Date**: 2026-02-26
**Status**: CLOSED
**Scope**: `parpour-rnd-001` to `parpour-rnd-005`

## Purpose
Convert actions 001–005 from planning notes into executable governance contracts with deterministic evidence requirements.

## parpour-rnd-001 — Publish CLI startup policy

- CLI startup must be governed by an explicit policy file: `docs/governance/cli-startup-policy.md`.
- Safe default policy:
  - `require_approval=true` for destructive commands.
  - `dry_run_default=true` for non-idempotent modes.
  - `audit_mode=enabled` for all non-interactive automation sessions.
- Explicit risk flags are required:
  - `--risk=none|low|medium|high`
  - `--force`, `--delete`, `--reset`, `--merge-chain`
  - `--agent-session-id`, `--workflow-id`

## parpour-rnd-002 — Startup proof artifacts

- On every startup (interactive and non-interactive), emit:
  - normalized command line plus normalized risk level.
  - resolved policy version.
  - session fingerprint (`sha256` hash over policy + flags + binary version + user context).
  - startup mode evidence bundle:
    - `startup-fingerprint.json`
    - `startup-diff.json` (expected vs computed policy)
    - `startup-log.json`
- All artifacts must be written under a deterministic path:
  - `.artifacts/startup/<session_id>/<timestamp>/`

## parpour-rnd-003 — Standard task metadata schema

All automation tasks must export this schema:

- `task_id` (required)
- `owner` (required)
- `trace_id` (required)
- `phase` (required: `plan|spec|execute|review|ship`)
- `intent` (required, <= 120 chars)
- `rollback_plan` (required URL or inline brief)
- `created_at` ISO8601 UTC
- `updated_at` ISO8601 UTC
- `depends_on` (array of task_ids)
- `evidence_uri` (array of artifact URIs)

## parpour-rnd-004 — Checkpoint gates

Task lifecycle state machine:

- `plan`: owns problem framing and policy mapping.
- `spec`: emits deterministic acceptance criteria.
- `execute`: applies changes under bounded scope.
- `review`: includes evidence package and explicit reviewer decision.
- `ship`: requires review decision and gate satisfaction.

Transitions are valid only in this order:
`plan -> spec -> execute -> review -> ship`.

Blocked transition behavior:

- Any transition outside the above order is rejected.
- Re-entry from `ship` is disallowed except through explicit rollback workflow.

## parpour-rnd-005 — Evidence bundle emission

Each checkpoint must emit a deterministic evidence bundle directory:
- `evidence/<task_id>/<phase>/<timestamp>/`

Required files per phase:

- `plan`: `task-scope.md`, `risk-assessment.md`
- `spec`: `acceptance-criteria.md`, `trace-schema.json`
- `execute`: `change-log.json`, `diff-summary.md`
- `review`: `review-notes.md`, `approval-decision.json`
- `ship`: `ship-checklist.md`, `final-fingerprint.json`

## Validation Checklist for 001–005

- [ ] startup policy contract exists and is link-referenced.
- [ ] startup fingerprint includes policy and command provenance.
- [ ] every task includes the required schema fields.
- [ ] checkpoint transitions are strictly enforced by tooling.
- [ ] all phases emit deterministic evidence files.
