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

## Known deviation from the push checklist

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
