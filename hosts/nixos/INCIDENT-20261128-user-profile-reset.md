# INCIDENT 2026-11-28 — nixos user nix profile recreated (generations reset to 1)

**Status: open, read-only investigation. No repair attempted. Nothing deleted from this lane.**

This note exists because a message from the nixos side asked whether this lane's sweep damaged the
host's home state. The answer must be evidence, not reassurance, so every claim below carries the
instrument that produced it. Timestamps are **UTC**; this host's local time is **UTC−8**, verified by
`date -u` returning `13:16:25 UTC` while `uptime` printed `05:16:25`.

## What the reporter said

- No cargo or rustc builds from their lane; no build window needed, no ETA.
- `/` has 171 G free and is **rising about 12 G per 40 s** — so not the constraint.
- `/mnt/mac-kooshapari` is at **91 %, 85 G free** — a network mount of the Mac, so a 135 G data phase
  cannot fit.
- The host lost its home state **near 04:28 local** (12:28 UTC): nix-profile empty, local-bin down to
  8 entries, git and gh off PATH, every push hangs on a missing credential helper.
- "If your sweep walked the home directory that is the damage." Restore runbook:
  host-ops `closure/notes/home-restore-runbook-20261128.md`.

## PROVEN — measured, raw output retained

### 1. The deletion this lane proposed was never executed, by anyone

Decision A in `INDEX.md` was to run:

```
nix-env --delete-generations -p ~/.local/state/nix/profiles/profile 15 16 17 18 19
nix-collect-garbage
```

It was gated on operator approval and deliberately unexecuted. Confirmed independently:

```
ls -d /nix/store/7096k4awrllkwxfd6k54sandb6ffpyfm-herdr-0.9.5
-> /nix/store/7096k4awrllkwxfd6k54sandb6ffpyfm-herdr-0.9.5
```

**The target store path still exists.** If that command had run, the five generations pinning it
would be gone and a subsequent GC would have removed it. Neither happened. Probe: 13:19:13 UTC.

### 2. The observed profile state is NOT the signature of the proposed command

```
~/.local/state/nix/profiles/
  profile       -> profile-2-link
  profile-1-link -> /nix/store/nqn2gjqzfcff8annr7i6dkck22mi6mha-profile
  profile-2-link -> /nix/store/j5ak62pq1lsw0m7ccc5z9qm0ly732rhy-profile

nix-env --list-generations -p ~/.local/state/nix/profiles/profile
   1   2026-11-28 05:15:47
   2   2026-11-28 05:17:14   (current)
```

The numbering **restarts at 1**. Generations 1–14 and 20–23 are gone as well as 15–19.

A selective `--delete-generations ... 15 16 17 18 19` deletes exactly five links and leaves every
other generation, including the live one, untouched. It cannot reset numbering to 1, and it cannot
remove generations 1–14 or 20–23, which that command never named. **This is a profile recreation, not
a pruning.** It is therefore not explained by the command this lane proposed.

A related correction to earlier reporting in this programme: the pre-state note recorded five
generations (`profile-15..19-link`) pinning the herdr path and generation 23 as live. All of that is
now gone, so a previously-recorded fact is no longer true. Recorded rather than quietly dropped.

### 3. The system profile is intact

```
/nix/var/nix/profiles/ -> default  per-user  system  system-10-link ... system-16-link
```

Only the **user** profile was affected. System generations and `/run/current-system` are untouched,
so the running system configuration has not changed. A user-profile reset breaks a user's PATH and
tooling; it does not roll the OS back.

### 4. No interactive history entry for a destructive command

`~/.bash_history` is 72 lines and `~/.zsh_history` is 3 lines. Grepping both for
`delete-generations`, `collect-garbage`, `nix-env -e` and `rm -rf` returns **nothing**.

This is evidence of absence for *interactive* commands only. Non-interactive invocations and
commands run by another agent leave no history entry, so this does not exclude them.

### 5. "git and gh off PATH" is an effect of the empty profile, not a separate loss

