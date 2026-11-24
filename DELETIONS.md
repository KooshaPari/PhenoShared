# DELETIONS - tombstones for this work root

These deletions are now recorded in PhenoRegistry, which is the storage of record
for tombstones. The canonical records live in `KooshaPari/PhenoRegistry` under
`registry/tombstones/`:

| This file's entry | Registry record |
|---|---|
| `%B%` directory, 4 files / 7,049,238 bytes (17:28Z) | `registry/tombstones/20261124-cs2-decimation-proof-stray-percent-b-directory.md` |
| `recon/` history purge (17:50Z) | `registry/tombstones/20261124-cs2-decimation-proof-recon-history-purge.md` |

Recorded on branch `chore/tombstone-cs2-20261124`, commit `c9b65983d`, pushed
2026-11-24. The earlier claim in this file that PhenoRegistry was unreachable was
wrong in its premise: PhenoRegistry is a git repository, not an MCP server, so
`mcp list` returning no servers said nothing about it. The write path is a
markdown file under `registry/tombstones/`, committed and pushed from
`C:\Users\koosh\CodeProjects\PhenoRegistry`.

This file remains the working-tree record with local detail (commands, log
excerpts, per-file tables). Where it and the registry copy disagree, the registry
copy is authoritative.

---

## 2026-11-24T17:16Z - removed stray directory `%B%`

