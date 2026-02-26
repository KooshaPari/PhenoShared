# RND-016: Workstream ↔ Research Linking Deliverables

**Date:** 2026-02-26

**Status:** DELIVERABLES DEFINED

## Scope
Action 16 of `docs/research/RND-016-agentic-next-20-action-list.md` asks for a deterministic mechanism so every governance action appears in both `docs/reference/WORK_STREAM.md` and `docs/research/RESEARCH_INDEX.md`. This document defines the metadata contract, synchronization automation, and validation approach.

## Deliverables

| ID | Title | Description | Owner | Acceptance Criteria |
|----|-------|-------------|-------|--------------------|
| D1 | Research metadata contract | Define traceability fields per research document (`task_id`, `workstream_status`, `owner`, `spec_refs`, `notes`, optional `workstream_row_notes`). | Governance Coordinator | Every research artifact tied to a `parpour-rnd-` action includes required fields and passes schema checks. |
| D2 | Synchronization automation | Add a sync script that generates/updates `WORK_STREAM` entries and keeps `RESEARCH_INDEX.md` aligned with research docs. | Governance Coordinator + Automation Lead | The script is idempotent, deterministic, supports `--check`, rejects duplicate `task_id`, and prints a clear diff. |
| D3 | Process and validation guidance | Publish execution flow for metadata annotation, sync invocation, and status reconciliation. | Governance Coordinator | A runbook/checklist is available and referenced from `docs/governance/GOVERNANCE_SUMMARY.md`. |

## Integrity criteria
- Duplicate `task_id` values are blocked.
- `Workstream` and `research index` rows are generated from metadata to avoid manual drift.
- `RESEARCH_INDEX.md` remains sorted for deterministic review.

## Next steps
- Implement `scripts/sync-workstream-research.py` and a gated Taskfile check.
- Backfill `RND-008` through `RND-016` with required metadata.
- Update reviewers to run the sync command before merging any governance workstream artifact.

## References
- `docs/reference/WORK_STREAM.md`
- `docs/research/RESEARCH_INDEX.md`
- `docs/research/RND-016-agentic-next-20-action-list.md`