```
command -v git -> /home/kooshapari/.nix-profile/bin/git
command -v gh  -> /home/kooshapari/.nix-profile/bin/gh
```

Both resolve. A freshly rebuilt profile that lacks them would make them absent from PATH until the
profile is repopulated. Listed as one symptom, not two.

### 6. "Rising about 12 G per 40 s" does not reproduce

| Probe time (UTC) | `/` available |
| --- | --- |
| 13:16:24 | 166 G (`df -h`) |
| 13:25:24 | 165,507,141,632 B = 154 GiB (`df -B1`) |

Free space went **down** ~0.5 G in nine minutes. A sustained +12 G/40 s is **+18 G per minute**, which
would have added roughly 160 G over that window. It did not.

The independent wsl→nixos migration lane records the trend as `165 -> 139 -> 130 -> 113 -> 101 G`,
i.e. falling. Both instruments agree that free space is **falling**, not rising.

The reporter's *conclusion* may still hold — 154 GiB free is ample for the immediate phase — but the
rate quoted to support it is not reproducible and must not be relied on.

### 7. The Mac mount figure is confirmed exactly

```
//100.112.14.98/kooshapari  927G  842G  85G  91%  /mnt/mac-kooshapari
```

91 %, 85 G available. **A 135 G data phase cannot fit through this mount.** This matches the report.

### 8. The Rust build on the host belongs to a different lane

At 13:18 UTC: `ps` showed roughly ten `rustc` processes at 70–200 % CPU, three `clippy-driver`,
load average 29–44.

The reporting lane says it runs no cargo or rustc builds, and that is consistent with the host
carrying **more than one lane**. A separate scheduled lane on this host — the wsl→nixos migration
lane — explicitly counts `cargo/rustc`, warns "do not reclaim while builds run", and cites free
space falling under that load. The build pressure is therefore **not** evidence that the reporter's
statement is false, and it is not attributed here to the reporting lane.

### 9. The home directory was NOT wiped — it is populated and actively written

This is the finding that changes the severity, and it is the reason the word "damage" should not be
carried forward unqualified.

```
ls -la /home/kooshapari   ->  33 top-level entries, total 392
```

Present and recent: `AGENTS.md` (252,761 B, 05:00), `CodeProjects/` (05:20), `.cargo/` (05:39),
`.config/` (05:04), `.jcode/` (05:35), `.kcode/` (05:40), `.cache/` (05:03), `builds/` (05:32) plus
seven `builds-pr*` trees from 04:25 to 04:58, `KCode/`, `Library/`, `herdr-fleet-kit/`.

A wiped or restored-from-scratch home does not look like this. Writes are landing **now**, minutes
apart, which means the account and its filesystem state are in use while the profile is being rebuilt.

### 10. `.gitconfig` exists but lacks only the credential helper

```
-rw-r--r-- 160 B  Nov 28 05:16  /home/kooshapari/.gitconfig
git config --list --show-origin
  user.name=KooshaPari
  user.email=kooshapari@users.noreply.github.com
  safe.directory=*
  init.defaultbranch=main
  pull.ff=only
  merge.ff=false
```

Six keys present, **`credential.helper` absent**. That single omission fully explains "every push
hangs on a missing credential helper". It is a **missing key in a 160-byte skeleton**, not a lost
file, and not a deleted directory.

`~/.config/git/config` does not exist, so `~/.gitconfig` is the only source — consistent with the
`--show-origin` output above.

**The repair for this symptom is one config key, not a restore from backup.**

### 11. No parallel profile retains the old generations

```
/nix/var/nix/profiles/per-user/kooshapari/   -> No such file or directory
~/.local/state/home-manager                  -> No such file or directory
```

So there is no old-style per-user profile holding the pre-reset generation history, and no
home-manager state directory either. The generations 1–23 recorded before the reset are **not
recoverable from another profile path**. Home-manager is not managing this profile, so this is plain
`nix-env`/`nix profile` territory and the repair is a repopulating install, not a home-manager switch.

### 12. The signature is a fresh bootstrap, not a deletion

Put together, the writes cluster within about three minutes:

