# RND-016: Next-20 Governance Action List (Agentic CLI + Stacked PR + Helios/Project Workflows)

## Date
2026-02-25

## Status
ACTION PLAN READY

## Scope
Operationalize the research in `RND-015-agentic-governance-and-stack-pr-synthesis.md` into 20 trackable actions for execution and governance tracking.

## Backlog

1. Publish a governance-first CLI startup policy spec (`docs/governance/cli-startup.md`) with a safe-by-default matrix and explicit risk flags.
2. Add startup state telemetry (dry-run details, active flags, policy mode, and context IDs) to startup logs.
3. Introduce mandatory task metadata schema for all agent tasks: `task_id`, `owner`, `trace_id`, `phase`, `intent`, and `rollback_plan`.
4. Build a checkpointed command pipeline (`plan -> spec -> execute -> review -> ship`) for major automation paths.
5. Enforce that each stage writes evidence artifacts in a fixed directory contract.
6. Standardize command aliases for worktree lifecycle: `worktree add/list/remove/prune` with naming conventions.
7. Create per-task worktree namespaces and auto-cleanup checks for stale worktrees.
8. Add hard limits for parallel execution (max active subagents, active worktrees, budgeted context switches).
9. Implement a human approval gate for destructive or irreversible operations.
10. Add stacked-PR chain validation checks that reject invalid dependencies, reorder requests, and non-compliant merge styles.
11. Add update mechanics (`--update-refs`-equivalent behavior) to keep stack chains consistent.
12. Define PR review order policy for stacks (bottom-up review, no squash-by-default for intermediate dependencies).
13. Add governance-required labels/status fields for stack PRs (`chain_id`, `chain_position`, `depends_on`, `ready_for_parent`).
14. Integrate external orchestration inputs (`forge`/`pi-flow` style) as allowed command sources with allowlists.
15. Add policy-driven identity and environment isolation for each workflow execution.
16. Wire evidence mapping from each backlog action to `docs/reference/WORK_STREAM.md` and `docs/research/RESEARCH_INDEX.md`.
17. Add automated health checks for `heliosCLI` production-like paths (branching, merge, and test gates).
18. Define cross-team open-question handling and escalation policy in `NEXT_STEPS.md`.
19. Add governance quality checks (`task quality`, `task spec:validate`, `task spec:gaps`) to pre-merge pipeline.
20. Conduct a 100-day review cadence with blocker triage, policy corrections, and backlog refresh.

## Mapping to execution
- P0 (first 7 days): actions 1–10
- P1 (days 8–18): actions 11–16
- P2 (days 19+): actions 17–20

## Open questions
- Which CLI project owns startup contract enforcement: `heliosCLI`, `projects/workflows`, or a shared parent control plane?
- Which team approves automatic PR-stack chain rebase/update operations in production branches?
- Which rollback patterns are acceptable for failed automation pipelines (manual intervention only vs auto-revert)?
