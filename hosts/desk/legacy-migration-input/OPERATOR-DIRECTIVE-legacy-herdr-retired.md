# Operator directive (mirror): legacy Herdr is RETIRED

**Mirror location (Desk-local, copy of record for this lane):**
`C:\Users\koosh\Agents\scratch\herdr-parity-20261124\OPERATOR-DIRECTIVE-legacy-herdr-retired.md`

**Mirrored on:** 2026-11-26, by the Desk removal+tombstone lane (`parrot`,
`session_parrot_1795701513336_4364c60d6cd58d3e`).

---

## The directive

Legacy Herdr was retired by operator directive, verbatim:

> "kill all legacy herdr or dupl hc"

> "uninstall legacy herdr from all devices"

**Directive issued:** 2026-11-26T07:26:46.559Z (2026-11-25 23:26:46 -0800).

## Standing rules

1. **Never reinstall** legacy Herdr on any device.
2. **Never restart** legacy Herdr. There is no legitimate reason to start it.
3. **Never re-register** legacy Herdr (registry entry, scheduled task, service, Run key, or
   Startup-folder entry).
4. **Never fall back** to legacy Herdr as a workaround, even if HC is degraded or a migration
   appears blocked. If HC is broken, that is a bug to fix in HC, not a reason to resurrect a
   retired product.
5. **Do not use** legacy Herdr as an intermediate step in any migration.

## What is live instead

**HC (`herdr-core` / `herdr-app`) is the live surface.** It is the only sanctioned herdr runtime.

- `C:\Users\koosh\AppData\Local\Programs\herdr-core\herdr-core.exe` — core daemon
  (`connect`, `serve`, `hold` subcommands)
- `C:\Users\koosh\AppData\Local\Programs\herdr-app\herdr-app.exe` — the app shell, launched by
  the operator-owned scheduled task `StartHerdrApp` on logon. This task is **not** a legacy
  surface and must not be disabled or removed.
- `C:\Users\koosh\AppData\Local\Programs\herdr-core\hc.exe` — the `hc` CLI

**The `Servy` service** (`C:\ProgramData\Servy\Servy.Host.exe`) and the `ocgo-pool` service are
operator-owned and unrelated to legacy herdr. They were found during the legacy launch-surface
sweep and deliberately left untouched.

## Legacy version lineage

The retired legacy line was versioned `0.9.x` (the release removed on 2026-11-26 was
`0.9.5-x86_64-pc-windows-msvc`). HC is versioned `0.1.22` and is a different product with a
different runtime. Do not conflate the two version schemes.

## Why this mirror exists

The legacy Herdr 0.9.5 install and its lifecycle VBS were written onto this Desk on
**2026-11-26 00:49:30** and **2026-11-26 00:53:19** local respectively, which is **after** the
directive above was issued and **after** the operator's own legacy removal. That install was a
**policy violation by the agent lane that performed it**, not a legitimate restore.

Both artifacts were deleted on **2026-11-26 06:22:43 local**, and every launch surface that
could restart them was enumerated and found empty. The full audit trail, including per-file
SHA-256 for the removed content, is in:

- Tombstone text: `C:\Users\koosh\Agents\scratch\herdr-parity-20261124\tombstone-desk-legacy-install.md`
- Full report: `C:\Users\koosh\Agents\scratch\herdr-parity-20261124\desk-removal-tombstone-20261126.txt`
- Manifest: `C:\Users\koosh\Agents\scratch\herdr-parity-20261124\manifest-desk-20261126-062210.json`
  (SHA-256 `40ab7fa755ff24209fd809085952f9a6f44cd9c2803c9a2017fa37bde2a74574`)
- Hash-verified preserved copy:
  `C:\Users\koosh\Agents\scratch\herdr-parity-20261124\desk-herdr-install-preserved-20261126\`

This mirror exists so that any future agent on this host reads the directive from a Desk-local
path rather than reconstructing it from memory, and so that a legacy herdr install on this host
is recognised immediately as a violation rather than being treated as a normal repair task.
