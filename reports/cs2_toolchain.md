# CS2 / Workshop Tools toolchain watch report

**Worker:** cs2-toolchain-watcher
**Window:** 2026-11-20 21:38:30 PT -> 22:02 PT (20-minute poll budget, then a 45-minute follow-up watch)
**Host:** Windows x86_64, `E:\koosh\Agents\scratch\cs2-decimation-proof`
**Verdict:** `CS2_NOT_INSTALLED` / `NO_DOWNLOAD_IN_PROGRESS` / `HEADLESS_COMPILE_UNTESTED`

---

## 1. Headline

CS2 (Steam appid **730**) is **not installed on this machine** and **no download or install job is
running** in the Steam client as of 2026-11-20 22:02 PT. The premise that CS2 is currently
downloading could not be confirmed from any Steam-managed artifact.

Nothing in the task list's step 2/3 (inventory `game\bin\win64`, run `resourcecompiler.exe`, attempt
a headless `.vmdl` compile) could be executed, because neither the game nor the Workshop Tools
payload exists on disk. No game files were created, modified, or deleted.

**Install target decision (operator, 2026-11-20 22:05 PT):** do **not** install to C:. Add
`E:\SteamLibrary` as a Steam library and install app 730 there. Exact steps:
`reports\install_cs2.md`.

## 2. Evidence (exact checks, exact results)

### 2.1 Manifests

```
C:\Program Files (x86)\Steam\steamapps\appmanifest_730.acf          -> absent (20 poll ticks)
C:\Program Files (x86)\Steam\steamapps\downloading\730              -> absent (20 poll ticks)
D:\SteamLibrary\steamapps\appmanifest_730.acf                      -> library root does not exist
E:\SteamLibrary\steamapps\appmanifest_730.acf                      -> library root does not exist
```

Poll log: `logs\cs2_poll.jsonl` (start event, 20 ticks at 60 s, finish event, no `found`).
Per-tick JSON records `manifest_730=false`, `cs_manifests=[]`, `any_resourcecompiler=false`
for all 20 ticks. Elapsed 0 s -> 1235 s.

### 2.2 Steam libraries

`C:\Program Files (x86)\Steam\steamapps\libraryfolders.vdf` declares three libraries:

| # | path | exists | apps |
|---|------|--------|------|
| 0 | `C:\Program Files (x86)\Steam` | yes | 228980, 255710, 431960, 949230, 1206560, 1363080 |
| 1 | `D:\SteamLibrary` | **no** | 397900 |
| 2 | `E:\SteamLibrary` | **no** | (none) |

`D:\` does not exist on this host (`Test-Path D:\` = False). `E:\SteamLibrary` does not exist even
though `E:\` exists with 3248 GB free. Consequence as of the observation window: **C: was the only
writable Steam library**, which is why the operator's decision is to first add `E:\SteamLibrary`
(see `reports\install_cs2.md`) rather than let CS2 land on C:.

### 2.3 Install directory

```
C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive
  creation : 2026-11-10 19:15:18
  modified : 2026-11-10 22:07:41
  contents : 0 entries, 0 bytes   (Get-ChildItem -Force -> empty)
```

This is a **stale empty directory** left behind by an uninstall, not an install in progress.

### 2.4 Steam's own content log

`C:\Program Files (x86)\Steam\logs\content_log.txt` (4278 lines, mtime 2026-11-20 21:30:12).
All AppID 730 lines in the whole file:

```
[2026-11-17 01:35:36] AppID 730 state changed : Update Required,Uninstalling,
[2026-11-17 01:35:36] AppID 730 state changed : Uninstalled,
[2026-11-17 01:35:36] AppID 730 finished uninstall (No Error)
```

There is **no** `App Update`, `Install`, `Verifying Installed`, or `Downloading` record for 730 after
that uninstall. The newest content-log line at all is `[2026-11-20 21:30:12] AppID 949230 state
changed : Fully Installed,` (Cities Skylines II launching/closing), i.e. app traffic unrelated to CS2.

### 2.5 Live process / network

```
steam.exe  pid 36996  started 2026-11-19 22:10:30  (client, not restarted for this task)
file version 11.23.65.88, client build 1794536281 (package\steam_client_win64.manifest)
TCP/UDP for pid 36996:
  0.0.0.0:27036 LISTENING, 127.0.0.1:57709|57710 LISTENING/ESTABLISHED (internal)
  192.168.1.159:61755 -> 162.254.195.75:443 ESTABLISHED   (single Valve CM/API connection)
