# RND-022: Feature Stabilization Freeze and Mainline Merge via Stacked PRs

**Date**: 2026-02-27  
**Authoritative artifact for**: `parpour` governance wave 021–040

## Scope

This wave operationalizes a production freeze posture where each feature is taken to completion in deterministic order and merged to `main` through stacked PR chains. The objective is to stabilize partial features that already exist in-repo without regression or destructive revert operations.

## Core Decisions

1. `main` is treated as the production branch for merge-ready work in each repo.
2. Partial implementations are allowed only if they have explicit `finish_plan` evidence.
3. Revert actions are blocked during stabilization.
4. Merge sequencing must be deterministic:
   - finish plan -> PR stack -> pr-guard -> stability-gate -> merge bottom-up.
5. Each feature has explicit finish criteria and evidence artifacts before `ready_to_ship`.

## Evidence and Guardrails

- Finish-first contract captured in:
- `docs/governance/feature-stabilization-freeze.md`
- `docs/governance/feature-stabilization-manifest.json`
- `docs/governance/feature-stabilization-manifest-parpour.json`
- `docs/governance/feature-stabilization-manifest-heliosCLI.json`
- `docs/governance/feature-stabilization-manifest-agentapi-plusplus.json`
- Executable gate in:
  - `scripts/agentic_governance.py stability-gate`
- Command tasks:
  - `task governance:stability-gate`
  - `task governance:pr-guard`

## Minimal Policy Contract (enforced)

- allowed target branches for stabilization wave: `main`, `origin/main`, `master`, `origin/master`
- invalid statuses rejected:
  - any value outside `{not_started, in_progress, ready_for_stack, stacked, ready_to_ship, merged}`
- finish plan required for any feature not yet complete
- stack PR metadata required before ship
- explicit evidence required for `ready_to_ship` and `merged`
- `action: revert` rejected

## Next 20 Workstream Setup

This wave is intended to be claimed as a 20-item execution queue for cross-repo stabilization and merge completion:

- `parpour-freeze-001` → `parpour-freeze-020` in `docs/reference/WORK_STREAM.md`

## Completion Condition

- `main` receives only features with:
  - completed finish plans
  - valid PR stack order
  - no pending partial feature in unknown status
  - artifact-backed approval and checkpoint evidence
