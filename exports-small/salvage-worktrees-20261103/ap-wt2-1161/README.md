# Salvage — AgilePlus worktree ap-wt2/1161

Captured 2026-11-03 during a disk reclamation pass, immediately before the
worktree at `~/.cache/ap-wt2/1161` was removed.

The worktree was sitting in the middle of an unresolved merge with three
conflicted paths:

- `.github/workflows/coverage.yml`
- `Cargo.lock`
- `deny.toml`

## Contents

| File | What it is |
|---|---|
| `status.txt` | `git status --porcelain` at capture time |
| `worktree-vs-HEAD.patch` | `git diff HEAD --binary` — the full working-tree delta including conflict markers |
| `HEAD.txt` | commit the worktree was on |
| `branch.txt` | branch name |
| `MERGE_HEAD.txt` | the commit being merged in, if the merge was still open |
| `conflicted/` | verbatim copies of the three conflicted files, conflict markers intact |

## Restore

```bash
git -C /Users/kooshapari/CodeProjects/Phenotype/repos/AgilePlus worktree add \
  /Users/kooshapari/CodeProjects/temp/restore-1161 \
  chore/gitignore-agileplus-db-and-pre-commit-timestamp-hook

cd /Users/kooshapari/CodeProjects/temp/restore-1161
git merge $(cat /Users/kooshapari/CodeProjects/Exports/salvage-worktrees-20261103/ap-wt2-1161/MERGE_HEAD.txt)
# then copy the conflicted files back from conflicted/ if wanted
```

The branch itself was already on the remote before the worktree was removed, so
no committed work was lost — only this uncommitted merge state, which is what
these files record.
