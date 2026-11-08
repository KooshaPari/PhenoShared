# Phenotype work-branch archives — 2026-11-08

Durable copies of work branches whose upstream repositories were deleted, plus
the bare mirrors and worktree snapshots they were reconstructed from.

Every branch here was, at some point, the only self-contained copy of that work.

## What is here

| Path | What it is |
|---|---|
| `repaired-bundles/` | 8 cloneable git bundles, one per repository. The originals in `KooshaPari/work-archive-20261105` pass `git bundle verify` and **fail `git clone`**, because the bundle format carries no shallow boundary; these are the repaired reconstructions, and all 8 were verified by a fresh `git clone` before upload. |
| `mirrors/<repo>/<branch>` | Bare `git clone --mirror` snapshots of the same six repositories on 2026-11-08, pushed here as branches so they are cloneable without unpacking anything. |
| `worktree-snapshots/` | Working-tree tarballs taken 2026-11-08. Note: these carry **zero `.git` entries**, so they preserve file contents but not history. The history is in the branches and bundles. |
| `inventories/` | The worktree inventory TSVs the snapshots were taken from. |

## Repositories covered

`Eventra-rb`, `PhenoFastMCP-rb`, `PhenoProc-rb`, `phenotype-landing-rb`,
`PhenoVCS-rb`, `Pine-rb`, `Quillr-rb`, `Sidekick-rb`, `Stashly-rb`,
`Stashly-rb2`, `Tasken-rb`, `zz-rich-cli-kit-rb`.

## The four that needed separate reconstruction

`Sidekick-rb` (`pr-work`, `a861cfe3b`) and `Tasken-rb` (`pr-99-work`,
`fd22d2120`) have their own repositories, because their upstreams
(`KooshaPari/Sidekick`, `KooshaPari/Tasken`) are gone and neither the
`-archive-20261106` mirrors nor the worktree tarballs contained the branch:

- https://github.com/KooshaPari/Sidekick-rb-archive-20261108
- https://github.com/KooshaPari/Tasken-rb-archive-20261108

`PhenoProc-rb` and `zz-rich-cli-kit-rb` have no durable repaired reconstruction
at all; their work branches survive only inside the non-cloneable bundles in
`KooshaPari/work-archive-20261105`.

## Restoring

A repaired bundle:

```bash
git clone repaired-bundles/Quillr-rb.bundle Quillr-rb
git -C Quillr-rb branch -a      # work-64, work-71, work-74, work-82, pr-64, pr-71, pr-74, pr-82
```

A mirror:

```bash
git clone --branch mirrors/PhenoFastMCP/main https://github.com/KooshaPari/phenotype-archives-20261108.git PhenoFastMCP
```

## Method

Bundles and mirrors were reconstructed with `git fast-export --full-tree`
followed by `git fast-import`, which severs an unrecoverable shallow-boundary
parent link and makes the boundary commit a root commit. **Commit SHAs are
regenerated** where the link was severed; tree content is unchanged. The
`--full-tree` flag is required: without it, a merge whose first parent is the
missing boundary exports an empty diff and silently drops any file that existed
only via that parent, which is how `.github/PULL_REQUEST_TEMPLATE.md` was lost
on a first attempt at `Tasken-rb`.
