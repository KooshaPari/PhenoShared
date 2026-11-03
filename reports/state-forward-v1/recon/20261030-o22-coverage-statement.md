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

**Updated again 2026-11-03** (the walkthrough-contract lane). Measured on the
current host with no kit present:

| condition | test files | collected | passed | skipped | xfailed |
|---|---|---|---|---|---|
| no kit (plain CI) | 35 | 538 | 482 | 60 | 2 |

The kit-present row is **not re-measured**: the kit is not on this host, so
quoting a number for it here would be a guess. The 460/406/56 row above is the
last real measurement of that condition and is left as it was.

Both kinds of row are real. The kit-dependent control wrappers collect their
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
- **Tested by a dedicated wrapper, mutation-controlled (added 2026-11-03):**
  the two walkthrough contract verifiers. `verify_walkthrough_html.cjs` (20
  tests) and `verify_walkthrough_dom.cjs` (7 tests) are covered by
  `tests/test_verify_walkthrough_html.py` and
  `tests/test_verify_walkthrough_dom.py`, over a shared fixture
  (`tests/walkthrough_fixture.py`) that builds the subject with the
  repository's OWN generator rather than a hand-written page, so the fixture
  cannot silently disagree with the real page.
  - The subject is a real page with a real inline `<script>`, built with the
    three genuinely live inputs stubbed (herdr pane matrix, git/evidence
    timeline, operator prompt record). Those three are host state, not
    repository content; every claim the verifiers actually check comes from
    committed repository content and is exercised for real.
  - The hermetic verifier's 39 checks are each broken in the PAGE and the
    **specific** check that owns the claim must fire. Ten such page
    mutations, each caught by exactly the check that owns it.
  - The DOM verifier's browser leg **skips** where there is no Chrome; the
    no-browser preflight (missing file, missing browser, page with no graph)
    runs everywhere and is not allowed to pass.
  - The DOM verifier also had a real defect fixed: a stale `CHROME_BIN` used
    to kill the process with an unhandled Node `'error'` event naming no
    browser. It now refuses cleanly and names the binary.
- **Not meaningfully testable here:** `walkthrough_template.py` is static
  markup.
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

Added 2026-11-03: `tests/test_verify_walkthrough_html.py` (20 tests) and
`tests/test_verify_walkthrough_dom.py` (7 tests) cover the two walkthrough
contract verifiers. `verify_walkthrough_html.cjs` and
`verify_walkthrough_dom.cjs` are therefore **removed from the "no tests at
all" list below** -- they are no longer untested, and leaving them there
would be a stale claim of exactly the kind this statement has already had to
correct once.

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
write_heartbeat_stall_receipt.py, write_management_continuity_20261025.py.

(`verify_walkthrough_dom.cjs` and `verify_walkthrough_html.cjs` were on this
list until 2026-11-03 and have been removed for the reason given above.)

## Negative controls present

- `test_verify_kit_manifest.py`: corrupted digest, altered symlink target,
  recorded-but-absent path, pycache asymmetry — each asserts the specific
  counter that fired.
- `test_relock_source_lock.py`: live-drift class never re-pinned, under any
  invocation; guards the inverted-drift-count regression.
- `test_authorized_scope.py`: guard fails when weakened.
- `test_receipt_derivation.py` (51 tests): derives PR state from dossier so a
  stale literal cannot re-assert itself.
- `test_verify_walkthrough_html.py` (20 tests): each of the verifier's 39
  honesty checks is broken in a real generated page and the **specific** check
  that owns the claim must fire — a fabricated DONE badge, a broken S1..S7
  spine, an invented association edge, an unstamped derived edge, a removed
  caveat, a smoothed authorization verdict, missing prompt rows, a pane
  map that disagrees with its own table, a hardcoded "my pane" claim, a
  missing stage, a truncated render. Meta-controls then neuter the verifier
  itself (empty its failure list) and an always-failing variant, and assert
  the suite can tell them apart from the real one.
- `test_verify_walkthrough_dom.py` (7 tests): the browser leg skips where
  there is no Chrome; the no-browser preflight runs everywhere. A neutered
  DOM verifier cannot report a pass.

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
- Mutation testing has been run against **some** of these tests, not all:
  the kit task verifier, observation extraction, the broker account lock, the
  worker scope guard, atomic publish, the refactor-equivalence comparator and
  now the two walkthrough contract verifiers are mutation-controlled. The
  rest of the suite is not, so a test that passes for the wrong reason there
  would not be caught.

## Verdict

O22 stays **open**. The repo has a real, CI-runnable negative-control culture
on its guard scripts, and the guard scripts are the parts that matter most for
correctness. But the 85% floor is not met repo-wide, integration/branch
coverage is unmeasured, and mutation resistance is unproven. Credit claimed:
guard scripts well-tested; everything else unaudited.
"
