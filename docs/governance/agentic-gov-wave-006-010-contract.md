# Parpour Agentic Governance Contracts: RND Wave 006–010

**Date**: 2026-02-26
**Status**: CLOSED
**Scope**: `parpour-rnd-006` to `parpour-rnd-010`

## Purpose
Define deterministic, auditable controls for multi-agent execution, worktree operations, and stacked PR guardrails.

## parpour-rnd-006 — Worktree lifecycle standard

- Required command namespace:
  - `worktree add`
  - `worktree list`
  - `worktree remove`
  - `worktree prune`
- Deterministic namespace pattern:
  - `agentic/<owner>/<task_id>-<phase>-<short_trace>`
- Each worktree record includes:
  - branch name
  - source commit
  - owner
  - trace_id
  - last heartbeat
  - cleanup deadline

## parpour-rnd-007 — Stale worktree detection and cleanup

- Stale signal is deterministic:
  - no heartbeat for 72h for active tasks, or
  - failed health check for 2 consecutive checks.
- Actions:
  - emit `stale-warning.md` and lock task transition.
  - enforce `worktree prune --stale --before-<timestamp>` semantics.
  - require explicit acknowledgement for destroy operations.

## parpour-rnd-008 — Parallelism and workspace limits

- Global limits:
  - `max_subagents=4`
  - `max_worktrees=4`
  - `max_context_switches_per_hour=20`
- Enforcement:
  - requests above limit are rejected with deterministic reason.
  - queue position is reported when requests are deferred.
  - limit tuning requires governance override with evidence.

## parpour-rnd-009 — Human approval gate

- Destructive actions require approval token from owner:
  - `--require-approval`
  - `--approved-by=<owner_handle>`
  - `--approval-note`
- Approved state is persisted in:
  - `evidence/<task_id>/review/approval-decision.json`
- No destructive action executes without `approved=true`.

## parpour-rnd-010 — Stacked-PR chain semantics and guardrails

- Chain invariants:
  - strict linear dependency (`depends_on`) unless explicitly branched by policy.
  - no reorder operation without recompute of downstream links.
  - merge style default is non-squash for intermediate stack entries.
- Guardrails:
  - invalid dependency edges are rejected.
  - broken parent pointer prevents chain transition.
  - merge strategy is checked against policy before commit.

## Validation Checklist for 006–010

- [ ] worktree command contract published with deterministic namespace and lifecycle semantics.
- [ ] stale detection rule and remediation path documented and enforced.
- [ ] parallelism caps enforced with explicit rejection messaging.
- [ ] destructive actions blocked without approval token + signed rationale.
- [ ] stacked-PR chain validity checks implemented in tooling/docs and reflected in review policy.

