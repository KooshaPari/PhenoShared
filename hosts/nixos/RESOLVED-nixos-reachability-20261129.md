# nixos reachability: RESOLVED, both faults, 2026-11-29T07:35Z

Supersedes the "not applied" section of `REACHABILITY-TWO-FAULTS-20261129.md`. Both faults are
now fixed and verified from the Desk.

The acceptance test the whole investigation was for:

```
$ hc machine ls
  mac   | state=connected | id=871d34df79104d5d90b43ce96feb6260 | why=
  nixos | state=connected | id=f559e5c80a81d8eab731b3b43340d018 | why=
```

---

## Fault 1: the missing `herdr-core` name — FIXED

Applied earlier in the same session, and still holding:

```
~/.local/bin/herdr-core -> hc          (2-byte symlink)
$ ~/.local/bin/herdr-core --version
hc 0.1.22
```

The Desk probes for the name `herdr-core`; nixos had only `hc`. One binary, two names — the Mac
ships both, which is why the Mac never showed this fault.

## Fault 2: regenerated core identity — FIXED

`hc machine rm nixos` then `hc machine add --name nixos --via '<the same ssh command>'`.

That is exactly the remedy the previous document listed as "not applied, may need a person at the
Desk". It did **not** need a person. `hc machine add` is non-interactive, and only
`hc machine login` refuses without a terminal ("logging in needs a terminal"). Verified before
touching the real entry by adding a throwaway `--temp --name probe-nixos`, which came back with
the new id, then removing it.

```
before:  nixos | id=81a9243a9f881df5ab846f876c47d771 | unreachable
         why = a different core answers there ("f559e5c8...")
after:   nixos | id=f559e5c80a81d8eab731b3b43340d018 | connected
```

The id did not need to be chosen or typed: `add` discovered it by probing the host. The registry
files were backed up first (`machines.json`, `peers.json`, SHA-256 recorded) and the operation was
two `hc` verbs, not a hand edit.

## Nothing was lost

| | before (nixos unreachable) | after |
| --- | --- | --- |
| total terminals | 27 | **39** |
| `nixos/` terminals | 0 (hidden) | **12** |
| `mac/` terminals | 4 | 4 |
| desk-local | 23 | 23 |

The 12 nixos terminals were **hidden by the unreachable state, not destroyed** — `hc machine rm`
forgets a machine locally and leaves its terminals running there, which is what its own help says
("its terminals keep running there"). The re-add re-established the session and they reappeared.
mac and desk-local counts are unchanged.

## What this proves about the diagnosis

The `why` string was a correct and specific signal at every stage:

1. `hc is not installed on ... nixos` — literally true, the *name* did not exist.
2. `a different core answers there ("f559e5c8...")` — literally true, an identity mismatch.
3. absent after fix — connected.

Two distinct faults, each reported accurately, each with a different remedy, neither of which was
an install. The original single verdict "nixos unreachable" could not have distinguished them.

## Residual, unrelated to reachability

- **GH Actions billing** still blocks `evidence-guard` from ever executing a step (9+ attempts).
- The nixos user profile is still the post-reset minimal set (`gh`, `git`, `jq`, `python3`,
  `sqlite`). That is the separate, still-open incident, not a Herdr fault.
- `/nix/store/7096k4aw…-herdr-0.9.5` remains on disk, unrooted, GC-dead; still a gated decision.

---

## Addendum 2026-11-29T08:24Z: unreachable again, and the host is UNKNOWN not "down"

> **CORRECTION (2026-11-29T08:31Z).** This addendum originally said "the host later went DOWN" and
> "the machine is off the network". **That was the same misdiagnosis a sibling lane had already
> corrected for occurrence 1**, which was labelled a host outage for four hours while the host was up
> and serving throughout. The signature below matches that lane's documented network-path failure
> exactly, so host state is recorded here as **UNKNOWN**, not assumed down. Retained in place rather
> than deleted, because a retracted claim is evidence about the analyst.

This document claims reachability RESOLVED. Read that precisely: **the two faults are fixed.** It does
not claim nixos is permanently online, and as of this addendum it is not reachable.

### The signature matches a known network-path failure, not a host failure

`hosts/nixos/INCIDENT-20261128-user-profile-reset.md` documents the signature of a recurring
**network-path** failure and records that occurrence 1 was misdiagnosed as a host outage for ~4h25m
while ``uptime`` showed the host up throughout. Measured at 08:24-08:31Z, every element matches:

| Documented signature | This occurrence |
| --- | --- |
| tailscale `relay "lax"` | `active; relay "lax"` |
| peer `offline` | `offline, last seen 30m ago` |
| `rx 0` while `tx` climbs | `tx 2184 rx 0` |
| LAN endpoint no longer discoverable | `192.168.1.11`, `192.168.1.9`, `10.0.0.6` all timed out |
| ssh exit 255 | `Connection timed out` |

**Host state: UNKNOWN.** Not "down". The Mac control answering in the same batch establishes that
*this host's transport* is healthy, which makes "cannot reach nixos" a statement about the path, not
about the machine's power state. It does **not** establish that nixos is running.

### Timeline, with the `why` string as the discriminator

| Time (UTC) | State | Evidence |
| --- | --- | --- |
| 07:35-07:53 | **connected** | `hc machine ls` showed nixos `connected`, `why=` empty; `herdr-core -> hc` re-confirmed over raw ssh |
| 08:02:53 | stopped being reachable | `since_ms` advanced to `1795939373359`, a fresh value distinct from the stale identity latch `1795908245171` |
| 08:24-08:31 | still unreachable | all four addresses time out; Tailscale matches the network-path signature; **Mac control answered** |

