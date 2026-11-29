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

## UNKNOWN — cannot be settled from this lane
1. **Who or what recreated the user profile.** The user journal has **no entries** for the window
   (`journalctl --user --since '2026-11-28 12:20:00'` → `-- No entries --`), so persistent user
   journaling is not capturing it. The system journal is not readable by this account either:
   `id` returns `groups=users,wheel,networkmanager,input,podman,uinput` — **no `systemd-journal`
   group**. So attribution needs `sudo`, and elevation is declined here rather than unavailable by
   accident. This is a bounded negative: the evidence exists and this lane cannot read it.
2. **Whether generations 1–14/20–23 were deliberately deleted or the profile directory was removed
   and recreated.** The `profiles` dir mtime is 05:18 local (13:18 UTC) and `~/.local/state/nix` is
   05:04 local (13:04 UTC), which brackets the event but does not name the actor.
3. **Whether this lane's earlier probes contributed.** They were read-only (`ls`, `df`, `ps`, `stat`,
   `nix-env -q --list-generations`, `nix-store --gc --print-dead`), and `--print-dead` computes but
   deletes nothing. I hold no record of a mutating command from this lane, and §1 proves the one
   mutation it proposed did not happen. That is not the same as proving a negative: this session's
   earlier command log cannot be fully re-read, so the honest status is *unattributed*.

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
