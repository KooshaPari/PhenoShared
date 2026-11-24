# Remote

| Field | Value |
| --- | --- |
| Remote URL | https://github.com/KooshaPari/cs2-decimation-proof.git |
| Visibility | PRIVATE |
| Default branch | master |
| First pushed SHA | `2cc19bd1e5caed7da4abd5946bde3f6542976126` |
| Pushed at | 2026-11-24T17:37:16Z |
| Transfer size | 243.04 MiB across 476 tracked blobs |
| Largest tracked blob | `out/epic_body/work.blend1` at 30.72 MB (limit 100 MB) |
| LFS | not used |

## What is in the remote tree

The tracked tree only. 476 blobs, no file over 50 MB, so no LFS and no
GitHub size limit is involved.

Excluded by `.gitignore` and confirmed absent from the remote:

- `assets/sketchfab/` — 233.81 MB of third-party CC BY 4.0 GLBs. Verified 0
  entries in the remote recursive tree.
- `recon/*/` working trees, `out/**/lod_*/*.fbx`, `out/**/lod_*/tex/*_normal.png`,
  `*.blend1` created after the ignore rule, `pipeline/venv/`, `tools/`,
  `__pycache__/`.

## Known deviation from the push checklist (resolved 2026-11-24T17:50Z)

**Status: resolved by the history rewrite recorded at the end of this file.**
The deviation below described the state at the first push (`2cc19bd`). `recon/`
has since been removed from every commit and force-pushed away. The text is kept
as written so the record shows what was true at that time and what was decided.

The checklist asked to verify that `recon` is absent from the remote tree. It is
**not** absent, because `recon` is committed history, not untracked content:

```
recon/PhenoShared    commit (gitlink)  3ce7cd899914dbb0e9041d21753d3eee2bc6a7e0
recon/repolist.json  blob              24126 bytes
```

- `recon/PhenoShared` is a gitlink to GitHub private repo
  `KooshaPari/PhenoShared`. It carries no file content, only a commit SHA. There
  is no `.gitmodules`, so it exists in the tree as a bare gitlink.
- `recon/repolist.json` is a 123-entry snapshot of the account's repos with
  `description`, `isPrivate`, `nameWithOwner`, `updatedAt`. 93 of those entries
  are private repos.

Both were committed before `/recon/*/` was added to `.gitignore`, so the ignore
rule only stops new working-tree content; it cannot untrack what is already in
history. Un-tracking them now would produce a new commit but would leave the
blobs in `2cc19bd`, where they remain fetchable.

Exposure currently: the repo is PRIVATE, so this content is readable only by the
account owner. No third party can read it and no repository was made public.

If the intent is that the account's private repo inventory must never sit in this
repo at all, that needs an authorized history rewrite (fresh squashed history,
force-push) or removing the file with a follow-up commit plus accepting that
`2cc19bd` still contains it. Neither was authorized for this push and neither was
performed.

## Verification commands

```sh
git ls-remote origin
# 2cc19bd1e5caed7da4abd5946bde3f6542976126        HEAD
# 2cc19bd1e5caed7da4abd5946bde3f6542976126        refs/heads/master

gh repo view KooshaPari/cs2-decimation-proof --json visibility,defaultBranchRef,pushedAt
# {"defaultBranchRef":{"name":"master"},"pushedAt":"2026-11-24T17:37:16Z","visibility":"PRIVATE"}

gh api repos/KooshaPari/cs2-decimation-proof/contents --jq '.[].name'
# assets, out, pipeline, recon, reports, research, logs, ... (see root listing)
```

`git rev-parse HEAD` locally equals the remote `refs/heads/master` SHA.

## History rewrite, 2026-11-24T17:50Z

The history of `master` was rewritten exactly once, on 2026-11-24, to remove
`recon/` entirely. This is recorded here so nobody reads the old SHAs and assumes
the current ones are linear descendants.

