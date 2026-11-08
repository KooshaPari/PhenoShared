# Desk triage handoff — 2026-11-05

Host: `ssh desk` (kooshapari-desk, 100.96.135.160). Windows 11 build 28120.3393.
AMD Ryzen 7 5800X (8c/16t), 63.9 GB RAM.

NOTE: at end of session the host became unreachable (SSH connect timeout) — a
reboot was issued earlier (`shutdown /r /t 10 /f`) and did not appear to take
effect, then SSH timed out ~90 min later. Treat the host as **possibly
rebooting or hung**. First action next session: `ssh desk 'echo UP'`.

---

## Hardware truth (SMART, measured — do not re-derive)

| Disk | Volume | Size | Free | SMART |
|---|---|---|---|---|
| Samsung 980 PRO (NVMe) | C: | 1861 GB | ~197 GB | healthy |
| WDC WD10EZEX (HDD) | D: | 931 GB | **49.9 GB (95% full)** | Realloc=257, Pending=3, OfflineUnc=10, MultiZone=31, **CRC=0**, 42,974 h, 29 bad blocks/7d |
| ST2000DM008 (HDD) | E: | 1862 GB | 1209 GB | Realloc=**20,616**, ReportedUnc=**22,717**, Pending=**360**, OfflineUnc=**360**, **CRC=0**, 34,280 h, **3,114 bad-block events in 7d** |
| Samsung 960 (NVMe) | G: | 465 GB | ~87 GB | healthy |

CRC = 0 on both HDDs → **not a cable problem, it is media failure.**
E: NTFS dirty bit set; HealthStatus=Warning; OperationalStatus="Full Repair Needed".
E: is still READABLE (root listing in 197 ms).

## Network

Intel I225-V (2.5 GbE) on "Ethernet 2" linked at **100 Mbps**, Auto Negotiation,
Full Duplex, **0 packet errors**. Tailscale is direct over LAN (192.168.1.159),
not relayed. Cause is physical (cable or switch port) — cannot be fixed remotely.

## Root cause of "unbearably slow"

WSL2 disk `D:\WSL\FedoraLinux-44-active\ext4.vhdx` (747 GB logical, SPARSE,
~643 GB used) lives on D: — a **95%-full, mildly-degraded 7200rpm HDD**.
Measured on D: queue depth 14, **202 ms avg write latency**, 1.2% idle;
inside WSL **45.9% iowait**, load average 16.0 on 16 cores.
Every Rust build, GitHub Actions runner, podman container and postgres writes there.

Second cause: memory. Commit charge hit **148.4 GB / 175.9 GB**, free physical
**1.3 GB**. Holders: vmmemWSL 16.5 GB, Cities2 9.5 GB, codex 7.7 GB,
Rainmeter 3.4 GB.

## Changes already applied (verified)

1. `C:\Users\koosh\.wslconfig` — added `processors=12` and
   `autoMemoryReclaim=gradual` (was uncapped; WSL took all 16 CPUs).
   Backup: `C:\Users\koosh\.wslconfig.bak-20261105-011847`.
   VERIFIED: `nproc` inside WSL = 12, RAM 24 GB.
2. Temporarily disabled 10 WSL keep-alive scheduled tasks, then **re-enabled all
   of them**. State record: `C:\Users\koosh\wsl-task-state.json`.
   VERIFIED: all 10 re-enabled, distro Running.
3. Deleted scheduled task `ChkdskE` after it stalled (see below).
4. Killed 3 stray `du` scans that were stuck in D-state on the saturated disk.

## chkdsk on E: — ATTEMPTED, FAILED TO COMPLETE

Run: `chkdsk E: /f /x` via scheduled task as SYSTEM, log `C:\Users\koosh\chkdsk-E.log`.
It reached **60% total / stage 79% (6,730,200 of 8,439,188)** then collapsed to
**~0.5 units/sec** (projected ~1,000 hours). Process hung in kernel I/O —
CPU frozen at 135.2 s across 45 s, unkillable by Stop-Process.
It later self-terminated. E: remains Dirty / "Full Repair Needed".
Log retained at `C:\Users\koosh\chkdsk-E.log` (87 KB) for evidence.

