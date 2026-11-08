# Tasken-rb archive — 2026-11-08

Reconstructed from the shallow clone recovered in `~/CodeProjects/temp` on
2026-11-08, during the clear-out of `~/CodeProjects/temp` and
`~/CodeProjects/Exports`.

## Why this repository exists

The upstream `KooshaPari/Tasken` repository is gone. The `Tasken-archive-20261106` mirror on
GitHub carries the upstream main history but **not** the preserved work branch.
The source clone was shallow and its boundary parent object is unrecoverable.

Before this reconstruction, the only self-contained copy of the `pr-99-work` branch
was a file in `~/CodeProjects/temp`, which is a volatile directory.

## What was done

`git fast-export --full-tree` followed by `git fast-import`, which severs the
unrecoverable shallow-boundary parent link and turns the boundary commit into a
root commit. The result is a complete, self-contained repository.

**Commit SHAs are regenerated.** The work branch `pr-99-work` moved from the original SHA
to a new one, because the parent link was severed.

**Content is identical.** The `pr-99-work` tree SHA is `cb2e9941975e255c3f1f6d4c21b4762f473ee507` both before and after the
reconstruction, so every file is byte-for-byte the same.

## Verification

This repository was checked by a fresh `git clone` from GitHub, confirming the
work branch is present and its tree SHA matches the value above.

## Second copy

The same history is in
`https://github.com/KooshaPari/exports-temp-archive-20261108` under
`git-bundles/Tasken-rb.git.tar.gz`, and the full reconstruction record, including
the old -> new SHA map, is in that repository under
`forensics/shallow-rebuild-20261108.md`.