```

One external Valve connection only. A content download shows several parallel CDN (443) connections
plus `downloading\730` staging churn; neither is present.

### 2.6 Workshop Tools payload

`game\bin\win64\resourcecompiler.exe` -> **absent** (would be
`C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\bin\win64\resourcecompiler.exe`).

## 3. Workshop Tools: what it is and what is missing

From `C:\Program Files (x86)\Steam\appcache\appinfo.vdf` (read-only scan, `tools\dlc_dump.py`):

* `"Counter-Strike 2 Workshop Tools"` is an **owner-only DLC of app 730**, type `DLC`, name appears
  twice (display name + `"Counter-Strike Workshop Tools"` full/title), with launch config
  `game\bin\win64\csgocfg.exe -steam -retail -gpuraytracing -vulkan` and
  `game\bin\win64\cs2.exe` variants from the base app.
* Because it is a DLC of 730 and not a standalone app, there is **no separate
  `appmanifest_<dlc>.acf`** to watch for. Its content is delivered into the same installdir
  (`Counter-Strike Global Offensive\game\...`) once the base app is installed and the DLC is
  subscribed. The correct thing to poll is therefore the base manifest plus
  `game\bin\win64\resourcecompiler.exe`, which is what this watcher does.
* The public store API (`api.steampowered.com`/`store.steampowered.com/api/appdetails?appids=730`)
  lists only DLC `2678630` = **Counter-Strike 2 Soundtrack**. The Workshop Tools DLC is
  `ownersonly`, so it has no public store entry and no publicly resolvable appid. No separate
  Workshop-Tools appid could be confirmed from either the store API or `appinfo.vdf`; do not treat
  any guessed id as authoritative.

**Missing item to install:** Steam app **730 "Counter-Strike 2"** (free), on the C: library, with the
account that owns the library (same account that currently owns 949230 etc.). The Workshop Tools
DLC is then enabled per-account and its binaries appear under the same installdir.

## 4. Exact blocker

> The Steam client on this host has no queued, active, paused, or completed install job for appid
> 730. `appmanifest_730.acf` does not exist in any existing library, `steamapps\downloading\730` does
> not exist, `content_log.txt` shows the app was uninstalled on 2026-11-17 01:35:36 and has had no
> content events since, and the CS2 installdir is an empty leftover folder.

Nobody can compile a `.vmdl` headlessly until either (a) the client actually starts the download, or
(b) the download is fetched by a non-GUI tool and the Workshop Tools DLC payload is present.

### Unblock commands (all require the Steam account that owns the library; not run by this worker)

Target library is **`E:\SteamLibrary`**, which must be added first. Full step-by-step:
`reports\install_cs2.md`.

1. GUI: Steam -> Settings -> Storage -> **+ Add Drive** -> `E:` (creates `E:\SteamLibrary\steamapps`).
   Then Steam -> Library -> `Counter-Strike 2` -> **Install** -> library `E:\SteamLibrary`.
   Then Library -> filter **Tools** -> `Counter-Strike 2 Workshop Tools` -> **Install** -> `E:`.
2. Protocol URL (still requires choosing E: in the install dialog):
   `steam://install/730`
3. Headless/scripted (fallback only; does not reliably pull the owner-only DLC):

   ```
   steamcmd.exe +login <account> +app_update 730 +quit
   ```

   `steamcmd.exe` is **not installed** anywhere on this host (checked `C:\steamcmd`, `E:\steamcmd`,
   `C:\Users\koosh\steamcmd`, `C:\Program Files (x86)\Steam\steamcmd.exe`).

### Disk constraint behind the E: decision

`C:` free is **470.8 GB** (`Get-PSDrive`, 2026-11-21T05:52Z), below the operator's
500,000,000,000-byte threshold. CS2 needs ~85 GB plus the tools payload, which would leave ~380 GB
free, i.e. a threshold violation plus a mandated relocation. `E:` has 3248.1 GB free, so the install
belongs there. Per operator instruction, C: must not be used.

## 5. What still needs to be done once the payload exists (ready-to-run runbook)

Kept as a script so it can be executed the moment the watcher fires
(`tools\watch_cs2.py` exits 0 when `resourcecompiler.exe` appears).

```bat
set GAME=C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive
dir /b "%GAME%\game\bin\win64"
"%GAME%\game\bin\win64\resourcecompiler.exe"
"%GAME%\game\bin\win64\resourcecompiler.exe" -h
dir /s /b "%GAME%\*.vmdl" | findstr /i /v "addons" | more +0
```

