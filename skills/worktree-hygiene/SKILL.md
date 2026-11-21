---
name: worktree-hygiene
description: >-
  One git worktree per agent under the Agents roots, with create, verify,
  push, remove and prune rules that leave no uncommitted or orphaned work.
when-to-use: >-
  Use before an agent starts isolated edits, when two agents would touch the
  same repository, when cleaning up finished lanes, or when a worktree may be
  stale, detached or dirty.
---

# worktree-hygiene

A worktree is isolation, not a backup. If it is not committed and pushed, it
does not exist.

## 1. Placement (hard rule)

```
C:\Users\koosh\Agents\worktrees\<repo>\<branch>      # speed-sensitive, C: free
E:\koosh\Agents\worktrees\<repo>\<branch>            # bulky / C: below threshold
```

- Never inside the repository, the home root, `C:\Windows`, or a project tree
  that merely looks like source.
- Never inside `%TEMP%` for anything that must survive a reboot.
- `<branch>` is a single path segment. Flatten slashes: `feat/auth` becomes
  `feat-auth`. Windows cannot have `:` or `?` in a path; sanitise before create.
- Pick E: instead of C: when C: free is below 500,000,000,000 bytes (see
  `placement-policy`) or the lane produces large build artefacts.
- Two agents never share one worktree. If you are about to `cd` into someone
  else's lane, stop and create your own.

## 2. Create

```sh
git -C E:\koosh\CodeProjects\myrepo fetch origin
git -C E:\koosh\CodeProjects\myrepo worktree add ^
  C:\Users\koosh\Agents\worktrees\myrepo\feat-auth ^
  -b feat-auth origin/main
git -C C:\Users\koosh\Agents\worktrees\myrepo\feat-auth status -sb
git -C E:\koosh\CodeProjects\myrepo worktree list
```

On POSIX, drop the `^` line continuation and use `/` paths. Requirements:

1. The branch name is yours and unique. Do not reuse a branch another agent
   has checked out somewhere; `git worktree add` will refuse, and that refusal
   is a signal to pick a different name, not to force.
2. Start from the intended base (`origin/main`), not whatever dirty HEAD the
   main checkout happens to have.
3. Immediately verify `git rev-parse --abbrev-ref HEAD` inside the new worktree.
4. Record the absolute worktree path in the ledger and in the pane labels
   (`repo`, `branch`).

If a worktree already exists for your task, verify it is yours and clean, then
reuse it. Do not create a second lane for the same work.

## 3. Work discipline

- Commit as you go. Small commits are cheap; a 300-file diff is not reviewable
  and not recoverable.
- Never run `git checkout`/`switch` inside a worktree to "borrow" another
  branch. Create another worktree.
- Never `git clean -fdx` or `git reset --hard` in a worktree that may contain
  someone else's uncommitted work. Check `git status --porcelain` first, and
  never discard changes you did not make.
- Do not commit generated junk. `.hx/`, `node_modules/`, `dist/` belong in
  `.gitignore`.
- Keep the main checkout clean: do edits in your worktree, not in the canonical
  clone.

## 4. Finish gate (before you claim done)

```sh
git -C <wt> status --porcelain          # must be empty
git -C <wt> log --oneline @{u}..HEAD    # must be empty after push
git -C <wt> push -u origin <branch>
git -C <wt> status -sb                  # ahead/behind must be clean
```

- If push fails, say so explicitly and record why. A local commit is one disk
  failure away from gone.
- If you cannot push (no remote, no credentials), write the patch and the
  commit hashes into the ledger so the work is recoverable, and tell the
  operator.
- Never leave a worktree in detached HEAD. `git switch -c <branch>` or attach
  to the intended branch.

## 5. Remove and prune

Only after the finish gate and after merging/cherry-picking:

```sh
git -C E:\koosh\CodeProjects\myrepo worktree remove ^
  C:\Users\koosh\Agents\worktrees\myrepo\feat-auth
git -C E:\koosh\CodeProjects\myrepo worktree prune
git -C E:\koosh\CodeProjects\myrepo worktree list
```

- `worktree remove` refuses a dirty worktree. That refusal means "commit or
  rescue first", not "add --force". Never `--force` over another agent's work.
- After pruning, `git worktree list` must show only live lanes. Orphans are a
  defect.
- Delete the branch only after it is merged and pushed.
- Do not `rm -rf` a worktree path; let git unregister it, then confirm the
  directory is gone (or empty of tracked data).

## 6. Stuck-lane triage

| symptom | check | action |
|---|---|---|
| `worktree add` says branch already checked out | `git worktree list` | pick another branch, or take over the existing lane only if it is yours |
| worktree missing from disk | `git worktree list` | `git worktree prune`, recreate |
| detached HEAD | `git status -sb` | `git switch <branch>`; if no branch, `git switch -c <name>` |
| dirty with unknown edits | `git status --porcelain`, `git diff` | stop; treat as someone else's work; surface it |
| huge untracked build dir | `git status --porcelain`, disk usage | add to `.gitignore`, move bulky output to `E:\koosh\Agents\scratch` |

## 7. Reporting

Report per lane: repo, worktree path, branch, base commit, last commit,
`status --porcelain` result, pushed yes/no. Anything less is not a handoff.
