# Shallow-boundary reconstruction — 2026-11-08

## Why

`Sidekick-rb` and `Tasken-rb` are shallow clones whose boundary parent object is
unrecoverable: the upstream repositories (`KooshaPari/Sidekick`, `KooshaPari/Tasken`)
are gone, and the `-archive-20261106` GitHub mirrors do not contain the boundary commit
(verified by direct GitHub commit-object lookup, not by branch listing).

A shallow repo clones locally, because `git clone` copies the shallow file. But a
push is rejected with *shallow update not allowed*, and a `git bundle` of one does
not clone at all, because the bundle format carries no shallow boundary.

## Method

The same procedure used for the 2026-11-06 archives: `git fast-export` followed by
`git fast-import` into a fresh repository, which severs the broken parent link and
makes the boundary commit a root commit.

One flag matters. `--full-tree` is required. Without it, fast-export emits each
commit as a diff against its first parent; for a merge whose first parent is the
missing boundary, that diff cannot be computed and comes out empty, so a file that
existed only via the missing parent is silently dropped. That is exactly what
happened on the first pass: `.github/PULL_REQUEST_TEMPLATE.md`, and only that file,
vanished from the rebuilt Tasken tree. With `--full-tree` each commit carries its
complete tree, no blob can be lost, and the rebuilt tree SHA matches the original
exactly.

## The cost

Commit SHAs are regenerated, because the parent link was severed. The mapping below
is the forensic trail.

## Branch SHA map (old -> new)

```
--- Sidekick ---
main           b9ca25851e73 -> 371b0b330603
pr-111         5c6372c358f8 -> 5950c9547966
pr-116         4b4f98ee7d35 -> 413db8863653
pr-120         c196d228e4ef -> 02c0922939ac
pr-work        a861cfe3b38e -> 5fc203919f6a
--- Tasken ---
main           f28b43191502 -> 20a9821f1729
merge-test     f28b43191502 -> 20a9821f1729
pr-100         cf6cea5d368e -> cb50e81526aa
pr-99          cdc51a3f3b8d -> bc9d010b64a6
pr-99-work     fd22d2120180 -> 7fbcc0d0934e
```

## Tree verification

The work branch trees are unchanged, which is what makes the reconstruction lossless
in content even though the SHAs moved.

| Repo | Work branch | Tree (identical before and after) |
|---|---|---|
| Sidekick-rb | `pr-work` | `936c73c69476f7340034ba8b9f49b208d20afd65` |
| Tasken-rb | `pr-99-work` | `cb2e9941975e255c3f1f6d4c21b4762f473ee507` |

## Where the primary copy lives

- `https://github.com/KooshaPari/Sidekick-rb-archive-20261108`
- `https://github.com/KooshaPari/Tasken-rb-archive-20261108`

Both were verified by a fresh `git clone` from GitHub, checking that the work
branch is present and its tree SHA matches the value above.
