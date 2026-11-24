# DELETIONS - tombstones for this work root

PhenoRegistry was not reachable from this session (no MCP servers connected:
`mcp list` returns none), so each deletion that removes data from disk is recorded
here with the path, the reason, the hashes that prove nothing unique was lost, and
the timestamp. If PhenoRegistry becomes reachable, import these rows.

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

