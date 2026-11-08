# ABSORB — session_chipmunk_1793856780245_575c4667303b0212

Handoff for `jcode --resume session_hedgehog_1793580253047_b06f427380a97602`.
Read this in full before touching the desk. Everything below is measured, not inferred.
Recovered with `promptscrape scrape` (46 real human prompts, source: jcode).

---

## 1. The original intent (prompt 1, verbatim)

> my desktop (tailscale openssh to accress) is unbearably slow and unresponsive. as is
> network, and the 2 hdds there, those 2 hdds are also supposedly failing but i do bleieve
> an be repaired. this is a must as repalcing them is 5x the cost of what it would be in a
> normal non high edemand market so its a non option. help fix and triage all over there

**Target:** `ssh desk` (kooshapari-desk, 100.96.135.160). Windows 11 build 28120.3393,
Ryzen 7 5800X (8c/16t), 63.9 GB RAM.

**Constraint that shapes everything:** drives cost 20–30 $/TB for old/slow/used units and
2–3× that new. Replacement is a non-option. The job is to make failing hardware survivable,
not to buy out of it.

---

## 2. Intents distilled from the 46 prompts

1. **Fix responsiveness** (root cause, not symptoms).
2. **Triage both HDDs** — are they repairable or dying?
3. **Fix the network** slowness.
4. **Fan out to subagents** — operator objected to serial work. Provider directives went
   through three corrections: `minimax/minimax-m3.1-flash` → "WRONG, OPENAI COMPAT IS NOW
   WIRED TO OMNIROUTE, USE THE ACTUAL NATIVE MINIMAX PROV" → finally `opencode-go:beam-free`.
5. **User data strategy:** GDrive/iCloud as long-term store with FS-view clients on both
   Mac and desk. Local disks for rebuildables only.
6. **Repair-first on E:** (option 2b), reformat only after data is moved off.
7. **Then:** "why delete the vhdx", "vs cleaning/shrinking → lobbing to G or C",
   "why does the vhdx have so many GB? walk me through inventory as tree of file/GB",
   "print as mcq", then **"B"** — chosen route.
8. **Close-out:** absorb this session's intents so the pane can be killed.

Operator style to respect: terse (`go`, `.`, `u.`), expects autonomous execution, and
challenges reasoning ("why cant you run that yourself"). Answer directly; do not pad.

---

## 3. Verified hardware truth (do not re-derive)

| Disk | Vol | Size | Free | SMART |
|---|---|---|---|---|
| Samsung 980 PRO NVMe | C: | 1861 GB | **183.1 GB** | healthy |
| WDC WD10EZEX HDD | D: | 931 GB | **49.1 GB** | Realloc 257, Pending 3, OfflineUnc 10, **CRC 0**, 42,974 h |
| ST2000DM008 HDD | E: | 1862 GB | 1209.5 GB | Realloc **20,616**, ReportedUnc **22,717**, Pending **360**, OfflineUnc **360**, **CRC 0**, 3,114 bad-block events/7d |
| Samsung 960 NVMe | G: | 465 GB | **87.6 GB** | healthy |

- **CRC = 0 on both HDDs → media failure, not cabling.**
- E: `HealthStatus=Warning`, `OperationalStatus="Full Repair Needed"`, NTFS **Dirty**.
- **chkdsk on E: FAILED**: reached 60% (6,730,200/8,439,188), collapsed to ~0.5 units/sec,
  hung in kernel I/O (CPU frozen at 135.2 s across 45 s, unkillable). Log:
  `C:\Users\koosh\chkdsk-E.log` (220,124 bytes). E: is NOT repaired.
- **BitLocker**: D:/E:/G: are BitLocker (XTS-AES 128). Auto-unlock is **unreliable** — all
  three returned LOCKED after the first reboot despite reporting "Automatic Unlock: Enabled".
  No `.BEK` file exists anywhere; recovery passwords are escrowed to the Microsoft account.
  Reboot may require the 48-digit key.

