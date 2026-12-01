# Absorption coverage record: argis-extensions, zz-argis-extensions, hexakit, zz-HexaKit (+ preserved-20261114)

Date: 2026-12-01
Lane: absorb-argis-hexakit-to-phenoshared
Scope: prove every source git blob is durably present in `KooshaPari/PhenoShared` before the five
source repos are deleted. This directory records the proof; it is the artifact behind the
`SAFE_TO_DELETE` verdicts.

## Method (blob-SHA, not filename)

Coverage is measured on git **blob SHAs**. For each source mirror, the set of blob SHAs reachable
from all of its refs is intersected with the set of blob SHAs reachable from the destination's
**origin-published** refs:

  destination set = blobs reachable from `origin/main`
                    UNION blobs reachable from the source's `refs/absorbed/*` on origin

Every `refs/absorbed/*` ref below was confirmed present on the GitHub origin via
`git ls-remote origin`, and its tip commit and sampled blobs were confirmed retrievable via the
GitHub git API (`.../git/commits/<sha>`, `.../git/blobs/<sha>` -> 200). So "covered" means the blob
is reachable from a ref that exists on the public origin, not merely in a local clone.

## Verdicts

| source | total blobs | via origin/main | via refs/absorbed | missing | verdict |
|---|---:|---:|---:|---:|---|
| argis-extensions | 2333 | 1937 | 396 | 0 | SAFE_TO_DELETE |
| argis-extensions-preserved-20261114 | 1611 | 1611 | 0 | 0 | SAFE_TO_DELETE |
| zz-argis-extensions | 298 | 298 | 0 | 0 | SAFE_TO_DELETE |
| hexakit | 2879 | 2879 | 0 | 0 | SAFE_TO_DELETE |
| zz-HexaKit | 326 | 326 | 0 | 0 | SAFE_TO_DELETE |

All five sources: 100% coverage, 0 missing blobs.

## `argis-extensions` detail (the only source with blobs outside origin/main)

`crates/argis-extensions/` on main holds the semantic home and covers 1937 of 2333 blobs (the
`main` tip tree). The remaining 396 blobs exist only on four non-main branches and are preserved
durably on origin under `refs/absorbed/argis-extensions/heads/*` (see `source-refs.tsv`). Those 396
blobs resolve to 84 distinct paths at the branch tips:

- 38 net-new paths: absent from the semantic home (`crates/argis-extensions/`) and absent from main
  root. Mostly CI workflows, grade-report raw files, a `bin/bifrost` shim and the
  `melosviz-wt/wp-33-tauri-scaffold/` Tauri scaffold. Preserved in `refs/absorbed/argis-extensions/*`
  (not materialized into main; no semantic home exists and duplicating them would be a dump).
- 46 colliding paths: present on main with different content. Main's canonical version wins per the
  semantic-merge rule; the divergent branch version is preserved in `refs/absorbed/argis-extensions/*`.

Full breakdown: `argis-extensions-divergent-paths.tsv`. Raw 396-blob id list:
`tip-missing-on-main.argis-extensions.txt`.

## Merge decisions / landing paths

- `argis-extensions-preserved-20261114`, `zz-argis-extensions`, `hexakit`, `zz-HexaKit`: fully
  present on `origin/main` already; no action.
- `argis-extensions` main tip: present at `crates/argis-extensions/` on main; no action.
- `argis-extensions` non-main branch content (396 blobs): retained at
  `refs/absorbed/argis-extensions/heads/*` on origin. Nothing to merge into main (46 collide with
  canonical, 38 are CI/scaffold artifacts with no semantic home).

## Deletion gate

All five sources: **SAFE_TO_DELETE**. Re-verify at any time with:

    git -C PhenoShared rev-list --objects origin/main refs/absorbed/argis-extensions/* | ...
