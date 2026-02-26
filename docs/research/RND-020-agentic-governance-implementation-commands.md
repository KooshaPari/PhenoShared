# RND-020: Agentic Governance Implementation Commands

## Date
2026-02-27

## Purpose
Transform wave-closure governance contracts into executable command surface and deterministic checks.

## Implemented Command Surface

| Command | Artifact | Purpose |
|---|---|---|
| `scripts/agentic_governance.py startup` | `docs/governance/cli-startup-policy.md` | Startup policy enforcement, risk gate checks, startup artifacts |
| `scripts/agentic_governance.py task-metadata` | `docs/governance/agentic-gov-wave-001-005-contract.md` | Task metadata schema validation |
| `scripts/agentic_governance.py worktree` | `docs/governance/agentic-gov-wave-006-010-contract.md` | Deterministic worktree lifecycle (`add/list/remove/prune`) |
| `scripts/agentic_governance.py checkpoint` | `docs/governance/agentic-gov-wave-001-005-contract.md` | Checkpoint evidence bundle scaffolding |
| `scripts/agentic_governance.py approve` | `docs/governance/agentic-gov-wave-006-010-contract.md` | Human approval evidence artifact |
| `scripts/agentic_governance.py pr-guard` | `docs/governance/agentic-gov-wave-011-020-contract.md` | Stacked-PR chain validation and error reporting |
| `scripts/agentic_governance.py stability-gate` | `docs/governance/feature-stabilization-freeze.md` | Finish-first feature stabilization gate before mainline merge |

## Taskfile Hooks

- `task governance:startup` — emit startup artifacts for deterministic sessions
- `task governance:worktree:add|list|remove|prune`
- `task governance:task-metadata`
- `task governance:checkpoint`
- `task governance:approve`
- `task governance:pr-guard`
- `task governance:stability-gate`

## Evidence Bundle

- `scripts/agentic_governance.py`
- `Taskfile.yml` (new governance tasks)
- `docs/governance/cli-startup-policy.md`
- `docs/research/RND-015-agentic-governance-and-stack-pr-synthesis.md`
- `docs/research/RND-016-agentic-next-20-action-list.md`