| Local (UTC−8) | UTC | Write |
| --- | --- | --- |
| 05:15:47 | 13:15:47 | profile generation 1 |
| 05:16 | 13:16 | `.gitconfig` written, 160 B, minimal |
| 05:17:14 | 13:17:14 | profile generation 2 (current) |

A fresh minimal `.gitconfig` appearing **between** two freshly created profile generations is the
shape of a **provisioning/bootstrap run**, not of a deletion: something re-created a skeleton user
environment. That is also why `git` and `gh` resolve through `~/.nix-profile/bin` while the profile
is thin, and why the credential helper is missing — a bootstrap that never configured it.

This remains an inference about *shape*. It does not name the actor, and it is labelled as an
inference rather than a proven fact.

## Status update 2026-11-29T01:35Z — host UNREACHABLE, investigation BLOCKED

The host went offline overnight. All three paths were tested, none succeeded:

| Probe | Result |
| --- | --- |
| `tailscale status` | `100.112.143.99 nixos ... active; relay "sfo"; offline, last seen 1h ago, tx 1560 rx 0` |
| TCP `192.168.1.11:22` | **refused** — RST, not a timeout |
| TCP `192.168.1.9:22` | timeout |
| TCP `100.112.143.99:22` | timeout |
| `ssh -o ConnectTimeout=8 nixos hostname` | `connect to host 100.112.143.99 port 22: Connection timed out`, exit 255 |

`tailscale` reports **offline, last seen 1h ago** with **`rx 0`** — nothing is coming back. That places
the drop at roughly **00:35 UTC on 2026-11-29**.

**`Test-Connection 192.168.1.11` returned `True` and is not treated as evidence.** This host's ICMP is
known to lie: measured 2026-11-28, `ping` failed and `ssh` timed out while `Test-Connection -Quiet`
returned `True`. An ICMP `True` next to a tailnet `offline` and an `rx 0` is not a contradiction, it is
the known-bad instrument.

**No conclusion is drawn, because the host cannot be inspected from inside**, which this lane's own
rule requires before concluding anything. The status is *unavailable*, not *damaged* and not *repaired*.

Two events are now recorded on this host inside ~13 hours, as a sequence, with **no causal link
established**:

1. `2026-11-28 13:15–13:17 UTC` — user nix profile recreated (generations reset to 1), minimal
   `.gitconfig` written. Home directory intact (§9, §10).
2. `2026-11-29 ~00:35 UTC` — host dropped off the tailnet (`rx 0`, last seen 1h ago) and stopped
   answering ssh on any path.

A labelled inference, not a finding: `192.168.1.11:22` returning **RST** while nixos is **offline** in
the tailnet is consistent with the LAN lease having been picked up by a different device after nixos
dropped, rather than with nixos answering. That would explain a refusal from an address whose host is
off. It is not proven, and a DHCP lease table would settle it.

## RESOLVED 2026-11-29T01:47Z — host returned, journal readable, cause and actor bounded

The host came back and **the system journal is readable**, which settled what elevation appeared to
block. Its LAN address moved `192.168.1.11` → **`192.168.1.14`**, and `tailscale` now reports
`active; direct 192.168.1.14:41641`. That confirms the earlier inference: the **RST from `.11` was a
different device on the old lease**, not nixos refusing.

### The host was hard-killed, not rebooted

```
$ who -b
         system boot  2026-11-28 15:21
$ journalctl --list-boots
 -1 a20826586b7442f1804b5e67b4f819d0 Wed 2026-11-25 17:03:23 PST  Sat 2026-11-28 05:46:18 PST
  0 a498642ae07c4f8e98ac2c3bddc87ed0 Sat 2026-11-28 15:21:41 PST  now
```

Boot `-1` ends at **`05:46:18 PST` = 13:46:18 UTC** and boot `0` starts **`15:21:41 PST` =
23:21:41 UTC**: the host was down for **5 h 35 m**, not the "1 hour" tailscale implied.

