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

## Addendum 2026-11-29T08:24Z: the host later went DOWN, and that is not the same thing

This document claims reachability RESOLVED. Read that precisely: **the two faults are fixed.** It does
not claim nixos is permanently online, and as of this addendum it is not.

| Time (UTC) | State | Evidence |
| --- | --- | --- |
| 07:35-07:53 | **connected** | `hc machine ls` showed nixos `connected` with `why=` empty; `herdr-core -> hc` re-confirmed over raw ssh |
| 08:02:53 | **went unreachable** | `since_ms` advanced to a fresh value `1795939373359`, distinct from the stale identity latch `1795908245171` |
| 08:24 | still down | all four known addresses timed out; Tailscale `offline, last seen 24m ago`; **Mac control answered** in the same batch |

The `why` string is now `cannot reach ...: no answer within 20 s`, a pure transport message and the
correct one. It is neither `hc is not installed` (fault 1) nor `a different core answers there`
(fault 2), which is the evidence that this is a **third, unrelated condition**: the machine is off the
network, not misconfigured.

**Nothing to fix here.** The fix survives on disk; a host that is down cannot be probed. Per this
repo's method note 13, the Mac answering in the same batch is what makes "nixos is down" a statement
about nixos rather than about this host's transport.

**Retest obligation:** when the host returns, re-run the acceptance test (`hc machine ls` should show
`connected` with `why=` empty) and confirm the two faults have not recurred. Do not report
"reachability regressed" from an unreachable verdict alone. Check which `why` string it is first.
