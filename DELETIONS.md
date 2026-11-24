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
