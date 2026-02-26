# CLI Startup Policy for Agentic Governance

**Date**: 2026-02-27  
**Status**: ACTIVE  
**Scope**: Deterministic startup controls for automation CLIs (parpour/heliosCLI/workflows)

## Safe Defaults

- Default policy mode: `safe`
- Safe-only startup:
  - `--require-approval=true`
  - `--dry-run=true`
  - `--risk=medium` or lower (warn at `high`)
- Destructive mode defaults remain disabled unless explicit flags are passed.

## Risk Flags

- `--risk=none|low|medium|high`
- `--force`
- `--delete`
- `--reset`
- `--merge-chain`
- `--agent-session-id`
- `--workflow-id`

| Risk flag | Allowed in `safe` mode | Requires explicit approval | Notes |
|---|---|---|---|
| `--force` | No | Yes | Use only for recovery workflows |
| `--delete` | No | Yes | Must include `--approval-note` |
| `--reset` | No | Yes | Requires proof artifact |
| `--merge-chain` | No | Yes | Requires staged PR chain checks |

## Startup Trace Logging Requirements

Every startup must emit:

- `startup-fingerprint.json` (policy checksum + command args hash)
- `startup-diff.json` (effective policy vs requested flags)
- `startup-log.json` (session context + policy source)

Artifact directory: `.artifacts/governance/startup/<session_id>/<timestamp>/`

## Approval Gate

- If any destructive flag is present, CLI must require:
  - `--require-approval`
  - `--approved-by=<owner>`
  - `--approval-note`
- Approval decision must be written to
  - `evidence/<task_id>/review/approval-decision.json`

## Checkpoint Policy Mapping

Phases: `plan`, `spec`, `execute`, `review`, `ship`.

- `plan` requires task metadata and scope.
- `execute` requires explicit checkpoint output present.
- `ship` requires review decision and `approved=true`.

## Enforcement

- Startup policy file for reference is this document.
- Implementing CLI must fail fast when unknown risk flag/state is encountered.
- Non-compliance should fail deterministically with a single JSON error payload.

