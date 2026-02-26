# Parpour Agentic Governance Contracts: RND Wave 011–020

**Date**: 2026-02-26
**Status**: CLOSED
**Scope**: `parpour-rnd-011` to `parpour-rnd-015` plus completion references for `parpour-rnd-016` to `parpour-rnd-020`

## parpour-rnd-011 — Stacked PR chain update mechanics

- Chain update policy:
  - `--update-refs` equivalent must rebind all dependent PRs.
  - reorder is rejected unless downstream chain metadata is refreshed.
  - conflict resolution follows deterministic priority (`target-first`, then oldest child-first).

## parpour-rnd-012 — Stack review order and merge strategy

- Review policy:
  - bottom-up review across stack depth.
  - merge strategy default: no squash for intermediate stacked nodes.
  - CI must evaluate child PRs before parents as pre-condition.

## parpour-rnd-013 — Stack PR governance metadata

- Required labels/fields on every stack PR:
  - `chain_id`
  - `chain_position`
  - `depends_on`
  - `ready_for_parent`
  - `updated_by` (actor handle)
  - `evidence_uri`

## parpour-rnd-014 — External orchestration and allowlists

- Allowed orchestration sources:
  - forge/cli style adapters
  - pi-flow style stage graphs
  - approved project scripts only
- Inputs not on allowlist must be rejected with audit event containing source and timestamp.
- Orchestration commands must emit deterministic stage checkpoints.

## parpour-rnd-015 — Identity and environment isolation

- Each execution creates/uses an explicit identity envelope:
  - user/agent identity
  - machine context hash
  - environment namespace
  - allowed command surface
- No cross-namespace state mutation unless policy allows explicit delegation.
- Sensitive transitions require recorded identity attestation.

## Completion references for 016–020

- This file also consolidates closure evidence and links to:
  - `docs/governance/helios-governance-runbook.md`
  - `docs/governance/helios-premerge-quality-gates.md`
  - `docs/governance/governance-open-questions.md`
  - `docs/reports/governance-review-100-day.md`
  - `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`