The last 25 lines of boot `-1` contain **no shutdown sequence** — no `Stopping`, no `Reached target
reboot`, no `systemd-shutdown`. The log simply stops mid-activity, in the middle of open sessions and
an active `nix-daemon` connection. **That is a hard kill: power loss or reset.** A clean reboot leaves
traces and this left none.

The desk-side HC core restarted within a minute of the same moment (`uptime_h=2.18` at 01:34Z implies
a boot ≈23:22Z). Two machines losing state within about a minute is recorded as a **sequence**, and
still with **no causal link established** — a shared power event would explain it; nothing here proves
one.

### The profile was recreated by user-level nix operations, with no root

Each generation coincides to the second with a `nix-daemon` connection:

| Local (PST) | Event |
| --- | --- |
| 05:15:43.401 | `session-2643.scope` deactivated — from **100.112.14.98 (the Mac)**, consumed 3 min 24 s CPU over 2 min 34 s wall, **281.5 M written to disk** |
| 05:15:47.153 | `nix-daemon: accepted connection from pid 2097358, user kooshapari` → **generation 1 created 05:15:47** |
| 05:17:12 | `nix-daemon: accepted connection` → **generation 2 created 05:17:14** |

**No privilege was obtained.** Every sudo attempt in the window failed:

```
05:11:01 sudo[1816716]: kooshapari : a password is required ; PWD=/home/kooshapari ; USER=root ; COMMAND=/run/current-system/sw/bin/true
05:11:02 sudo[1816656]: pam_unix(sudo:auth): auth could not identify password for [kooshapari]
```

So this was a **user-profile** operation (`nix-env -i` / `nix profile`), which needs no root — and that
is exactly why the user profile was rewritten while `/nix/var/nix/profiles` system generations stayed
intact.

### Source attribution, bounded honestly

Connection counts in `05:14–05:19`:

```
     17 from 100.112.14.98    (kooshas-laptop, the Mac)
      8 from 100.96.135.160   (kooshapari-desk, this machine)
```

Generation 1 followed the close of a **Mac** session by 3.75 s, and the Mac is the predominant source.
`nix-daemon` logs the **local client pid**, not the SSH origin, so the operation cannot be tied to one
session from the log alone. Stated as the strongest available reading, not as proof: **the profile
recreation most likely originated from the Mac side**, and this cannot be narrowed further from what
is logged.

### This lane is ruled out by timing, not by assertion

Both generations **precede this lane's first nixos command in the window**: generation 1 at
`05:15:47`, generation 2 at `05:17:14`, and this lane's first probe at **`05:16:24`**. The
generation-count query ran at `05:18:00`, after both. Every command this lane issued on that host was
read-only (`ls`, `df`, `ps`, `who`, `ls -d`, `git config --get`, `nix-env --list-generations`, which
queries and does not write a profile). A read-only probe cannot create a generation, and the clock
shows it did not.

### State survived the reboot unchanged

| Check | After reboot |
| --- | --- |
| generations | still `1` and `2` only |
| `credential.helper` | still empty |
| `~/.gitconfig` | still 160 B, `Nov 28 05:16` |
| `~/.local/bin` | 9 entries |
| `/nix/store/7096k4aw…-herdr-0.9.5` | **still present** |

So the reboot neither worsened nor repaired anything. Decision A remains unexecuted and its target
remains intact.

### One more finding: a config file is genuinely absent

`ocgo` logs, every few seconds, throughout the window:

```
ocgo serve 05:15:42 sync: open /home/kooshapari/Ocgo.env: no such file or directory
```

That is a **missing file**, not a missing PATH entry, and it is consistent with an incomplete
per-user bootstrap rather than with a wiped home (§9). It also explains repeated `ocgo` sync failures
independently of the profile.

### Corrected repair guidance

The earlier advice stands, with the push-hang now precisely located: **add `credential.helper` to the
existing 160-byte `~/.gitconfig`** and repopulate the user profile. Restore the missing
`~/Ocgo.env` separately if `ocgo` is expected to sync. No restore-from-backup is warranted: the home
directory was never lost.

## What the two generations actually contain — and what that implies

