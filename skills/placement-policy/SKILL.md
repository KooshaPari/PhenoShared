---
name: placement-policy
description: >-
  Decide where work lives: C: versus E:, the 500,000,000,000-byte threshold,
  the only legal scratch roots, and the pre-flight for large artefacts.
when-to-use: >-
  Use before creating any project, worktree, build output, dataset, archive or
  scratch directory, and whenever disk space or a bulky artefact is involved.
---

# placement-policy

Disk placement is a correctness issue here: agents have filled a terabyte with
abandoned preallocated files. Check before you write.

## 1. Roots

| kind | C: | E: |
|---|---|---|
| project | `C:\Users\koosh\CodeProjects` | `E:\koosh\CodeProjects` |
| agent scratch | `C:\Users\koosh\Agents\scratch` | `E:\koosh\Agents\scratch` |
| worktrees | `C:\Users\koosh\Agents\worktrees` | `E:\koosh\Agents\worktrees` |
| short-lived temp | `%TEMP%` (small files only) | - |

Nothing new goes directly in `C:\Users\koosh`, the repository root, `C:\WSL`,
or beside unrelated source.

## 2. Measure first

Windows (PowerShell 5.1 compatible):

```powershell
(Get-PSDrive C).Free                                   # bytes
[math]::Round((Get-PSDrive C).Free / 1e9, 1)            # decimal GB
[math]::Round((Get-PSDrive E).Free / 1e9, 1)
Get-Volume -DriveLetter E | Format-List DriveLetter,FileSystemLabel,Size,SizeRemaining
```

POSIX:

```sh
df -B1 /                      # Linux
df -B1 /mnt/e 2>/dev/null     # adjust mount point
df -k /                       # macOS (512-byte blocks on some systems; use -k = 1KiB)
```

Interpretation:

- Threshold: **500,000,000,000 bytes free on C:** (500 GB decimal).
- At or above: speed-sensitive source, builds and caches may stay on C: where
  the speed benefit is real. Bulky data, weights, archives, old work and
  low-I/O output still go to E:.
- Below: all new work goes to E:, and existing work on C: is scheduled for
  relocation into the mirrored layout. Do not merely redirect new writes.

Verify E: is the intended volume before writing: a drive letter is not an
identity. Check the label and the volume id, and confirm the path exists. If E:
is missing, full, or the wrong volume, record the blocker and defer the large
allocation. Never silently fall back to a large write on C:.

## 3. Scratch roots (only these)

```
C:\Users\koosh\Agents\scratch\
E:\koosh\Agents\scratch\
%TEMP%            # small, short-lived files only
```

Scratch is volatile: anything there may be deleted at any time. Keep
reproducible inputs elsewhere, and never point a deliverable at a scratch path.
`git worktree` checkouts are not scratch and not backups; they live under
`Agents\worktrees`.

## 4. Large artefacts (anything over 5 GB)

Before creating:

1. State the expected size and the absolute target path in your message.
2. Confirm the target volume has at least **2x** that size free.
3. Confirm the path is inside a declared scratch root or an intentional backup
   root such as `E:\WSL-migration-backups\`.
4. Prefer streaming writes that fail on short space over a preallocated
   full-size shell (`truncate`, `fallocate`, `SetLength`, `New-VHD -Fixed`).
5. Record the artefact in the ledger: path, expected size, purpose, owner.

If the operation aborts: delete the partial output immediately and say so. An
abandoned 347 GB preallocated shell looks exactly like real data to the next
agent. Verify by content, never by length alone; preallocation makes length
meaningless.

## 5. Relocation rules

When C: crosses the threshold:

1. Inventory first: list candidates with size, git status, hidden files,
   ignored build products, uncommitted changes.
2. Classify each as project or scratch, and map it to the mirrored path on E:.
3. Check destination capacity (2x if preallocating is avoidable; otherwise
   ensure it fits with headroom).
4. Coordinate with active writers and other agents. Never move files under a
   running build or an agent's open worktree.
5. Copy, verify by content, then remove the verified source. Do not leave full
   duplicate payloads on C:.
6. Never blindly delete or `Move-Item` a live directory. Prefer a compatibility
   junction only if it resolves to E:; a junction that keeps payload on C: is
   not a fix.
7. Verify after: paths resolve, `git status` matches, representative build and
   run workflows still work.

Do not move the Windows profile, installed applications, system directories,
credentials, or live WSL virtual disks as part of workspace relocation; those
need their own procedure and authorization.

## 6. Quick checklist

- [ ] C: free measured in bytes, not "looks fine"
- [ ] E: identity confirmed, path inside the mirrored root
- [ ] target inside a legal root (project/scratch/worktree)
- [ ] >5 GB: size stated, 2x headroom, ledger entry, streaming write
- [ ] no preallocated shell left behind on abort
- [ ] no new files directly in home, repo root, or `C:\WSL`
