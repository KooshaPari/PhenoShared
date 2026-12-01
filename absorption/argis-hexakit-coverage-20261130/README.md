# Absorption coverage record: argis-extensions, zz-argis-extensions, hexakit, zz-HexaKit (+ preserved-20261114)

Date: 2026-12-01
Lane: absorb-argis-hexakit-to-phenoshared
Scope: prove every source git blob is durably present in `KooshaPari/PhenoShared` (reachable from
`refs/heads/main` itself) before the five source repos are deleted. This directory records the
proof; it is the artifact behind the `SAFE_TO_DELETE` verdicts.

## Method (blob-SHA, not filename)

Coverage is measured on git **blob SHAs**. For each source mirror, the set of blob SHAs reachable
from all of its refs is compared with the set of blob SHAs reachable from the destination's
**`origin/main`** (after the remediation below). `refs/absorbed/*` is treated as a secondary copy,
not the proof, because those refs can be pruned. The proof must survive ref cleanup, so the target
is: every source blob reachable from `origin/main`.

## Verdicts (post-remediation)

| source | total blobs | reachable from origin/main | from refs only | missing | verdict |
|---|---:|---:|---:|---:|---|
| argis-extensions | 2333 | 2333 | 0 | 0 | SAFE_TO_DELETE |
| argis-extensions-preserved-20261114 | 1611 | 1611 | 0 | 0 | SAFE_TO_DELETE |
| zz-argis-extensions | 298 | 298 | 0 | 0 | SAFE_TO_DELETE |
| hexakit | 2879 | 2879 | 0 | 0 | SAFE_TO_DELETE |
| zz-HexaKit | 326 | 326 | 0 | 0 | SAFE_TO_DELETE |

All five sources: 100% of blobs reachable from `origin/main`, 0 missing, 0 dependent on
`refs/absorbed/*`.

## Remediation applied (argis-extensions)

The first record left 396 argis-extensions blobs reachable only via `refs/absorbed/*`. Analysis of
that gap: of the 396, only **87 are tip-reachable** (current files at a branch tip) and **309 are
history-only** (intermediate historical versions with no present file). Two actions were required
to move the proof onto `refs/heads/main`:

1. **Tip net-new materialized at real paths.** The 38 net-new paths (113 literal `(branch, path)`
   pairs, since 11 paths carry two or more distinct blob versions across branches) are committed
   under `absorption/argis-extensions-branches-20261130/<branch>/<path>/`. Each file's blob SHA is
   byte-identical to the source branch blob. Full mapping: `netnew-provenance.tsv`
   (branch, original_path, landed_path, blob_sha; 113 rows, 0 mismatches).
2. **Full history grafted (tree unchanged).** To make the 309 history-only blobs reachable from
   `refs/heads/main` without dumping foreign files into the tree, main received a
   `git merge -s ours --allow-unrelated-histories` of the six argis-extensions branch heads on
   origin (`refs/absorbed/argis-extensions/heads/*`). The merge records those commits as parents
   so all 2333 argis-extensions blobs are reachable from main, while main's working tree is
   unchanged by the merge (tree equals the tip-landing commit). This is the minimal way to satisfy
   "every blob reachable from refs/heads/main" with no bundle, no archive, and no tree pollution.

## Collisions (main content is never overwritten)

46 paths exist on main with different content than on a branch. Per the semantic-merge rule, main's
canonical version wins; the divergent branch version is **not** merged into main's canonical path.
Instead every collision is recorded with **both** blob SHAs in `argis-extensions-collisions.tsv`
(path, main_location, main_blob, branch, branch_blob; 82 rows = one row per distinct divergent
branch blob). The divergent blobs remain reachable from main via the history graft.

## Files in this directory

- `coverage.csv` - per-source verdict table (the machine-readable summary).
- `netnew-provenance.tsv` - the 113 tip net-new files, branch -> landed path -> blob SHA.
- `argis-extensions-collisions.tsv` - 82 divergent branch blobs vs main, both SHAs.
- `argis-extensions-divergent-paths.tsv` - path-level classification (net-new vs collide).
- `source-refs.tsv` - the `refs/absorbed/*` refs used as the secondary copy.
- `tip-missing-on-main.argis-extensions.txt` - the original 396 missing blob SHAs.

## Deletion gate

All five sources: **SAFE_TO_DELETE** - re-verify with:

    git -C PhenoShared rev-list --objects origin/main | awk 'NF>=2{print $1}' \
      | git -C PhenoShared cat-file --batch-check='%(objectname) %(objecttype)' \
      | grep ' blob$' | awk '{print $1}' | sort -u > /tmp/main_blobs.txt
    # intersect with the source's own rev-list --objects blob set; expect 0 missing
