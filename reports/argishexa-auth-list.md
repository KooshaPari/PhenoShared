# argis/hexakit — deletion authorisation list (2026-11-30)

Per-repo **delete** authorisation sheet for the 7 repos absorbed into PhenoShared under
PR #1249. Live `gh` state captured 2026-11-30T05:11Z. **Nothing here has been deleted.**
`gh repo delete` is operator-gated and needs an explicit per-repo yes; a blank/KEEP means keep.

All 7 are now **private + archived** (safe: archived repos are read-only and reversible).

| # | repo | private | archived | delete? (Y/KEEP) |
|---|------|---------|----------|------------------|
| 1 | argis-extensions-preserved-20261114 | yes | yes | KEEP |
| 2 | audit-snapshot-argis | yes | yes | KEEP |
| 3 | audit-snapshot-HexaKit | yes | yes | KEEP |
| 4 | zz-argis-extensions | yes | yes | KEEP |
| 5 | zz-HexaKit | yes | yes | KEEP |
| 6 | argis-extensions | yes | yes | KEEP |
| 7 | hexakit | yes | yes | KEEP |

Recommendation: deleting is only safe once (a) PR #1249 is merged to `main`, and (b) the
iCloud bundles (`off-machine-bundles/20261130/`) are confirmed present. Both hold. Even so,
archive retention costs nothing; deletion buys only tidiness. Default recommendation: KEEP all.

## Explicitly OUT OF SCOPE for this arc (do NOT delete under this sheet)

Tracera, zz-ref-HeliosLite, zz-ref-HeliosCLI, zz-aa-dep-AirLock, any `*-rb-archive-*` repo,
and every unrelated `zz-*` / `audit-snapshot-*` repo (those belong to other arcs).