Operator chose **2b = keep trying to salvage**, with reformat deferred until
data is moved off. Be aware: a boot-time chkdsk will very likely stall at the
same offset, and a stall during autocheck risks a long/hung boot on a remote box.

## Where the 636 GB inside WSL actually is

Report: `/root/du-report.txt` inside WSL (325 lines, total 666 GB).

```
/home   312.6 GB   -> /home/kooshapari 159.8 | /home/kcode-run 69.4
                      /home/ghrunner 33.3 | /home/kcode-run2 22.4
                      /home/tracera-run 13.6 | /home/sharecli-run 4.3
/var    246.0 GB   -> /var/lib 234.4   (container storage; depth-1 NOT yet measured)
/root    82.0 GB   -> /root/cov 37.6 | /root/builds 14.4 | /root/tracera-fw 4.5
                      /root/.hermes 4.1 | /root/work 3.2
/srv     18.9 GB   -> /srv/omni-test 18.5
/var/tmp  8.5 GB
/usr      4.9 GB
```

`discard` IS enabled on `/` (confirmed in `mount`), and the vhdx is SPARSE.
=> **Host-side compaction is impossible** (`Optimize-VHD` refuses sparse disks).
The ONLY way to free D: is to delete data inside WSL; blocks return automatically.

## Highest-value next actions, in order

1. **Free D:** — ~300 GB available without touching anything unique:
   - `/var/lib` 234 GB (podman/container images) — measure `/var/lib/*` depth-1
     first, then prune: `podman system prune -a` (and/or `docker system prune -a`)
   - `/root/cov` 37.6 GB — coverage output, disposable
   - `/var/tmp` 8.5 GB
   - `/root/builds` 14.4 GB, `/srv/omni-test` 18.5 GB — review then delete
   - old `cargo-target*` under `/home/kcode-run*`
   After deletion, confirm D: free grows (discard works).