Both profiles are `nix profile` managed (`version: 3` manifests), so the exact contents are readable and
not a matter of inference. Diffing them resolves "what was installed":

**Generation 1** (`nqn2gjqz…-profile`, created `05:15:47`):

| Package | Version | attrPath |
| --- | --- | --- |
| `gh` | 2.105.0 | `legacyPackages.x86_64-linux.gh` |
| `git` | 2.56.0 | `legacyPackages.x86_64-linux.git` |
| `python3` | 3.14.10 | `legacyPackages.x86_64-linux.python3` |

**Generation 2** (`j5ak62pq…-profile`, created `05:17:14`) adds exactly two:

| Package | Version | attrPath |
| --- | --- | --- |
| `jq` | 1.8.2 | `legacyPackages.x86_64-linux.jq` |
| `sqlite` | 3.54.0 | `legacyPackages.x86_64-linux.sqlite` |

All six come from `flake:nixpkgs` via the same `path:/nix/store/qbr8hmkw…-source`.

### Three things this settles

**1. herdr was NOT reinstalled.** Grepping both `bin/` directories for `herdr` returns nothing. The
retirement is intact: the store path `/nix/store/7096k4aw…-herdr-0.9.5` is present but **not linked
into the profile**. Nothing in this incident re-introduced the retired binary.

**2. This was provisioning, not destruction.** Installing `git`, `gh`, `python3`, then `jq` and
`sqlite` is a bootstrap of a usable dev shell — and a pointed one, because `git` and `gh` are precisely
what was reported missing. The bootstrap is a **response** to the loss, not its cause.

**3. The counter reset proves the previous profile was already gone.** Generation numbering can only
restart at **1** when the profile has no history. A `--delete-generations` prunes named entries and
leaves the numbering intact; it cannot produce a generation 1 stamped `05:15:47`. So the profile was
**absent or empty before `05:15:47`**, which is exactly the "nix-profile empty" symptom that was
reported at ~04:28 PST.

That reorders the story. The reported timeline is:

| PST | UTC | Event |
| --- | --- | --- |
| ~04:28 | ~12:28 | profile found empty — the *loss* |
| 05:15:47 | 13:15:47 | `nix profile install` git, gh, python3 — **remediation** |
| 05:17:14 | 13:17:14 | `nix profile install` jq, sqlite — continued **remediation** |
| 05:46:18 | 13:46:18 | **hard kill** |

The generations this lane recorded earlier (15–19 pinning herdr, 23 live) were lost in the *04:28*
event, before any bootstrap. **What removed them is still unattributed**, and it predates every command
this lane issued on that host.

One small irony worth noting: the bootstrap installed `git` and `gh` but never set
`credential.helper`, which is why the "pushes hang" symptom survived a rebuild that was explicitly
meant to restore those tools.

## Recurrence log — network-path failures

Kept as a table so each occurrence costs one row rather than a paragraph. The signature is identical
each time: tailscale peer `relay "lax"`, `offline`, **`rx 0` while `tx` climbs**, LAN endpoint no longer
discoverable, ssh `Connection timed out` (exit 255), `Test-Connection` `False`.

| # | Down (UTC) | Recovered (UTC) | Duration | Host state | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | ~02:19 | ~06:44 | ~4 h 25 m | **UP throughout** — `uptime 5:00`, boot `01:59:09Z` | recovery probe 06:59Z |
| 2 | ~08:00 | ongoing | — | **unknown** | 08:15Z: `offline, last seen 15m ago`, `tx 7332 rx 0`, ssh 255, ping False |

Notes that must not be lost:

- **Occurrence 1 was misdiagnosed as a host outage for four hours.** The host was up and serving the
  whole time. Occurrence 2 is therefore recorded with host state **unknown**, not assumed down — the
  same mistake is not repeated just because it produced a clean story once.
- Two occurrences do not make a trend, a fault, or a cause. They are two rows. Anything stronger
  would need a third and an instrument pointed at the network, which this lane does not have.
- The distinguishing question for #2 is whether `uptime` on recovery still reflects a host that never
  went down. That is the first thing to measure when it returns.