---

## 4. Root cause (measured)

WSL2 disk `D:\WSL\FedoraLinux-44-active\ext4.vhdx` (747 GB logical, SPARSE) sat on D: — a
95%-full, mildly-degraded 7200 rpm HDD. Measured: queue depth 14, **202 ms** avg write,
1.2% idle; inside WSL **45.9% iowait**, load 16.0 on 16 cores. Second cause: commit charge
hit 148.4/175.9 GB with **1.3 GB** free physical.

---

## 5. State of every task

### DONE / verified

| # | Task | Evidence |
|---|---|---|
| 1 | Triage CPU/IO/memory | iowait 45.9% → 0.6% idle; free RAM 1.3 → ~12 GB |
| 2 | Real SMART on both HDDs | table above |
| 3 | WSL CPU/RAM cap | `.wslconfig` `processors=12`, `autoMemoryReclaim=gradual`; `nproc`=12 verified. Backup `C:\Users\koosh\.wslconfig.bak-20261105-011847` |
| 4 | BitLocker lockout recovered | all 4 vols unlocked + mounted. **Durability unproven** (see §3) |
| 5 | Keep-alive tasks re-enabled | 10 Ready. **`WSL-Fedora-KeepAlive` is NOT_FOUND** and was not restored — it is the task that defeated shutdown |
| 6 | chkdsk attempted | attempt real (log 220 KB), repair FAILED |
| 7 | Guest shrink | see §6 |

### IN FLIGHT at handoff

- `fc.service` (WSL) still running: deleting `omniroute-*-witness-*`,
  `herdr-pr8-validation-*`, `browser-qualification`, `cdpdiag`, `builds`, `bin`, `go`,
  and volume `omniroute-data-test`. Log `/root/final-clean.log`.
- **Reclaimed inside guest so far: 583 GB → 183 GB** (400 GB freed). Host D: unchanged at
  49.1 GB because the sparse vhdx cannot shrink in place.

### BLOCKED / outstanding

- **The chosen route is B**: finish shrinking, then
  `wsl --manage FedoraLinux-44 --move C:\WSL`.
  **Blocker:** C: has 183.1 GB free and the guest is 183 GB — no headroom. Need guest
  ≤ ~160 GB, or C: must gain space first. `--move` requires the distro stopped, and a
  keep-alive task will restart it (see §7).
- **E: disposition**: no unique source on E: (0 modified tracked files across
  AgilePlus/Apisync/Authvault). Only unpushed commit `5c2f238` preserved in
  `preserved/Authvault-backup.bundle` (verified "complete history") AND already on origin
  under `rescue/e-drive-2026-10-29/...`. Safe to reformat on explicit destructive go.
- **Network**: Intel I225-V linked **100 Mbps** on a 2.5 GbE part, driver **2.1.3.15 dated
  2023-06-29**, Auto Negotiation, 0 CRC errors, no NDIS flapping. Cause = cable/switch port
  or stale driver. **Physical action required.** Driver update deliberately NOT attempted —
  that NIC carries the Tailscale path and a failure strands the host.
- **CI runners**: 6 GitHub Actions runners saturate an 8-core box (load 10–14, iowait 20%+).
  Highest-value remaining lever is pausing them.

---

## 6. What actually filled the vhdx (the operator's tree question)

```
/ ─────────────────────────────────────── 583 GB at first measurement
├── /var ─────────────────────────────── 235 GB
│   └── /var/lib/containers/storage/volumes 188 GB
│       ├── omniroute-data ───────────── 180 GB   ◄ 31% of the whole disk
│       │   ├── db_backups ───────────── 131 GB  (23 × 5.8 GB hourly snapshots)
│       │   └── storage.sqlite + 7 stale copies ~32 GB
│       └── omniroute-data-test 5.7 GB
├── /home ────────────────────────────── 298 GB
│   ├── kooshapari 152 (models 23, mambaforge 18.5, .rustup 5.2, .cache 9, rest ~96)
│   ├── kcode-run 66 · ghrunner 32 · kcode-run2 25 · tracera-run 13
├── /root ────────────────────────────── 78 GB (cov 36 deleted)
├── /srv 18 (omni-test 17.7, deleted) · /usr 4.9 · /opt 1.7
```

