# Legacy migration input: Desk (KOOSHAPARI-DESK)

Storage of record for the retired legacy Herdr (herdr-legacy) migration inputs, the
post-retirement removal evidence, and the scheduled-task backup XMLs from 2026-11-24.

**repository visibility: PRIVATE (KooshaPari/herdr-fleet); infrastructure identifiers committed unredacted by decision**

Because this repository is private, infrastructure identifiers (Tailscale endpoint
`kooshapari@100.112.14.98`, per-machine agent descriptors, Windows SID
`S-1-5-21-257966176-1189734195-700740566-1001`, and the `KOOSHAPARI-DESK` host name) are
committed **unredacted by decision**, not by oversight. A future reader should know this was a
deliberate choice made under a confirmed `gh repo view KooshaPari/herdr-fleet --json
visibility,isPrivate` => `{"visibility":"PRIVATE","isPrivate":true}` check, so that if this
repository is ever made public, these identifiers need a deliberate redaction pass.

## Contents

| Path | Bytes | SHA-256 | What it is |
| --- | --- | --- | --- |
| `residue-tree-manifest.json` | 47,107 | `03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a` | Per-file SHA-256 manifest of the post-retirement Temp residue tree (161 entries) |
| `desk-removal-manifest-desk-20261126-062210.json` | 10,132 | `40ab7fa755ff24209fd809085952f9a6f44cd9c2803c9a2017fa37bde2a74574` | Removal-lane per-file manifest of the removed 0.9.5 install |
| `desk-herdr-install-manifest-20261126.txt` | 3,674 | `4c17aee3bd0dd00a72177ee759f32f1d796487eff0b67381534687849955d579` | Removal-lane text manifest of the removed 0.9.5 install |
| `tombstone-desk-legacy-install.md` | see file | see `README` below | Removal tombstone for the 0.9.5 install and the lifecycle VBS |
| `OPERATOR-DIRECTIVE-legacy-herdr-retired.md` | see file | see `README` below | The operator directive that retired legacy Herdr |
| `task-backups/*.xml` | see table below | see table below | Scheduled-task definitions captured 2026-11-24 07:08 |

`residue-tree-manifest.json` is committed **byte-exact** as captured. Its SHA-256 is therefore
`03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a` and any modification to it
breaks the removal lane's independent verification. Ancillary facts (visibility, credential gate,
byte-count reconciliation) live in this README, never inside the manifest.

## Credential gate

credential gate: high-confidence secret-form files (sk-, pk-, ghp_, github_pat_, AKIA, xox, JWT, BEGIN PRIVATE KEY) = 0. An assigned-value scan reports 22 files / 80 assignment occurrences, counted by two different scans of the same text; every hit is in the same false-positive class (the word 'token' used as a TUI colour token in herdr-radar statusline config backups, e.g. token = "#a1b2c3"). `hermes.toml`'s 'sudo password' is a UI string-match rule only, not a stored password. Residue tree text is safe to commit as text except herdr-validator.exe.

### Independent re-scan note (2026-11-26, this lane)

The coordinator's 22-hit assigned-value figure was re-verified independently with a
word-boundary-anchored regex over all 160 committed text files of the residue tree. The re-scan
produced **80 assigned-value matches**, all in
`herdr/plugins/hhdebb.herdr-radar/backups/config.toml.2026-11-22T06-23-08-431Z` and
`.../config.toml.2026-11-22T06-24-09-310Z`, and all of them are the same false positive class:
`token = "$space_logo_claude"`, `token = "$space_working_claude"`, `token = "$title_idle_fresh"`,
`token = "$title_idle_stale"`. These are TUI colour tokens in the herdr-radar statusline config,
not secrets. **The coordinator's conclusion (0 high-confidence secrets, residue text safe to
commit) is confirmed; only the hit count differs, because the anchored scan matches each
assignment occurrence rather than each distinct file.** No high-confidence secret form was found
in any file.