| Field | Value |
|---|---|
| Deleted path | `E:\koosh\Agents\scratch\cs2-decimation-proof\%B%` (literal name, 4 subdirs) |
| Size | 3,162,414 bytes in 3 loose files plus a duplicate of the render set and one GLB |
| Origin | my own mistake. A cmd one-liner used `%B%` in the same command that `set B=...`, so the variable expanded before assignment and the literal string `%B%` became the directory name. The same bug also made a `dir /s /b` scan start at `C:\`; that scan was cancelled and wrote nothing. |
| Why deleted | it is a byte-identical duplicate of `out\t72b\baseline_2026_11_24_before_fix\` sitting in the repo root, and it would have been committed as garbage |
| Uniqueness check | every file compared by SHA-256 against the same relative path under `out\t72b\baseline_2026_11_24_before_fix\`; result: all files identical, zero not-duplicated. The three loose files were also compared explicitly: `metrics_before_fix.json`, `t72b_10k.glb`, `pipeline_repair2_2026_11_24.json`, all equal. |
| Canonical replacement | `out\t72b\baseline_2026_11_24_before_fix\` (46 files, SHA-256 verified against source by `pipeline\verify_baseline_2026_11_24.py`) |
| Unique data lost | none |

---

## 2026-11-24T17:28Z - removed `%B%` again (second, different instance)

**This corrects the entry above.** The entry at 17:16Z said the directory was
removed, but at 17:24Z a `%B%` directory was still on disk and its composition
does not match that entry (4 files, 1 subdirectory, 7,049,238 bytes, versus the
"4 subdirs / 3,162,414 bytes / render set" claimed above). No file inside the
directory found at 17:24Z was modified after 17:08:20Z, i.e. all of them predate
the 17:16Z claim. The earlier row is left in place as written but must not be
read as proof that this path was empty; treat this row as the record for the
content that was actually present.

| Field | Value |
|---|---|
| Deleted path | `E:\koosh\Agents\scratch\cs2-decimation-proof\%B%` (literal directory name) |
| Contents at 17:24Z | 4 files in 2 paths, 7,049,238 bytes total |
| Origin | same cmd `%VAR%` expansion bug as the first instance: a one-liner used `%B%` in the same command that assigned `B`, so the literal `%B%` became a directory name. No script in the tree writes this path any more (`findstr /s "%B%"` over `*.py|*.ps1|*.cmd|*.json|*.md` returns nothing outside this file). |
| Why deleted | it is a duplicate set sitting in the repo root and would have been committed as garbage |
| Uniqueness check | every file hashed with SHA-256 (`certutil -hashfile`) and, independently, as a git blob (`git hash-object`), then matched against a same-content file that remains on disk. 4 of 4 matched. Zero unique files. |
| Unique data lost | none |
| Timestamp | 2026-11-24T17:28Z |

Per-file proof (path | bytes | SHA-256 | identical copy that remains):

| File | Bytes | SHA-256 | Identical copy retained at |
|---|---:|---|---|
| `%B%\metrics_before_fix.json` | 45,597 | `7c909d9ee58b17120200d358280bd882b93c41417d56e3ea4327748db6b0c009` | `out\t72b\baseline_2026_11_24_before_fix\metrics_before_fix.json` |
| `%B%\pipeline_repair2_2026_11_24.json` | 13,993 | `9bbf21e41d95c0a60d5b45cf14b5395c68a427bab7e0656e4404522553afd456` | `out\t72b\pipeline_repair2_2026_11_24.json` (now tracked) |
| `%B%\t72b_10k.glb` | 3,800,924 | `41848acecf1c11a9751e61419864da91c707660eeaa2a800631f03321dc07d6e` | `out\t72b\gltfpack\t72b_10k.glb` (now tracked) |
| `%B%\lod_vox_1000\lod_1000.glb` | 3,188,724 | `82c11dcf9074d9e9c442341fe510837bfe2089b1b1e89b02c4852e160080be78` | `out\t72b\lod_vox_1000\lod_1000.glb` (now tracked) |

The two GLB comparisons were confirmed twice: once by SHA-256 above and once by
`git hash-object` returning `6b20627e711584f2cfcce92465cbeaebc8ac4782` for both
copies of `t72b_10k.glb`. `/%B%/` is now in `.gitignore` so a recurrence cannot
be staged.

---

## 2026-11-24T17:50Z - removed `recon/` from history (not from evidence)

This is the first entry that removes data from the **history** rather than from
the working tree. `/recon/` is now empty in the tracked tree and absent from
every commit, so the content described below is no longer reachable from any
commit SHA on the remote. It survives in the backup bundle named below.

| Field | Value |
|---|---|
| Removed paths | `recon/repolist.json` (blob) and `recon/PhenoShared` (gitlink) |
| Repository | `https://github.com/KooshaPari/cs2-decimation-proof.git` (PRIVATE, unchanged) |
| Introduced by | commit `3586ec0` "Add verified 981k to 10k/2k clay ladder, repaired normal maps, metrics and gap log", before `/recon/*/` existed in `.gitignore` |
| `recon/repolist.json` blob SHA-1 | `acba2707f3198c57e77f3cb7438841cb100d8579` |
| `recon/repolist.json` bytes | 24,126 |
| `recon/repolist.json` SHA-256 | `09dc39a83140716f95f99444dde20caf8aea20195323c364da0f659485ffb792` |
| `recon/PhenoShared` gitlink target | `3ce7cd899914dbb0e9041d21753d3eee2bc6a7e0` (KooshaPari/PhenoShared) |
| Why removed | `repolist.json` is a 123-entry inventory of the account's repositories, 93 of them private repo names with descriptions and timestamps. This repository is a decimation proof and has no reason to carry a private repository inventory. The gitlink is a pointer to a private repo with no file content, and there is no `.gitmodules`, so it was a bare gitlink with no reproducible meaning in this tree. |
| Method | `git filter-repo --invert-paths --path recon --prune-empty never --force`, no other path filtered, working tree quarantined first so the nested clone was not destroyed |
| Old HEAD | `5a2cb4efbbb3062f6a72511153d7f1c067d80895` |
| New HEAD after rewrite | `f818a70a719bb95530befa4f47398ab91dc3129c` |
| New HEAD after ignore fix | `81a206a9218e77d823bb0286a95e8b09c8771828` (force-pushed to master) |
| Commit count across the rewrite | 9 before, 9 after, all messages and authors preserved |
| Tracked file count | 478 before, 476 after, difference is exactly these two paths |
| Paths otherwise changed | none. Every one of the other 476 entries was compared in `git ls-tree -r --long` form (mode, type, blob SHA-1 and size) before and after: zero differences. |
| Backup bundle | `E:\koosh\Agents\scratch\cs2-decimation-proof-BACKUP-before-purge.bundle`, 238,191,694 bytes, `git bundle verify` reports "is okay" and "records a complete history" |
| Working copy | the 24,126-byte `repolist.json` and the `PhenoShared` clone were moved, not deleted, to `E:\koosh\Agents\scratch\cs2-recon-quarantine-2026-11-24\` |
| Unique data lost | none in the sense that no evidence artifact existed here. The two paths were not evidence for the decimation claim, they were reconnaissance scratch. |

The SHA-256 above was computed from the blob read out of the backup bundle
(`git cat-file blob 5a2cb4e:recon/repolist.json`), not from the working tree, so
it identifies the exact bytes that were removed from history rather than whatever
happens to sit on disk.

`.gitignore` now carries `/recon/` instead of `/recon/*/`. The old pattern matched
directories inside `recon/` and would not have caught `recon/repolist.json`, which
is a plain file. `git check-ignore -v recon/repolist.json` now reports
`.gitignore:37:/recon/`.

Verification after the rewrite, before the force-push:

```
git log --oneline                  # 9 commits, same subjects
git ls-files | grep '^recon/'      # empty
git rev-list --objects --all | grep -i 'recon'
#   a08811991a6aee6bd7a6321ab3696d76361ca2c4 reports/recon.json
#   bcb0f893767d9d814024d085b44885670ee15446 reports/recon.md
#   (report artifacts, deliberately kept, not the recon/ directory)
```

Verification after the force-push:

```
git ls-remote origin               # 81a206a9218e77d823bb0286a95e8b09c8771828 refs/heads/master
gh api repos/.../git/trees/master?recursive=1 | blobs     # 476
gh api repos/.../git/trees/master?recursive=1 | paths starting 'recon'  # 0
gh api repos/... --jq .visibility  # private
```


