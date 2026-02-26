# RND-023: Feature Stabilization Wave (Freeze-to-Mainline) Execution Status

**Date**: 2026-02-27  
**Status**: IN_PROGRESS

## Scope

This is the active stabilization and stacked-PR merge wave to move partial/finished features to production branches (`main`) without regression.

**Execution filter:** `parpour` and `civ` are skipped for this cycle. Current freeze execution is on `heliosCLI` + `agentapi++` + `cliproxyapi++` + `thegent` only.

## Tracking
- Workstream table: `docs/reference/WORK_STREAM.md`
- Freeze contract: `docs/governance/feature-stabilization-freeze.md`
- Stability command: `task governance:stability-gate`
- Stacked PR guard: `task governance:pr-guard`

## Repo manifests

- `docs/governance/feature-stabilization-manifest-parpour.json`
- `docs/governance/feature-stabilization-manifest-heliosCLI.json`
- `docs/governance/feature-stabilization-manifest-agentapi-plusplus.json`
- `docs/governance/feature-stabilization-manifest-cliproxyapi-plusplus.json`
- `docs/governance/feature-stabilization-manifest-thegent.json`

## Current progress

- `parpour-freeze-001`: COMPLETED
- `parpour-freeze-002`: COMPLETED
- `parpour-freeze-003`: IN_PROGRESS
- `parpour-freeze-004`: IN_PROGRESS
- `parpour-freeze-005`: IN_PROGRESS
 - `parpour-freeze-006`: COMPLETED
 - `parpour-freeze-007`: COMPLETED
 - `parpour-freeze-008`: COMPLETED
- `parpour-freeze-009` → `parpour-freeze-020`: IN_PROGRESS
- Script hardening completed:
  - `scripts/agentic_governance.py` adds `stability-gate`
  - `task governance:stability-gate` wired in `Taskfile.yml`
- Validation check executed successfully:
  - `python3 scripts/agentic_governance.py pr-guard docs/governance/stack-pr-chain.json --fail-on-error`
  - `task governance:stability-gate` (repo manifest with empty feature set)
- New freeze manifests now populated:
  - `docs/governance/feature-stabilization-manifest-parpour.json`
  - `docs/governance/feature-stabilization-manifest-heliosCLI.json`
  - `docs/governance/feature-stabilization-manifest-agentapi-plusplus.json`
  - `docs/governance/stack-pr-chain.json`

## Notes

- No repository code paths were changed in this pass; execution moved from placeholders to active feature freeze manifests and stack topology for merge sequencing.
