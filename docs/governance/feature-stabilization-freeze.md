# Feature Stabilization Freeze (Production Mainline)

**Date**: 2026-02-27
**Scope**: Feature stabilization across active repos where `main` is the production app branch
**Execution filter (current cycle)**: `heliosCLI` + `agentapi++` + `cliproxyapi++` + `thegent`; `parpour` and `civ` are skipped.
**Mode**: Finish-first, no-regression

## Principles
- Never close an unfinished partial implementation by reverting it.
- Progress is only valid as:
  - `in_progress` + explicit finish plan
  - `ready_for_stack` + completed finish checklist
  - `stacked` + active PR chain
  - `ready_to_ship` + merge-ready evidence
- Mainline merge target for this wave is only:
  - `main`, `origin/main`, `master`, or `origin/master`

## Stacked PR Merge Rulebook

1. Inventory incomplete features.
2. For each feature, define a single **finish plan** with acceptance criteria.
3. Keep all feature work in a stacked chain:
   - leaf PR = lowest-risk helper/infrastructure
   - root PR = final merge to `main`
4. Validate chain deterministically:
   - run `python3 scripts/agentic_governance.py pr-guard docs/governance/stack-pr-chain.json --fail-on-error`
5. Validate feature manifest:
   - run `task governance:stability-gate`
6. Merge bottom-up only after approvals are attached to every node.

## Finish-First Gate

- `in_progress` is acceptable only with a non-empty `finish_plan`.
- `ready_for_stack`/`stacked` requires `stack_prs` references.
- `ready_to_ship`/`merged` requires evidence artifacts.
- `action: revert` is prohibited in feature manifest during stabilization freeze.
- No partial implementation is marked complete unless closure artifacts exist.

## Mandatory Evidence

- `docs/research/*.md` closure summaries
- `.artifacts/**/checkpoint.json`
- `evidence_uri` fields on every stack PR node
- explicit approval records for high-risk actions

## Command Surface

- `task governance:pr-guard` validates stack chain structure.
- `task governance:stability-gate` validates finish-first/merge readiness.
- `task governance:approve` records human approval decisions.

## Repo Manifests

- `docs/governance/feature-stabilization-manifest-parpour.json`
- `docs/governance/feature-stabilization-manifest-heliosCLI.json`
- `docs/governance/feature-stabilization-manifest-agentapi-plusplus.json`
- `docs/governance/feature-stabilization-manifest-cliproxyapi-plusplus.json`
- `docs/governance/feature-stabilization-manifest-thegent.json`

Populate all matching manifests first, then run:

```bash
python3 scripts/agentic_governance.py stability-gate docs/governance/feature-stabilization-manifest-*.json --main-is-prod --require-finish-plan --require-evidence --fail-on-unsafe
```

## Operating State

- If a feature cannot be fully stabilized within current cycle, keep it `in_progress` and escalate with explicit blockers.
- Do not use `--force --delete --reset` as completion substitutes.
