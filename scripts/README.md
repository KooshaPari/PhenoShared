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
