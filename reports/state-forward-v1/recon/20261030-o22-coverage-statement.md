# Coverage and assurance statement — O22 (2026-10-30)

Obligation: **O22 — Coverage, negative controls and meaningful assurance**
Closure oracle (positive): applicable governing 85% floor with independent
negative controls and meaningful integration/branch coverage.
Closure oracle (negative): mutated wrong behavior/no-op/corruption/bad evaluator
cannot remain green; waive never becomes pass.

## Test inventory (audit repo, as of 2026-10-30)

**Superseded 2026-11-03.** The counts below were accurate on 2026-10-30 and are
retained as history. Current measured state:

| condition | test files | collected | passed | skipped |
|---|---|---|---|---|
| no kit (plain CI) | 29 | 408 | 354 | 59 |
| kit present | 29 | 460 | 406 | 56 |

Both rows are real. The kit-dependent control wrappers collect their
parametrised cases only when the subject is present, so quoting one number
would hide that the same repository measures less when the kit is absent. A
skip is "not measured here", never a pass.

**No line-coverage percentage is quoted.** `coverage` is not installed on the
current host, so the earlier figures (71% / 97% / 17%) cannot be re-measured and
are left as the dated observation they were. An instrument-coverage census was
attempted and DISCARDED: it inspected `sys.modules`, and modules loaded through
`importlib.util.spec_from_file_location` never register there, so it reported
tested control modules as untested. A misleading metric is worse than none.

What is actually known about the gaps, without inventing a number:

- **Tested by a dedicated wrapper, mutation-controlled:** the kit task verifier
  (27 controls), observation extraction (14 tests), the broker account lock
  (8), the worker scope guard (13), atomic publish (8, including a real
  SIGKILL).
- **Tested but only in part:** the six `apply_*` scripts have their shared
  `sub()` unique-match guard covered (11 tests); the individual correction
  payloads are not asserted.
- **Not meaningfully testable here:** `walkthrough_template.py` is static
  markup; `verify_walkthrough_dom.cjs` needs a real browser.
- **Behaviour-equivalence of the two MasterKit refactors** is proven by
  sandboxed output comparison, not by unit coverage.

---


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

Added 2026-11-03: `tests/test_verify_refactor_equivalence.py` (33 tests,
pure, no kit) covers `scripts/verify_refactor_equivalence.py`. That script did
not exist when this statement was written, so it is absent from the "no tests
at all" list below rather than wrongly listed there. Writing those tests found
three soundness defects in the comparator, including one that left **41% of
the output tree's leaf values never compared**; see
`recon/20261103-equivalence-checker-blind-spot.md`.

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
  (19 of 21 untested **as of 2026-10-30**; see the supersession note at the
  top -- this figure is dated, not current). The 85% floor from the governing contract is not met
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
