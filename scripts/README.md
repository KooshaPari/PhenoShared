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

`master-validation-20261017.json` preserves actual PASS and failure receipts. Both `check-package` commands were attempted and fail on missing tracked-distribution `qualification/unit-tests.log`; source manifests were not edited and logs were not fabricated. Retained `pep.py self-test` ran 68 passing kernel tests. Owner-package negatives reject raw evidence tampering, assignment editing without digest rebinding and symlink evidence. These establish the record checks' behavior; they do not qualify the mature browser product.

The one-time `init_master_dossier.py --kit KIT` initializer refuses to overwrite an existing owner folder. The owner records become canonical after initialization; the actual kit renderer generates only its declared reading views. The SFD source JSON independently owns its narrative and progress decomposition, with exact cross-reference rather than a competing editable scorecard.

## Closeout traceability and active links

The canonical JSON now owns requirement_crosswalk, unfinished_obligations, claims, master_criterion_mapping, forecast_components, links and publication_source. The renderer derives the separate JSON reading exports and actual publication.json; there is no hand-edited parallel inventory. `sync_master_traceability.py --kit KIT` updates only the existing PhaseA owner mapping/context and rebinds assignment digests in proposed results; actual kit render/verify remains required. It never locks scope or awards accepted product credit.

The publication receipt binds a previously verified source/build parent and output digests, not its own future commit. The final external append-only receipt binds the later verified remote commit. `link-validation.json` checks actual HTML hrefs, internal anchors, PDF URL annotations and exact pinned Git objects. Public access is not implied for private GitHub sources. Static PDF file rendering and visual inspection cover every final page; screenshots/recordings remain forbidden.
