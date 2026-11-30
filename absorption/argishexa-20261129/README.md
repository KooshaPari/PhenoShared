# Argis + HexaKit absorption arc (2026-11-30)

Complete, loss-unacceptable absorption of 7 KooshaPari source repos into PhenoShared.
Policy (operator/coordinator): **loss is unacceptable, duplicates acceptable** — every
source is preserved as a full tracked-tree snapshot even where content already exists in
PhenoShared. Full git history + every ref lives in `refs/absorbed/<name>/*` on `origin`.

## Per-source snapshots (each `absorption/<name>-source-20261129/`)

Blob-level comparison is against `origin/main` at the base commit `4b5a770e4`. A blob
"already present" means an identical blob SHA exists anywhere in the PhenoShared tree
(i.e. content already absorbed); "novel" means the exact bytes are new to the repo.

| ord | source repo | default | sha | files | already present | blob-novel | novel (real-module) |
|-----|-------------|---------|-----|-------|-----------------|-----------|---------------------|
| a | argis-extensions-preserved-20261114 | main | e688474e | 1629 | 1181 | 448 | 445 |
| b | audit-snapshot-argis | main | 16ed7075 | 1613 | 1173 | 440 | 437 |
| b | audit-snapshot-HexaKit | main | b4a34e21 | 3308 | 2777 | 531 | 524 |
| c | zz-argis-extensions | audit/snapshot-20260916 | 1f50b695 | 304 | 295 | 9 | 9 |
| c | zz-HexaKit | audit/snapshot-20260916 | 856c62de | 358 | 341 | 17 | 17 |
| d | argis-extensions | main | 833be4c4 | 1626 | 1176 | 450 | 447 |
| d | hexakit | main | 914022e0 | 3794 | 3173 | 621 | 611 |

Each source directory carries `MANIFEST.json` with source repo, sha, timestamp, ref-tip
count, file-level delta, and top novel directories.

### Reading of the gem sweep

- The `zz-*` repos are audit snapshots: **295/304 and 341/358 files already present**, so
  they contribute essentially nothing new (9 and 17 novel source files). They are preserved
  for provenance only.
- `argis-extensions`, `argis-extensions-preserved-20261114`, `audit-snapshot-argis` are
  nearly the same fork at three points: ~1,176-1,181 of ~1,626 files already in PhenoShared
  (`crates/argis-extensions` from the prior partial absorb). Their ~448 novel files are the
  real delta worth reviewing.
- `hexakit` (3,794 files) and `audit-snapshot-HexaKit` (3,308) overlap heavily with
  `crates/hexa-kit`; novel deltas 621 / 531 files.

## Ref preservation (already pushed)

All branches/tags/PR refs of all 7 repos were fetched into `refs/absorbed/<name>/*` and
pushed to `origin`: 19 tip SHAs verified present, 0 misses. Listing: `refs/<name>.txt`
in the arc work dir.

## Disposition

- Archive (leave ARCHIVED): `argis-extensions`, `hexakit` — done per coordinator policy;
  repository deletion deferred to operator.
- Other 5 (`hexakit` already listed; plus `argis-extensions-preserved-20261114`,
  `audit-snapshot-argis`, `audit-snapshot-HexaKit`, `zz-argis-extensions`, `zz-HexaKit`):
  **no deletion without per-repo operator authorisation** — names/visibility listed in the
  arc report for a delete decision.

## Out of scope / untouched

Tracera, zz-ref-HeliosLite, zz-aa-dep-AirLock, and any rb-archive repo were not touched.
