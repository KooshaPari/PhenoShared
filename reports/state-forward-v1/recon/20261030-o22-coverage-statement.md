# Coverage and assurance statement — O22 (2026-10-30)

Obligation: **O22 — Coverage, negative controls and meaningful assurance**
Closure oracle (positive): applicable governing 85% floor with independent
negative controls and meaningful integration/branch coverage.
Closure oracle (negative): mutated wrong behavior/no-op/corruption/bad evaluator
cannot remain green; waive never becomes pass.

## Test inventory (audit repo, as of 2026-10-30)

10 test files, 152 tests, 1 skipped. All pass on a clean checkout.

The single skip is the whole of `test_authorized_scope.py`: its 10 tests require
`KIT_ROOT` and skip when the kit is not importable. In plain CI on a machine
without the kit, those 10 tests measure **nothing**. Counting them as coverage
of the scope guard would be false; they only count when run with the kit
present, which is how the triage's original "25 tests, mutation-caught" claim
overstated them twice over (wrong count, and a skip reported as a pass).

| Test file | Tests | Scripts exercised | Style |
|---|---|---|---|
| test_attach_contract.py | 11 | — (contract) | unit |
| test_authorized_scope.py | 10 | — (scope guard) | unit, **skips without KIT_ROOT** |
| test_evidence_audit.py | 21 | — (audit logic) | unit |
| test_prompt_timeline.py | 9 | prompt_timeline.py | unit |
| test_publication_index.py | 9 | — | unit |
| test_publication_redaction.py | 2 | — | unit |
| test_receipt_derivation.py | 51 | receipt_derivation.py | unit |
| test_refresh_validation_receipts.py | 10 | refresh_validation_receipts.py | unit |
| test_relock_source_lock.py | 17 | relock_source_lock.py | unit (subprocess) |
| test_verify_kit_manifest.py | 14 | verify_kit_manifest.py | unit (subprocess) |

## Coverage of scripts (in-process, `coverage run -m pytest`)

| Script | Stmts | Miss | Cover |
|---|---|---|---|
| prompt_timeline.py | 133 | 38 | 71% |
| receipt_derivation.py | 120 | 4 | 97% |
| relock_source_lock.py | 124 | 103 | 17% |

Caveat: `relock_source_lock.py` and `verify_kit_manifest.py` are exercised via
subprocess in their tests, so in-process coverage undercounts them; their
behavior is still asserted (17 + 14 tests, including specific-counter assertions).

Scripts with **no tests at all**: apply_a1a2_verdict_correction_20261028.py,
apply_authority_resolution_20261028.py, apply_post_merge_packaging_correction.py,
apply_publication_correction.py, apply_repeatability_findings_20261028.py,
apply_w01_w02_findings_20261028.py, build_dag_graph_html.py, build_docket.py,
build_docket_cockpit.py, build_session_walkthrough_html.py, dag_graph_model.py,
init_master_dossier.py, sync_master_traceability.py, walkthrough_evidence.py,
walkthrough_sections.py, walkthrough_template.py,
write_heartbeat_stall_receipt.py, write_management_continuity_20261025.py,
verify_walkthrough_dom.cjs, verify_walkthrough_html.cjs.

## Negative controls present

- `test_verify_kit_manifest.py`: corrupted digest, altered symlink target,
  recorded-but-absent path, pycache asymmetry — each asserts the specific
  counter that fired.
- `test_relock_source_lock.py`: live-drift class never re-pinned, under any
  invocation; guards the inverted-drift-count regression.
- `test_authorized_scope.py`: guard fails when weakened.
- `test_receipt_derivation.py` (51 tests): derives PR state from dossier so a
  stale literal cannot re-assert itself.

## What is NOT evidenced

- No whole-product assurance. The audit repo's own scripts are mostly untested
  (19 of 21 untested). The 85% floor from the governing contract is not met
  for this repo; it is met only for the offline evidence tool (21 tests,
  91.16% line) and the kit verifier (14 tests, synthetic trees).
- "Candidate 8 tests" (per the obligation record) is not whole-product
  assurance either. Two partial instruments do not compose into a product claim.
- No integration or branch coverage has been measured; only line coverage on
  the three in-process-imported scripts.
- No mutation testing has been run against these tests; a test that passes
  for the wrong reason would not be caught.

## Verdict

O22 stays **open**. The repo has a real, CI-runnable negative-control culture
on its guard scripts, and the guard scripts are the parts that matter most for
correctness. But the 85% floor is not met repo-wide, integration/branch
coverage is unmeasured, and mutation resistance is unproven. Credit claimed:
guard scripts well-tested; everything else unaudited.
"