**The mechanism:** an OmniRoute migration/watchdog wrote a full 5.8 GB copy of
`storage.sqlite` on an **hourly timer** (23 of them, Oct 29–30), plus 7 stacked named
copies from failed migrations. Nothing ever cleaned up. It was batch debris, not data growth.

Deleted (all provably redundant, live DB and all 6 running containers preserved):
22 hourly snapshots, 6 stale sqlite copies, `.cache`, all `*target*`/`node_modules`,
`/srv/omni-test`, the four agent homes, `models`/`mambaforge`/`.rustup`, and `/root` build
artifacts. **All git repos audited clean (0 modified tracked) before deletion.**

---

## 7. Hard-won gotchas — read before acting

- **Windows OpenSSH kills child processes on disconnect.** Long work MUST run as a
  scheduled task or a WSL `systemd-run` unit.
- **WSL refuses to run as SYSTEM** (`WSL_E_LOCAL_SYSTEM_NOT_SUPPORTED`). Scheduled tasks
  that touch WSL must run as the interactive user: `/RU koosh /IT` (console session exists).
- **`-EncodedCommand` breaks past 8191 chars.** `scp` the `.ps1` and use `-File`.
- **`wsl --shutdown` will not stick** while keep-alives fire. `WSL-Fedora-KeepAlive` was the
  culprit and now no longer exists; `WSL-Fedora-Logon` etc. remain. Use
  `wsl --terminate` then `--shutdown` back-to-back in one process.
- **`du` on this disk hangs for minutes** and blocks in D-state. Always `timeout N du`, one
  path per call, never `/proc /sys /dev /mnt`, and prefer background `systemd-run` writing
  to a file. `du | sort` buffers, so the output file stays empty until completion.
- **`wsl -u root` is required** for other users' homes; otherwise `du` silently returns
  nothing because permission errors are hidden by `2>/dev/null`.
- **Shell variables and `|` get eaten** through the cmd.exe layer. Use explicit paths, and
  put anything with `|` or `$` into a script file.
- **Host-side compaction is impossible**: vhdx already sparse, `Optimize-VHD` refuses sparse,
  `wsl --set-sparse true` reports success but is a no-op, `fstrim` returns nothing to NTFS.
- **`wsl --export` failed once with `Wsl/Service/E_UNEXPECTED`** after ~6 min (no disk errors
  logged) — likely provoked by the experimental sparse-VHD mode. A second attempt ran fine.
- **`--move` and `--import-in-place` exist** (`wsl --help` → `--manage <Distro>`), so
  relocation does not require export/import.

---

## 8. Artifacts

```
~/CodeProjects/Exports/desk-triage-2026-11/
  HANDOFF.md                          full triage record + confidence audit
  ABSORB.md                           this file
  wsl-reclaim.sh                      export/import path (dry-run default)
  preserved/Authvault-backup.bundle   verified complete history, commit 5c2f238
  scripts/                            every probe used
```

NOT in `~/CodeProjects/temp` — that path is volatile and wiped on reboot.

## 9. Immediate next step

1. Confirm `fc.service` finished and record final guest size.
2. Get guest ≤ ~160 GB (or free C: space) so `--move` fits with headroom.
3. Disable WSL keep-alives → `wsl --terminate` → `--shutdown` → verify `vmmemWSL` false.
4. `wsl --manage FedoraLinux-44 --move C:\WSL`
5. Restart, verify `nproc`=12, re-enable keep-alives, confirm D: free jumps to ~790 GB.
6. Then: E: reformat (needs explicit destructive go) and the physical cable swap.