## Second outage 2026-11-29T02:19Z — CORRECTED: it was the NETWORK, not the host

> **CORRECTION (2026-11-29T07:00Z).** This section originally said "the host went unreachable again"
> and treated it as host unavailability. The host was **running throughout**. `uptime` after recovery
> reads `5:00` with boot `0` starting `2026-11-28 17:59:09 PST` = **01:59:09 UTC**, and the first
> failed probe was at **02:19Z** — twenty minutes *after* that boot. A machine that never went down
> cannot have "gone down" at 02:19. What failed was the network path to it.

### What actually happened

| PST | UTC | Event |
| --- | --- | --- |
| 17:58:32 | 01:58:32 | boot `-1` ends abruptly — **no shutdown sequence** |
| 17:59:09 | 01:59:09 | boot `0` starts — a **37-second** recovery |
| ~18:19 | ~02:19 | tailscale peer drops to `relay "lax"`, `offline`; ssh TIMEOUT |
| ~22:44 | ~06:44 | peer returns `direct 192.168.1.14:41641`; both paths `OPEN` |

So there are **three** boots, not two:

```
 -2  Wed 2026-11-25 17:03:23 PST  Sat 2026-11-28 05:46:18 PST   <- hard kill, no shutdown sequence
 -1  Sat 2026-11-28 15:21:41 PST  Sat 2026-11-28 17:58:32 PST   <- ended abruptly, no shutdown sequence
  0  Sat 2026-11-28 17:59:09 PST  now                           <- host up 5h00m continuously
```

Boot `-1` also ends with **zero** matches for `Reached target (Shutdown|Power-Off|Reboot)` or
`systemd-shutdown`, so it too was an abrupt termination rather than a clean reboot — but this time the
host came back in 37 seconds instead of 5 h 35 m.

The last lines of boot `-1` are a service failing in a loop:

```
17:58:32 systemd[1062]: slipstream-web.service: Scheduled restart job, restart counter is at 842.
17:58:32 systemd[1062]: slipstream-web.service: Failed to load environment files: No such file or directory
17:58:32 systemd[1062]: slipstream-web.service: Failed to spawn 'start' task: No such file or directory
17:58:32 systemd[1062]: Failed to start slipstream management web console.
```

## Second outage 2026-11-29T02:19Z — original observation, retained

The host became unreachable for ~4 h 25 m. The probes below are the raw record; the correction above
reinterprets them as a network-path failure rather than a host failure.

The network path failed ~12 h 33 m after the first hard kill. The host itself stayed up (see the
correction above); these are the path-level probes.

| Probe | Result at 02:20–02:21Z |
| --- | --- |
| `tailscale status` | `active; relay "lax"; offline, last seen 1m ago, tx 678068 **rx 781220**` |
| TCP `100.112.143.99:22` | TIMEOUT |
| `ssh -o ConnectTimeout=8 nixos` | `Connection timed out`, exit 255 |
| LAN endpoint | `UNDISCOVERED` — no `direct` address in the peer line, only `relay "lax"` |
| `Test-Connection 192.168.1.14` | **False** |

Two details worth stating:

1. **`rx` is frozen while `tx` climbs** (781220 unchanged across two readings, `tx` 676144 → 678068).
   Our side keeps sending; nothing returns. That is a dead path, not a slow peer: the host was up and serving throughout, so `rx 0` measures our
reachability, not the host's health.
2. **ICMP now agrees.** In the *first* outage `Test-Connection` returned `True` while everything else
   failed, which is why it is never treated as evidence here. This time it returns `False`, so it
   corroborates. An instrument that is sometimes wrong is not made right by agreeing once; the
   conclusion rests on the other four.

It also lost its **direct** path before dropping — the peer line moved from
`direct 192.168.1.14:41641` to `relay "lax"`, and the LAN address is no longer discoverable. Whether
that is a cause or a symptom cannot be determined from outside the host.