Planned headless-compile matrix (ordered; each attempt writes only to
`E:\koosh\Agents\scratch\cs2-decimation-proof\out\vmdl_compile\`, never into the install):

1. `resourcecompiler.exe -i "<copy of a shipped sample .vmdl>" -o "<out dir>"` (copy the input
   first; the tool writes `<name>.vmdl_c` next to the source by default, which would touch game files).
2. `resourcecompiler.exe -nop4 -i ... -v` (if the first form complains about search paths /
   `content` root).
3. If no shipped `.vmdl` exists in the install (likely: shipped CS2 content is already compiled),
   author a minimal cube `.vmdl` under the scratch tree and compile it with the same two forms.
   Blender 5.3 is available for the source mesh.
4. Record exit codes and stderr verbatim, then state whether a **headless validate** is possible
   (i.e. whether `resourcecompiler` alone suffices, or whether model compilation requires the
   `cs2.exe -tools` editor process, which has no documented headless mode).

Status of steps 1-4: **not executed**, because the prerequisite files do not exist.

## 6. Artifacts produced by this worker

| Path | Purpose |
|------|---------|
| `reports\cs2_toolchain.md` | this report |
| `reports\cs2_toolchain.json` | machine-readable summary |
| `reports\install_cs2.md` | operator steps: add `E:\SteamLibrary`, install 730 + Tools DLC there |
| `tools\poll_cs2.py` | 60 s poller, 20 min budget, JSONL log, stops on `resourcecompiler.exe` |
| `tools\watch_cs2.py` | quiet change-only watcher (E: and C:), milestones + percent, exits 0 when found |
| `tools\post_install_probe.py` | runs the whole compile matrix once the payload exists; writes `out\vmdl_compile\probe.json` |
| `pipeline\make_vmdl_input.py` | Blender headless script that emits `pipeline\vmdl\cube.fbx` for a smoke test |
| `tools\appinfo_scan.py`, `tools\appinfo_scan2.py` | `appinfo.vdf` name scans |
| `tools\dlc_dump.py` | DLC-context dump proving Workshop Tools is a 730 DLC |
| `logs\cs2_poll.jsonl` | 20 poll ticks, raw |
| `logs\cs2_watch2.jsonl` | follow-up watcher ticks |
| `logs\appinfo_scan.txt`, `logs\dlc_dump.txt` | raw scan output |

## 7. Live watch after this report

The watcher was restarted at 2026-11-20 22:22 PT and runs for 4 hours (task `168276goi2`,
`python tools\watch_cs2.py 240`), polling all three library roots every 60 s for:

* `steamapps` appearing (library added),
* `appmanifest_730.acf`,
* `steamapps\downloading\730`,
* `game\...\Counter-Strike Global Offensive` file counts,
* `game\bin\win64\resourcecompiler.exe` -> exits 0 immediately so the compile runbook can start.

Durable event log: `logs\cs2_milestones.log` (plain `MILESTONE <utc> <event>` lines).
Raw per-tick JSON: `logs\cs2_watch2.jsonl`.

Threshold-breach alerting is built in. Per operator instruction, if the user starts the install on
C:, the watcher emits and persists an explicit alert:

* `ALERT: CS2 is installing into the C: library -> 500 GB policy threshold will be breached`
  (fires when `appmanifest_730.acf` appears in the C: library), and
* `ALERT: C: free dropped below {460,450,420} GB (now X GB) -> threshold breach`
  (fires as free space is consumed; the policy floor is 500,000,000,000 bytes).

If that alert fires, it is reported immediately and the runbook still proceeds read-only; the
worker does not stop or move an install.

### Repository state

Deliverables are written to disk. They are **not committed**: the shared git index of
`cs2-decimation-proof` is contended by many concurrent git processes (`.git/index.lock` held;
`git add` returned `fatal: Unable to create ... index.lock: File exists`), and the operator
instructed files-only, no commits, while other workers use the repo. `tools/` is also
`.gitignore`d by the project, so the scripts live on disk by design.

## 8. Confidence and limits

* Fact-level (manifests, dirs, log lines, versions, network): verified by direct read on this host.
* "Nothing is downloading" is verified for **this Steam installation and this Windows session**
  (single `steam.exe`, pid 36996, since 2026-11-19 22:10). A second Steam install or a different
  Windows user could not be ruled out by a full-disk scan (two recursive scans were started and
  cancelled to avoid disk contention during a possible install); the registry `SteamPath`/`InstallPath`
  values are the only client found by the targeted checks.
* No game files were modified. No asset was downloaded or published.