| Field | Value |
| --- | --- |
| Reason | `recon/repolist.json` (24,126 bytes, a 123-entry account repo inventory with 93 private repo names) and the `recon/PhenoShared` gitlink were committed before `/recon/*/` was ignored, and this repository should not carry a private repo inventory at all |
| Old HEAD | `5a2cb4efbbb3062f6a72511153d7f1c067d80895` |
| New HEAD | `81a206a9218e77d823bb0286a95e8b09c8771828` |
| Intermediate HEAD after the filter only | `f818a70a719bb95530befa4f47398ab91dc3129c` |
| Commits before / after | 9 / 9, subjects and authors unchanged |
| Tracked blobs before / after | 478 / 476, the 2 removed are `recon/repolist.json` and `recon/PhenoShared` |
| Everything else | identical. Each remaining entry compared in `git ls-tree -r --long` form before and after, zero differences in mode, type, blob SHA-1 or size |
| Method | `git filter-repo --invert-paths --path recon --prune-empty never --force` |
| Push | `git push --force-with-lease=master:5a2cb4ef... origin master`, reported `+ 5a2cb4e...81a206a master -> master (forced update)`. No bare `--force` was used. |
| Repository status | still PRIVATE, not deleted, not renamed. Visibility checked after the push: `gh api ... --jq .visibility` returns `private`. |
| Backup | `E:\koosh\Agents\scratch\cs2-decimation-proof-BACKUP-before-purge.bundle`, 238,191,694 bytes, verified by `git bundle verify` before any rewrite. The old history is recoverable from it. |
| Quarantined working copy | `E:\koosh\Agents\scratch\cs2-recon-quarantine-2026-11-24\` holds the removed `repolist.json` and the `PhenoShared` clone. Moved, not deleted. |
| Tombstone | see the 2026-11-24T17:50Z entry in `DELETIONS.md`, including the SHA-256 of the removed file computed from the bundle |

Anyone who had a clone of `5a2cb4e` must re-clone or hard-reset onto the new
history. This repo was minutes old and private at the time, so no other consumer
is expected. The old commit remains fetchable from GitHub by SHA for a while,
which is normal for unreachable objects after a force-push; the backup bundle is
the durable copy.

Post-rewrite remote verification:

```sh
git ls-remote origin
# 81a206a9218e77d823bb0286a95e8b09c8771828        HEAD
# 81a206a9218e77d823bb0286a95e8b09c8771828        refs/heads/master

gh api repos/KooshaPari/cs2-decimation-proof/contents --jq '.[].name'
# .gitignore BRIEF.md DELETIONS.md EXPERIMENT_2026-11-24.md PROOF_10k_5k.pdf
# PROOF_10k_5k_VERIFY.txt README.md REMOTE.md REPAIR_2026-11-24.md
# T72B_REPORT.md VERIFY_2026-11-24.md assets blender_count_all.py
# blender_count_destroyed.log blender_counts.txt
# blender_counts_repair_2026_11_24.txt blender_triangle_count_independent.py
# inventory_filtered.csv logs metrics.json metrics_after_fix_2026_11_24.json
# out pipeline reports research triangle_count_local.py
# (no `recon`)

gh api 'repos/KooshaPari/cs2-decimation-proof/git/trees/master?recursive=1' \
  --jq '[.tree[]|select(.type=="blob")]|length'
# 476

gh api 'repos/KooshaPari/cs2-decimation-proof/git/trees/master?recursive=1' \
  --jq '[.tree[]|select(.path|startswith("recon"))]|length'
# 0

gh api repos/KooshaPari/cs2-decimation-proof --jq .visibility
# private
```

## Licence evidence push, 2026-11-24T18:05Z

| Field | Value |
| --- | --- |
| Commit | `83a040dbabc4b50aef4cb77263d4574e159692d6` |
| Parent | `49cc0c4` (no rewrite, fast-forward) |
| Subject | Capture licence evidence for both disputed assets: CC BY 4.0 each |
| Files | 26 changed, 1,357 insertions, 25 deletions; 19 new files under `assets/license/`, plus `pipeline/probe_glb_license_2026_11_24.py` |
| Remote check | `git ls-remote origin refs/heads/master` returns `83a040dbabc4b50aef4cb77263d4574e159692d6`, equal to local `HEAD` |
| Byte integrity | `assets/license/.gitattributes` marks `*.html`, `*.json`, `*.headers`, `*.txt` as `-text`, so checkout cannot rewrite the captured bytes. Staged blobs were compared to the downloaded bytes file-by-file (`git cat-file -p :<path>` SHA-256 equal to the working file) before commit |

No third-party geometry was added: `assets/sketchfab/` is still gitignored, and the 981k STL and the
139.6 MB GLB stay local. The recorded licence values (`hashes.txt`, both sidecars) were re-verified
after the commit with zero mismatches across 22 entries.