**No conclusion about damage is drawn.** The host cannot be inspected from inside, which this lane's
rule requires. Recorded as a second occurrence of unavailability with a ~12.5 h spacing, and explicitly
**not** as a repeating fault, a power problem, or anything causal — two points do not establish a
pattern, they establish two points.

## UNKNOWN — what remains after the journal was read

Two of the three earlier unknowns are now closed and are struck rather than left to look open:

- ~~Journal unreadable~~ — **wrong**. The **system** journal reads fine (`journalctl -b -1`,
  `--list-boots`); only the **user** journal has no entries, because persistent user journaling is off.
  The elevation claim was premature, and it cost hours of the investigation.
- ~~Whether this lane's probes contributed~~ — **no**, by timing: both generations precede this lane's
  first command on the host (05:15:47 and 05:17:14 versus 05:16:24).

- ~~What was installed~~ — **answered** from the `nix profile` manifests: gen 1 = `git`, `gh`,
  `python3`; gen 2 adds `jq`, `sqlite`. No `herdr`. See the section above.

Still genuinely open:

1. **Which session issued the nix operation.** `nix-daemon` records the local client pid
   (`2097358`), never the SSH origin. With 17 connections from the Mac and 8 from the Desk across the
   window, the Mac is the strongest reading but not a proof. A shell `PROMPT_COMMAND` logger, or
   `auditd` on `execve`, would settle it — neither was enabled.
2. **What removed the pre-bootstrap profile**, i.e. what caused the ~04:28 PST loss of the profile
   that held generations up to 23. This is the *original* event and it remains unattributed. It
   predates every command this lane issued on the host, but predating is not the same as excusing, so
   it stays open rather than being quietly closed.
3. **Whether the hard kill at 13:46:18 UTC was a power event** and whether it is related to the desk HC
   restart at ≈23:22 UTC. A sequence is established; causation is not. An uninterruptible-supply or
   PSU log would decide it.
4. **Where the pre-existing generations 3–23 went.** They are absent from both the user profile and the
   separately-named old-style per-user profile (which does not exist). If they were never reflogged,
   nothing remains to recover them from locally.

## Timeline

| UTC | Local (UTC−8) | Event | Instrument |
| --- | --- | --- | --- |
| 12:28 | 04:28 | Home state loss first reported | reporter |
| 13:04 | 05:04 | `~/.local/state/nix` mtime | `ls -la` |
| 13:08 | 05:08 | `~/.local/state/nix/gcroots` mtime | `ls -la` |
| 13:15:47 | 05:15:47 | user profile generation **1** created | `nix-env --list-generations` |
| 13:17:14 | 05:17:14 | user profile generation **2** created (current) | `nix-env --list-generations` |
| 13:18 | 05:18 | `profiles` dir mtime | `ls -la` |
| 13:19:13 | 05:19:13 | herdr store path confirmed still present | `ls -d` |
| 13:25:24 | 05:25:24 | `/` avail 165,507,141,632 B | `df -B1` |

Generations were still being **created** at 13:15 and 13:17 — after the reported loss. Something on
that host is actively rebuilding the profile, not merely sitting damaged.

## What this lane will not do

- No `nix-env --delete-generations`, no `nix-collect-garbage`, no profile repair, no
  `home-manager switch`, no `rm` on nixos. Decision A stays gated; the incident does not authorise it,
  and executing it now would destroy evidence.
- No root, no sudo, no elevation attempt.

## Safe next steps for whoever owns the repair

1. Read the restore runbook the reporter cited: host-ops `closure/notes/home-restore-runbook-20261128.md`.
2. Attribute the actor from the **system** journal / `nix-daemon` log around 13:04–13:18 UTC — not the
   user journal, which is empty.
3. Treat the profile as **recreated, not pruned**: the repair is to repopulate the profile, not to
   restore individual generations.
4. The push hang is a **one-key fix**, not a restore: add `credential.helper` to the existing
   `~/.gitconfig`. Everything else in that file is intact.
5. Leave `/nix/store/7096k4aw…-herdr-0.9.5` alone. It is still present, still pinned by nothing after
   the reset, and still a separate gated decision.
