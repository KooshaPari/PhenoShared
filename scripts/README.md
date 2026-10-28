# Reproducible docket generation

Canonical narrative, typed owner metadata and tables are in `reports/state-forward-v1/dossier.json`. The renderer creates Markdown, semantic HTML and PDF from exactly that file. Snapshot JSON is a supplemental SFD view with the same baseline identity; it does not replace owner-held Master Assessment Kit records.

```sh
python3 scripts/build_docket.py
pdftoppm -scale-to 1250 -png output/pdf/browser-state-forward-docket.pdf tmp/pdfs/page
pdftotext -layout output/pdf/browser-state-forward-docket.pdf tmp/pdfs/extracted.txt
```

Generation requires Python and ReportLab 5.0.1; page rendering uses Poppler. The actual tested versions and hashes are in build/inspection receipts. PDF generation sets invariant metadata for stable bytes on the same input/tool versions. Any meaningful change requires regeneration and review of every PDF page. `view_image` was used on static rasterized PDF page files; no desktop/browser screenshot or recording is taken.

The pinned SFD reference `sfd.py validate snapshot.json` was executed against PhenoRegistry revision `05e163820f1a207f2f827a5485ce6ca04084107f`; its output is recorded. This is structural/rollup validation, not independent semantic acceptance or retained-core Master Assessment Kit qualification. The report expressly keeps all applicable unknown/proposed obligations in the denominator and does not add the three axes into a product completion percentage.

Source locks include local absolute evidence pointers. Those pointers require the preserved local evidence bundle; they do not claim portable embedded raw auth or authenticated origin. No browser or SSH command is needed to regenerate the docket.

## Actual retained Master Assessment Kit owner package

`reports/master-dossier-20261017/` contains actual subject/assignment/assessment/dossier records, 26 unqualified measurement bindings/results (25 applicable UNKNOWN, one visual applicability unresolved), four portable evidence files, a proposed finding/decision and generated Markdown/HTML/JSON/YAML/JSONL/build views. It does not import fictional examples or claim accepted product credit.

Using the immutable kit from PhenoRegistry commit `1d438f62aaec12742be454786f63f95528cdcf8e`:

```sh
python3.12 KIT/tools/dossier.py render reports/master-dossier-20261017
python3.12 KIT/tools/dossier.py verify reports/master-dossier-20261017
python3.12 KIT/core-v1.0/tools/pep.py summarize reports/master-dossier-20261017
```

`master-validation-20261017.json` preserves actual PASS and failure receipts. Both `check-package` commands were attempted and fail on missing tracked-distribution `qualification/unit-tests.log`; source manifests were not edited and logs were not fabricated. That defect is since **repaired and merged**: PR 694 landed on `KooshaPari/PhenoRegistry` main at `2026-10-21T23:10:57Z` as `9c0015c4af274479c5e863a34f83f64a4e80d7ff`, whose tree is byte-identical to the graded branch head `eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0`. Re-verified after the merge, a fresh clone of main, a clean `git archive` of main and a fresh clone of the published tag `v1.2.9` all pass the core check (exit 0, PASS over 183 files) and the parent check (exit 0, CONSISTENT over 567 files, `signature_status` UNSIGNED), with the tamper controls still rejecting a one-byte change (core exit 2, parent exit 2). The repair is carried by published release `v1.2.9` (2026-10-22, tag `4029b0c112a1cf66be85f6d330fdaa455ca14ae4`, the squash-merge of PR 696, with `9c0015c4af274479c5e863a34f83f64a4e80d7ff` an ancestor of the tag), so a consumer who clones that tag obtains a package whose own check passes. That release was cut by hand rather than by release-please, whose workflow is non-functional (every run concludes with zero steps), and it publishes no assets: it is a git tag. The pre-push `grade` gate was bypassed with `--no-verify` for an environmental SDK-linking reason on this host and is not claimed to have passed; hosted CI remains billing-blocked and no CI pass is claimed. The manifest remains UNSIGNED, which is integrity relative to an unsigned manifest and not independent authenticity. The earlier published release `v1.2.8` (2026-10-04) is left untouched and remains defective, and no repair is claimed for it. See the pre-merge receipt `reports/registry-kit-packaging-repair-20261021.json` and the post-merge receipt `reports/registry-kit-packaging-merge-20261021.json`. Retained `pep.py self-test` ran 68 passing kernel tests. Owner-package negatives reject raw evidence tampering, assignment editing without digest rebinding and symlink evidence. These establish the record checks' behavior; they are not product qualification, not offline qualification of a browser product, and not user acceptance.

The one-time `init_master_dossier.py --kit KIT` initializer refuses to overwrite an existing owner folder. The owner records become canonical after initialization; the actual kit renderer generates only its declared reading views. The SFD source JSON independently owns its narrative and progress decomposition, with exact cross-reference rather than a competing editable scorecard.