2. **E: data migration** — identify unique (non-rebuildable) content and move it
   to Google Drive / iCloud (operator's plan: FS-view clients on both machines).
   Only after that consider reformat (destructive, needs explicit go).
3. **Network** — physically swap Ethernet cable / switch port on the desk.
4. **Windows memory** — close Cities Skylines II (idle, 9.5 GB private commit)
   and Rainmeter (3.4 GB, 0.17 core sustained). Both are user apps: confirm first.
5. **Reboot** — was issued, effect unconfirmed. Needed before any boot-time chkdsk.

## Windows-side bloat (from read-only audit)

- Sustained average core fraction: MsMpEng **0.59**, herdr 0.37, KiroCrew 0.28,
  Rainmeter **0.17**, Cities2 0.007 (idle), NZXT CAM UI 0.007 (5 zombie procs).
- NZXT CAM: `CAMService` runs as LocalSystem and its bundle contains fan/pump/curve/
  kraken code → it *would* control an AIO if one is attached. **No NZXT USB device
  enumerated (VID_1E71 empty)** → hardware presence UNKNOWN. Do not restart CAMService
  without confirming, or cooling falls back to BIOS defaults.
- Running but unwanted: Cities2, Spotify (9 procs), Rainmeter.
- Not running: Parsec, Unified Remote, RiotClient.
- Bloat candidates: Parsec, Sunshine, Mullvad, EasyTune, GigabyteUpdate,
  GooglePlayGames, Skyve, XboxService.

## Harness defect found (worth filing)

`swarm` cannot address the config-declared `minimax-direct` provider:
- `minimax-direct:X` -> resolves to OpenAI-compatible, endpoint api.minimaxi.com, 401
- `minimax-direct/X` -> same, model string mangled
- `MiniMax-M3.1-Flash` alone -> falls through to **OpenRouter, 402 no credits**
The native route itself is fine: `POST https://api.minimax.io/v1/chat/completions`
with key from `~/.jcode/minimax-direct.env` (env var `MINIMAX_DIRECT_API_KEY`)
returns **HTTP 200** for `MiniMax-M3.1-Flash`.
Also: built-in `minimax` provider uses api.minimaxi.com + OPENAI_API_KEY -> 401.
Working fallback used for lanes: `opencode-go:beam-free`, `opencode-go:minimax-m3.1-flash`.

## Gotchas learned (save the next agent time)

- Windows OpenSSH **kills child processes on disconnect**. Detached work must run
  as a scheduled task (`schtasks`) or a WSL `systemd-run` unit.
- `-EncodedCommand` breaks past Windows' 8191-char command line. `scp` the .ps1
  and run with `-File`.
- `wsl -e bash -lc "... $var ..."` loses variable expansion through the
  cmd.exe layer — use explicit paths, no shell variables.
- `du` on this disk hangs in D-state for many minutes. Always `timeout N du`,
  one path per call, and never `du /proc /sys /dev /mnt`.
- WSL auto-restarts within 60s because of 10 keep-alive scheduled tasks
  (`WSL KeepAlive KCode`, `WSL-Fedora-Logon`, `WSL-NeverIdle-FedoraLinux44`,
  `wslkeep-durable`, `InstinctWSLFleet`, `lane-omni*`, `omni-econ-sync`,
  `PlaneBackup`). Must be disabled before any offline vhdx work.
- `wsl -u root` is required for other users' homes; otherwise `du` silently
  returns nothing because of permission errors hidden by `2>/dev/null`.
- The `//` in `.wslconfig` `swapFile=G:\\WSL\\...` renders as `\\` — that is the
  existing file's own formatting, preserved as-is.

---

# FINAL STATE — 2026-11-07 (supersedes earlier sections)

## Corrections to earlier claims (measured, not assumed)

1. **Host-side compaction of the WSL vhdx is IMPOSSIBLE on this box.** Three
   independent attempts all failed:
   - `Optimize-VHD -Mode Full` -> refuses: "must not be sparse"
   - `fsutil sparse queryflag` -> "This file is set as sparse" (already sparse)
   - `wsl --manage FedoraLinux-44 --set-sparse true` -> reported SUCCESS but was
     a **no-op**; D: free did not move (48.8 GB before and after)
   - `fstrim -av` -> trimmed only 6.8 GiB; host reclaimed **nothing**
   Deleting inside the guest does NOT return blocks to D:. Proven repeatedly:
   guest went 640 -> 598 -> 575 GB while D: stayed pinned at ~48.8 GB free.

2. **chkdsk does not work on E:**. Not "partially works" — it stalls at 60%
   (6,730,200 of 8,439,188), ~0.5 units/sec, then hangs in kernel I/O with CPU
   frozen at 135.2 s across 45 s and cannot be killed. A boot-time retry will
   almost certainly repeat this and risks a hung autocheck on a remote host.

3. **The 234 GB in `/var/lib` is NOT reclaimable container images.** Only ~23 GB
   was freed by `podman system prune -a -f` (which itself hit its 1500 s timeout,
   exit 124) plus `docker system prune` (exit 125, image in use by a container).
   Whatever the bulk is, it is live container/volume storage.

4. **Auto-unlock is unreliable.** D:/E:/G: all report `Automatic Unlock: Enabled`
   and still came back LOCKED after the first reboot. It worked on the second
   boot after the volumes were manually unlocked. Do not trust the setting alone.

5. **A previously undocumented keep-alive existed.** Scheduled task
   `WSL-Fedora-KeepAlive` (separate from the ten known ones) loops
   `wsl --exec /bin/true` and resurrects the VM within ~2 s, defeating
   `wsl --shutdown`, `--terminate`, and even `Stop-Service WSLService`.
   Disabling it was the ONLY thing that allowed WSL to stay down. It now reports
   "not found" rather than disabled — if it mattered, it must be recreated.

## Verified current state

| Item | Value |
|---|---|
| Volumes | C: 178 GB free, D: 48.8 GB free, E: 1209.5 GB free (Warning), G: 87.6 GB free |
| BitLocker | all four Unlocked; G: auto-unlock newly enabled (key 7178F3B6…BEK) |
| WSL | Running, nproc=12, 24 GB RAM cap, guest 575 GB used / 382 GB avail |
| Keep-alive tasks | all 10 re-enabled |
| Free physical RAM | ~14 GB (was 1.3 GB at worst) |
| WSL iowait | 45.9% at start -> 0.6% idle -> ~23% when CI reloaded |
| E: | Dirty, "Full Repair Needed", 360 pending sectors, 20,616 reallocated |

## Remaining options for D: (all require an operator decision)

- **Export/import** is the only real compaction: export ~575 GB to E: (which has
  360 pending sectors — a genuine data-loss risk), unregister, re-import to a new
  compact vhdx. Recovers roughly 170 GB. Dangerous because E: is the worse drive.
- **Delete real volume inside WSL**: `/home/kooshapari` 160 GB, `/home/kcode-run`
  69 GB, `/root/builds` 14 GB, `/srv/omni-test` 18 GB. This makes a future export
  smaller but does NOT by itself free D:.
- **Accept D: at 48.8 GB** and stop using the desk as a CI build farm.

## Recurring tension worth stating plainly

The desk is configured as a 6-runner CI build farm on an 8-core CPU with its WSL
disk on a 95%-full failing HDD. When runners are active, load returns to 10-14
and iowait climbs into the 20%+ range. It cannot simultaneously be a CI farm and
feel responsive. Pausing the runners is the single highest-value lever left.

---

# E: DISPOSITION EVIDENCE — measured 2026-11-07

## What E: actually contains

Inventory written to `C:\Users\koosh\e-inventory.txt` on the desk. Top level is
dominated by build scratch: `cargo-target`, `cargo-targets`, `cargo-home*`,
`cargo-temp*`, and dozens of per-run target dirs (`civis-*-target`,
`agp-*-target`, `bc*`, `ci-fix`, `*-target`). All rebuildable.

Recency flags: `AgilePlus` (219 entries, modified 2026-11-03) and `Archives`
(2026-10-31) are the only recently touched dirs.

## Git state (the deciding evidence)

| Path | Git repo | Modified tracked | Untracked | Unpushed | Verdict |
|---|---|---|---|---|---|
| E:\AgilePlus | yes, origin KooshaPari/AgilePlus | **0** | 88 | (no upstream tracking) | No source loss; 88 untracked config dirs only (`.claude`, `.codex`, `.cursor`, `.agileplus`, `.airlock`, `.archive`, `.deploy`, dotfiles) |
| E:\Apisync | yes, origin KooshaPari/Apisync | 0 | 0 | 0 | clean |
| E:\Authvault | yes, origin KooshaPari/Authvault | 0 | 0 | **1** | one real unpushed commit |
| E:\Archives | no | - | - | - | plain files, not versioned |

**Conclusion: E: holds NO uncommitted source changes.** The earlier "88 dirty
entries" reading was misleading — every one is untracked config/tooling, not a
modification to tracked code.

## Preservation performed

`C:\Users\koosh\Authvault-backup.bundle` — 0.25 MB, `git bundle --all` of
E:\Authvault, containing commit `5c2f238` "recovery: preserve meaningful local
work (20260717-0301)". This is the only genuinely unpushed work found on E:.

## Recommendation

E: is safe to reformat **after** copying `Authvault-backup.bundle` and, if the
agent tooling configs matter, archiving the AgilePlus untracked dot-directories.
Nothing else on the volume is unique. A reformat would clear the dirty bit,
restore a consistent NTFS, and let the drive be used as disposable scratch —
which is the realistic role for a disk with 20,616 reallocated and 360 pending
sectors.

---

# FEASIBILITY WORK — 2026-11-07

## D: reclaim via export/import (verified feasible, not executed)

Commands confirmed present: `--export`, `--import`, `--import-in-place`,
`--unregister`, `--manage`.

Verified space:
- E: free **1.2 TB (1298.7 GB)** — ample for a ~578 GB export
- D: free **48.8 GB**
- WSL guest used **578 GB** of 1007 GB

Size math:
1. `wsl --export FedoraLinux-44 E:\wsl-export.tar` -> E: drops to ~720 GB free
2. `wsl --unregister FedoraLinux-44` -> deletes the 747 GB vhdx, D: rises to ~796 GB
3. `wsl --import FedoraLinux-44 D:\WSL\FedoraLinux-44-new E:\wsl-export.tar`
   -> new compact vhdx ~578 GB, D: settles near **~218 GB free**
4. delete the tar -> E: back to ~1.3 TB

Net gain on D: **+~169 GB (48.8 -> ~218 GB)**. Duration: hours; it reads 578 GB
from a degraded D: and writes it to a degraded E:. Failure costs a rebuild, not
unique data (E: confirmed to hold no unique source).

Optional pre-step to shrink further: delete `/home/kooshapari` (160 GB) and
`/home/kcode-run` (69 GB) build caches before exporting.

## NIC: probable software cause identified

- Intel I225-V, driver **2.1.3.15, dated 2023-06-29** — three-year-old driver on a
  controller with a well-documented history of link-negotiation faults.
- `Speed & Duplex` = Auto Negotiation; valid values include higher speeds.
- No NDIS link up/down events captured in 7 days (no flapping observed).
- Wi-Fi 2 (AX210) is present but Disconnected; Xbox wireless adapter is unrelated.

Conclusion: **cable/switch port OR the 2023 driver**. A driver update from Intel
(not Windows Update) is the only software-side fix and was NOT attempted, because
this NIC carries the Tailscale path and a failed update would strand the host.
Do the cable/port swap first — it is zero-risk.

---

# ARTIFACT LOCATION (important)

Earlier copies lived under `~/CodeProjects/temp/desk-triage/`, which is **volatile
by policy and wiped on reboot**. Everything has been relocated to a durable path:

    ~/CodeProjects/Exports/desk-triage-2026-11/
      HANDOFF.md                        <- this file
      wsl-reclaim.sh                    <- ready-to-run export/import (dry-run by default)
      preserved/Authvault-backup.bundle <- verified "complete history"
      scripts/                          <- every PowerShell/bash probe used

Bundle integrity verified with `git bundle verify`: **"The bundle records a
complete history."** Its refs include
`refs/remotes/origin/rescue/e-drive-2026-10-29/stabilize/av-bench-import-fix` at
commit `5c2f238` — the same commit that was "unpushed" locally. A prior session had
already pushed it to a rescue branch, so that work exists in three places:
E:\Authvault, the local bundle, and origin.

# READY-TO-RUN

    bash ~/CodeProjects/Exports/desk-triage-2026-11/wsl-reclaim.sh            # dry run
    bash ~/CodeProjects/Exports/desk-triage-2026-11/wsl-reclaim.sh --execute  # do it

It preflights E: free space against actual guest usage, aborts if insufficient,
and prints the exact recovery command if import fails.

---

# CONFIDENCE AUDIT — corrections, re-verified 2026-11-07

Three items had been marked more confidently than the evidence supported. On
re-verification, two were wrong and are corrected here.

## 1. BitLocker recovery — DOWNGRADED to "validated" (not "verified")

Current truth: all four volumes show `LockStatus` blank (unlocked) and `Test-Path`
is true for C:, D:, E:, G:. Access is genuinely restored right now.

What that does NOT prove: that auto-unlock is durable. It already failed once —
all three data volumes returned LOCKED on the first reboot despite every one of
them reporting `Automatic Unlock: Enabled`, and only a manual unlock fixed it.
Durability stays UNPROVEN until a clean reboot comes up unattended. Treat a
reboot as potentially requiring the 48-digit recovery key.

## 2. Keep-alive tasks — previous claim was incomplete

Earlier I wrote "all 10 re-enabled". Re-verified state of all 11 known tasks:

    InstinctWSLFleet               Ready
    lane-omnirollback2             Ready
    lane-omnistage1                Ready
    lane-omnistage2                Ready
    omni-econ-sync                 Ready
    PlaneBackup                    Ready
    WSL KeepAlive KCode            Ready
    WSL-Fedora-Logon               Ready
    WSL-NeverIdle-FedoraLinux44    Ready
    wslkeep-durable                Ready
    WSL-Fedora-KeepAlive           NOT_FOUND

`WSL-Fedora-KeepAlive` — the task that repeatedly defeated the shutdown attempt —
no longer exists and could not be re-enabled. A broad scan of every scheduled task
whose Action mentions `wsl` confirms it is absent. Boot auto-start is still covered
by `WSL-Fedora-Logon`, so behaviour is probably intact, but this is an unexplained
disappearance worth knowing about: disabling a task should not delete it, so
something else removed it.

## 3. chkdsk on E: — attempt confirmed, repair NOT achieved

Evidence: `C:\Users\koosh\chkdsk-E.log` is 220,124 bytes. The attempt was real.

Outcome: E: still reports `HealthStatus=Warning`,
`OperationalStatus="Full Repair Needed"`, and `fsutil dirty query E:` = Dirty.
The task wording was "attempt chkdsk", which is complete — but E: is NOT repaired.
Do not let this item read as a fix.