The `why` string is `cannot reach ...: no answer within 20 s`, a pure transport message. It is neither
`hc is not installed` (fault 1) nor `a different core answers there` (fault 2), which is the evidence
that this is a **third, unrelated condition**: a path failure, cause not established here.

**Nothing to fix in the two repaired faults.** They survive on disk; an unreachable host cannot be
probed. Two occurrences do not make a trend or a cause, and this document does not claim one.

**Retest obligation when it returns:**

1. Measure `uptime` **first**. If it reflects a host that never went down, this was a network-path
   failure, as occurrence 1 was.
2. Then run the acceptance test: `hc machine ls` should show `connected` with `why=` empty.
3. Confirm the two repaired faults have not recurred. Do not report "reachability regressed" from an
   unreachable verdict alone. Check which `why` string it is first.

### One reading is not a state: the path FLAPS

A sibling lane's TCP series for `100.112.143.99:22` recorded
`False, False, True, True, True, True, True, False`. That makes any single probe worthless for
claiming either an outage **or** a recovery.

Five consecutive probes from this host at 08:36-08:38Z, two independent instruments:

| Instrument | Result |
| --- | --- |
| `ssh -o ConnectTimeout=6`, 5 attempts 6s apart | **5 / 5 FAIL**, `rc=255 Connection timed out` |
| raw `TcpClient` connect :22, 5 attempts 6s apart | **5 / 5 TIMEOUT/CLOSED** |
| `Test-Connection -Quiet` | `False` |

So at that instant the path was **consistently down**, not flapping. The sibling's `True` run was a
different window. Both are true; neither generalises.

**Consequence for reporting:** a recovery claim needs consecutive passes, and an outage claim needs
consecutive failures, with the window stated. The retest above therefore probes five times and
classifies as `ALL_FAIL` / `ALL_PASS` / `MIXED (PATH IS FLAPPING)` rather than reporting one sample.

---

## Retest outcome 2026-11-29T09:16Z and recovery 09:55Z

### The scheduled retest: `ALL_FAIL`

Five probes 6s apart, then the LAN addresses, all from this host:

| Target | Attempts | Result | Exit code |
| --- | --- | --- | --- |
| `100.112.143.99` (tailnet) | 5 | **5 / 5 FAIL** | 255, `Connection timed out` |
| `192.168.1.11` (LAN) | 1 | **FAIL** | 255 |
| `192.168.1.9` (LAN) | 1 | **FAIL** | 255 |
| `10.0.0.6` (stale LAN) | 1 | **FAIL** | 255 |

Classification: **`ALL_FAIL`. Not reachable at that instant; host state UNKNOWN.** No outage and no
recovery claimed from that window.

**One element of the documented signature did NOT hold**, and that is worth more than the counts:

```
active; relay "lax"; offline, last seen 1m ago, tx 107908 rx 183736
```

`rx` was **183736**, not 0, and the peer was seen 1 minute prior. The documented pattern is `rx 0`
while `tx` climbs, i.e. a dead receive path. Here data was arriving. So this window **cannot be
asserted to be the same failure mode as occurrence 1**; the matching parts are only the relay, the
`offline` flag and the ssh timeouts.

### At 09:55Z it was reachable again, and `uptime` settles the question

Measured FIRST, as the retest obligation required:

```
nixos
 01:55:05  up  0:36,  1 user,  load average: 1.01, 1.16, 1.26
2211.21 31427.72
system boot  2026-11-29 01:18
```

`up 0:36` with boot at `01:18` local means the host's **current boot session began about 36 minutes
before that reading**, i.e. roughly **09:19Z**. The unreachability began at **08:02:53Z**. So a reboot
occurred **during** the unreachability window, and the boot session that was running at 08:02:53Z did
not survive to 09:19Z.

That is the opposite of occurrence 1, where `uptime` showed the host up throughout and the outage was
pure network. But it is **not** proof that the host was down at 08:02:53Z: a network failure could have
begun first, with a reboot happening at some point before 09:19Z. What the boot time establishes is
narrower and still decisive:

- **a host restart occurred inside the window** (occurrence 1 had none), and
- **the `rx 0` signature was absent** (`rx 183736` at 09:17Z, receive path working),

so **this window is not the same failure mode as occurrence 1** in either direction. Both the "pure
network path failure" and the "the host was down from 08:02" readings are unsupported by what was
measured. The boot time is the one fact that distinguishes them, and it says a restart happened
without saying when the first failure was.

### State after recovery

| Check | Result |
| --- | --- |
| `hc machine ls` | nixos **connected**, `why` empty |
| Diagnosed fault 1 | `~/.local/bin/herdr-core -> hc`, prints `hc 0.1.22` — **survived the reboot** |
| Desk probe line | `RESOLVED=/home/kooshapari/.local/bin/herdr-core` |
| Diagnosed fault 2 | `core.json` id still `f559e5c80a81d8eab731b3b43340d018` — **unchanged by the reboot** |
| Core running | `hc serve` + `hc hold` both present (2 procs) |
| Legacy config dirs | `~/.config/herdr` and `~/.herdr` both **ABSENT** |
| Legacy store path | `/nix/store/*herdr-0.9*` still present (1), unrooted; still a gated decision |
| Terminals | 12 `nixos/` entries report `live`, all `agent=bash` |

**The 12 "live" nixos terminals are restored shells, not surviving processes.** The host rebooted 36
minutes earlier, so nothing could have survived. `hc read nixos/t2` shows a bare prompt in the saved
cwd (`~/herdr-fleet-kit/herdr-fleet`) and `agent=bash`, which is `keep` replacing a lost program with
a shell. Counting them as recovered work would be wrong; they are recovered *placeholders*.

Both repaired faults survived a full reboot, which is the strongest evidence available that they were
real fixes rather than in-memory state.
