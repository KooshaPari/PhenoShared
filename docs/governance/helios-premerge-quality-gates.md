# Helios CLI Pre-Merge Quality Gates

**Date:** 2026-02-26  
**Status:** ACTIVE

## Gate set

| Gate | Command | Purpose |
|------|---------|---------|
| 1 | `task spec:validate --target=heliosCLI` | Validate Helios-referenced spec integrity. |
| 2 | `task spec:gaps --target=heliosCLI` | Ensure traceability coverage for touched requirements. |
| 3 | `task quality --target=heliosCLI` | Run lint/spec validation quality gates. |
| 4 | `helios status --deep-audit` | Confirm identity and budget readiness. |
| 5 | Governance sign-off | QA Lead + Governance Lead approve with evidence bundles attached. |

## Workflow
- Run Gates 1–4 in order.
- Capture logs and outputs in the evidence bundle for task `parpour-rnd-018`.
- Move forward only when all five gates pass.
- On failure, set the task status to `BLOCKED` and add escalation notes.

## Traceability
This document satisfies `parpour-rnd-018` and references:
- `docs/governance/helios-governance-runbook.md`
- `docs/governance/GOVERNANCE_SUMMARY.md`
