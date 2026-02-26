# Helios Governance Runbook for Production-Like Clones

**Date:** 2026-02-26  
**Status:** ACTIVE  
**Purpose:** Deterministic instructions for operating Helios production-like clones and linking clone activity to governance artifacts.

## Scope
- This runbook applies to production-like clones and high-trust Helios CLI workflows.
- Research-only experiments remain out of scope unless explicitly promoted into production-like mode.

## Pre-flight approvals
- Confirm requestor and owner in the task assignment.
- Validate identity binding and workspace policy from `AGENTS.md` and `docs/governance/GOVERNANCE_SUMMARY.md`.
- Add a tracker row in `docs/reference/WORK_STREAM.md` and record the command evidence bundle.

## Provision and enforce
- Provision clone using the approved Helios profile and policy bundle.
- Pin identity and workspace budgets before enabling automation.
- Record `IdentityFingerprint` and configuration snapshot in the evidence bundle.

## Verification
- Run `task spec:validate --target=heliosCLI`.
- Run `task spec:gaps --target=heliosCLI`.
- Verify unresolved open questions are either resolved or explicitly marked in `docs/governance/governance-open-questions.md`.
- Confirm merge-preconditions and gate outputs are stored in `docs/governance/helios-premerge-quality-gates.md`.

## Monitoring
- Stream Helios events and policy logs.
- Attach command logs, approvals, and validation outputs to the task EvidenceBundle.
- Escalate violations as `BLOCKED` in `docs/reference/WORK_STREAM.md`.

## Exit
- Retire clone credentials and archive evidence.
- Update the Workstream row status to `COMPLETED` with links to all evidence files.