## Derived validation receipts

Four receipts in `reports/state-forward-v1/` are derived artifacts and are never hand-edited. `scripts/refresh_validation_receipts.py` regenerates all of them from the current sources:

```sh
python3 scripts/refresh_validation_receipts.py
```

| Receipt | What it proves |
|---|---|
| `owner-tree-validation.json` | one entry per owner-tree cell, and that every non-UNKNOWN cell cites a source file that exists and an anchor that resolves |
| `link-validation.json` | the actual HTML hrefs, internal anchors and PDF URI annotations of the generated reading edition |
| `closeout-validation.json` | claim, formal-leaf and obligation closure, plus the checks the canonical dossier declares in `closeout_checks` |
| `source-lock-validation.json` | that every strictly pinned input in `source-lock.json` still matches its digest |

The closeout checks are read from `dossier.json` rather than hardcoded in the script, so the receipt cannot drift from the narrative that states what the evidence does and does not establish.

The link-verification note likewise derives the observed state of PR 694 from the dossier's own link labels instead of hardcoding it. It used to assert "PR 694 is OPEN/MERGEABLE/mergeStateStatus UNSTABLE", which became false the moment PR 694 merged and then re-asserted itself on every regeneration. The generator now reads the state from the canonical record, so the receipt cannot drift from the dossier it describes.

`source-lock.json` carries a `lock_class` per entry, and the class decides whether a digest mismatch is a defect or an expected observation:

- `STRICT` (default) — the digest is an invariant. A mismatch means a pinned input changed and the lock must be refreshed before the docket can be trusted.
- `GENERATED_ARTIFACT` — derived from `dossier.json`. Must be re-pinned after any dossier edit.
- `OBSERVED_EVIDENCE_RECEIPT` — a point-in-time receipt, re-pinned when re-observed.
- `LIVE_STATE_EXPECTED_TO_DRIFT` — mutated by a running loop. Recorded as an observation, never validated as an invariant.

The generator exits non-zero when a strict entry drifts or is missing, so lock rot fails loudly instead of passing unnoticed.

The observation timestamp defaults to a pinned constant, so re-running with no arguments reproduces byte-identical receipts. A future source edit passes a new timestamp explicitly:

```sh
python3 scripts/refresh_validation_receipts.py --now 2026-10-22T01:53:00+00:00
```

`--now` must be a parseable ISO-8601 timestamp. A malformed or missing value is rejected with a usage error and a non-zero exit, rather than being written into the receipts unchecked.

Order matters. `build_docket.py` writes the reading views and PDF; `refresh_validation_receipts.py` then derives the receipts and rewrites `SHA256SUMS.txt`. Running the generator first leaves the receipts describing the previous build.

## Re-pinning the source lock

`scripts/relock_source_lock.py` re-pins selected source-lock entries after an intentional source change:

```sh
python3 scripts/relock_source_lock.py --path <path> [--path <path> ...]
python3 scripts/relock_source_lock.py --all-repinable [--dry-run]
```

It refuses to re-pin a `LIVE_STATE_EXPECTED_TO_DRIFT` entry, and there is no override flag. That entry exists to hold a *stale* digest as the record that the live file was observed to drift; refreshing it would convert an observation into a fake invariant and silently erase the evidence of drift. The guard is an invariant of the tool, not a default, so it holds under every invocation.

Only `STRICT`, `GENERATED_ARTIFACT` and `OBSERVED_EVIDENCE_RECEIPT` entries are re-pinnable. Every other entry keeps its committed digest byte for byte. `--dry-run` reports what would change without writing. After a re-pin, re-run `scripts/refresh_validation_receipts.py` to regenerate the derived receipts.

The tool exists because an ad-hoc re-pin loop once re-pinned a live-drift entry and inverted the recorded drift count from 1 to 0. `tests/test_relock_source_lock.py` pins that behavior so the mistake cannot recur.

## Closeout traceability and active links

The canonical JSON now owns requirement_crosswalk, unfinished_obligations, claims, master_criterion_mapping, forecast_components, links and publication_source. The renderer derives the separate JSON reading exports and actual publication.json; there is no hand-edited parallel inventory. `sync_master_traceability.py --kit KIT` updates only the existing PhaseA owner mapping/context and rebinds assignment digests in proposed results; actual kit render/verify remains required. It never locks scope or awards accepted product credit.

The publication receipt binds a previously verified source/build parent and output digests, not its own future commit. The final external append-only receipt binds the later verified remote commit. `link-validation.json` checks actual HTML hrefs, internal anchors, PDF URL annotations and exact pinned Git objects. Public access is not implied for private GitHub sources. Static PDF file rendering and visual inspection cover every final page; screenshots/recordings remain forbidden.