A separate unbounded `sk-` scan over the `herdr-research` worktree returned 2 candidate files;
both were inspected and are **false positives**: Markdown anchor slugs such as
`#task-delegation-to-other-coding-agents` and `#ask-an-agent-to-finish-setup`, where the literal
substring `sk-` is produced by the tail of the word `task-`. No credential is present.

## Byte-count reconciliation (corrected)

The coordinator's brief stated the residue tree text was **941,525 bytes** excluding
`herdr-validator.exe`. The true figure is **130,305 bytes**.

| Quantity | Bytes | Basis |
| --- | --- | --- |
| Manifest entries | 161 | `residue-tree-manifest.json` |
| Total bytes of all 161 entries | 942,337 | sum of `bytes` in the manifest |
| `herdr-validator.exe` (1 entry) | 812,032 | manifest entry |
| **Text entries (160)** | **130,305** | 942,337 - 812,032 |
| Coordinator's stated text total | 941,525 | brief, 11-26 14:58 |
| **Discrepancy** | **811,220** | 941,525 - 130,305 |

The discrepancy is an arithmetic slip in the brief: 941,525 is 942,337 **minus 812**, i.e. the
subtraction used the value `812` rather than `812,032`. The coordinator's own quoted exclusion
figure was the correct `812,032`-byte `herdr-validator.exe`, so the intended arithmetic was
942,337 - 812,032 = **130,305**. The manifest itself is correct and was not modified.

`herdr-validator.exe` is **never committed**: manifest entry and hash only, by explicit
coordinator instruction.

## Task backups captured 2026-11-24 07:08

All seven files are byte-exact copies. **Encoding note:** every one of these files is stored as
**UTF-8 with a BOM** (`EF BB BF 3C`), and each XML declaration reads
`encoding="UTF-16"`. The `encoding=` declaration describes the Windows Task Scheduler XML
schema, not the on-disk byte encoding of this backup copy. The bytes are preserved exactly as
captured and were not transcoded.

| File | Bytes | SHA-256 | Status |
| --- | --- | --- | --- |
| `herdr-facade-20261114-0708.xml` | 1,355 | `48fef0b19f4cd792527bf54562dce02e9f10dc304b8500812dd853e51ecbae5d` | **LEGACY - removal target** |
| `HerdrServerMedium-20261114-0708.xml` | 1,387 | `a36c7a39f92e04a88ecd0ca8dca69ad7ad9e6ed4e22e6d2cf70114028aea24d3` | **LEGACY - removal target** |
| `imbridge-boot-20261114-0708.xml` | 1,491 | `b33145701c0b97f994080be063f4927a7bb619be4b4d26df60bc7bc5d7c261b0` | live unrelated task - NOT a removal target |
| `JcodeClosureHourly-20261114-0708.xml` | 1,260 | `eba3a0129d70036bc36ce4f3fb1779bbcee8fc03de63087ca46b55c5e7d5b3b4` | live unrelated task - NOT a removal target |
| `TraceraAgentsSnap-20261114-0708.xml` | 1,565 | `e14235287361a93b81d38a45449e408415e9bd3195f4f86790ef116532da1952` | live unrelated task - NOT a removal target |
| `W-bridge1-20261114-0708.xml` | 1,194 | `d8fe0fd926746ff88905478a9293da194823ddea0177a7daf44eb49265179154` | live unrelated task - NOT a removal target |
| `W-bridge2-20261114-0708.xml` | 1,194 | `1ac869af439868ed18777fe17a76a15cd7ba4b4e6a6c3512f6049b5043e6f394` | live unrelated task - NOT a removal target |

### The two legacy tasks differ in trigger semantics

`HerdrServerMedium` and `herdr-facade` are **not** equivalent, and the difference matters:

| Task | Logon type | Trigger | Action |
| --- | --- | --- | --- |
| `HerdrServerMedium` | `InteractiveToken` | `LogonTrigger` on `KOOSHAPARI-DESK\koosh` | `wscript.exe //B //NoLogo "C:\Users\koosh\AppData\Local\herdr-lifecycle\server-hidden.vbs"`, working dir `C:\Users\koosh\AppData\Roaming\herdr` |
| `herdr-facade` | `S4U` | `LogonTrigger` on `kooshapari-desk\koosh` | `cmd.exe /c set FACADE_TRUSTED_USER=kooshapari@gmail.com && "C:\Program Files\nodejs\node.exe" "C:\Users\koosh\AppData\Local\herdr-facade\facade.mjs"` |

The **S4U** logon type in `herdr-facade` fires on every logon **without needing an interactive
session**, which makes the facade task the more dangerous of the two. Its target directory
`C:\Users\koosh\AppData\Local\herdr-facade` and `C:\Users\koosh\AppData\Roaming\herdr` are both
absent today, so it is dormant in the present state; but **importing it after restoring those
paths would re-arm legacy behaviour.**

The two legacy task definitions (`HerdrServerMedium`, `herdr-facade`) are ABSENT NOW (`schtasks /query /tn` exits 1 for both; no task file exists under `C:\Windows\System32\Tasks`). They were recorded NOT FOUND when the removal lane enumerated launch surfaces. Whether either pre-existed on this host is UNRECORDED. Re-registration remains PROHIBITED by operator directive, and any extracted copy is contraband.

The pre-removal definition is recorded here as text for evidentiary purposes. It remains
syntactically usable with `schtasks /create /xml` if extracted, so re-registration is
**PROHIBITED by operator directive** rather than impossible by construction.

Note the distinction once, because it governs this whole repository: policy prohibition and
technical impossibility are different protections, and evidence preservation almost always
weakens the second while relying on the first.

The five other task XMLs belong to live, unrelated tasks. They are **not** removal targets and
are **not** described as removed anywhere in this repository.

## Re-exposure vectors

Two committed artifacts can re-arm legacy Herdr if imported. Both are Task Scheduler XML
definitions captured 2026-11-24 07:08 and both are syntactically valid and importable.

| Artifact | Task Scheduler URI | Import command |
| --- | --- | --- |
| `task-backups/herdr-facade-20261114-0708.xml` | `\herdr-facade` | `schtasks /create /tn \herdr-facade /xml <path>` |
| `task-backups/HerdrServerMedium-20261114-0708.xml` | `\HerdrServerMedium` | `schtasks /create /tn \HerdrServerMedium /xml <path>` |

Facts a reader needs:
- Repository access implies the ability to re-arm legacy Herdr. This repository is private
  (`KooshaPari/herdr-fleet`, `visibility=PRIVATE`), which is one control, not a guarantee.
- Import alone is INERT. Both tasks reference scripts that are absent today:
  `C:\Users\koosh\AppData\Local\herdr-facade\facade.mjs` (facade task) and
  `C:\Users\koosh\AppData\Local\herdr-lifecycle\server-hidden.vbs` (ServerMedium task).
  Both paths were confirmed absent after removal. Re-arming legacy Herdr requires BOTH
  importing the definition AND recreating the referenced script. The second step is the
  observable one.
- These XMLs are present in commit 51dd829f686821d70e457d006cfd49c5f610535b and remain
  retrievable from that commit's history. Moving or reformatting a later copy does not remove
  them from history. The operator directive prohibition - not the file format or the storage
  location - is the control that prevents re-registration.
- Standing prohibition: legacy Herdr must not be reinstalled, restarted, re-registered or run
  on any host. See `OPERATOR-DIRECTIVE-legacy-herdr-retired.md`.

## Related records

- The tombstone `tombstone-desk-legacy-install.md` covers the removed
  `C:\Users\koosh\.herdr` tree (8 files / 29,142,134 bytes) and
  `C:\Users\koosh\AppData\Local\herdr-lifecycle` (1 file / 159 bytes), both deleted
  2026-11-26 06:22:43 local (2026-11-26T13:22:43Z).
- The 29 MB payload itself is **never committed**. Manifest and text only.
- PhenoRegistry tombstones for these removals are owned by another lane; this repository records
  the evidence, not the registry entries.