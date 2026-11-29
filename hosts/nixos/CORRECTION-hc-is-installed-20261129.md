# CORRECTION to REMEASUREMENT-20261129.md: `hc` is installed, just not on PATH

**Status: retracts section 2 of `REMEASUREMENT-20261129.md` and section 1 of
`HC-RESTORE-READINESS-20261129.md`.** Both were written from a `command -v hc` probe and
generalised to "hc is absent". That inference was wrong.

Measured 2026-11-29T07:19Z, same instrument (ssh wrapper, non-interactive shell), plus a direct
path check the first pass did not do.

---

## The correction

`hc` **is installed, is version 0.1.22, and runs**:

```
$ ls -l ~/.local/bin/hc
-rwxr-xr-x 1 kooshapari users 8279256 Nov 28 05:13 /home/kooshapari/.local/bin/hc

$ ~/.local/bin/hc --version
hc 0.1.22

$ ~/.local/bin/hc machine ls
{"machines":[]}
```

It is **not on PATH**, so `command -v hc` returns nothing:

```
PATH=/run/wrappers/bin:/home/kooshapari/.nix-profile/bin:/nix/profile/bin:
     /home/kooshapari/.local/state/nix/profile/bin:/etc/profiles/per-user/kooshapari/bin:
     /nix/var/nix/profiles/default/bin:/run/current-system/sw/bin
```

`~/.local/bin` is **not** in it. `~/.profile` and `~/.bashrc` do not add it:

```
$ grep -l 'local/bin' ~/.profile ~/.bashrc
NONE
```

And it is not a non-interactive-shell artifact — a login shell misses it too:

```
$ bash -lc 'command -v hc'
LOGIN_NOT_ON_PATH
```

## What this means for the earlier claims

| Claim in `REMEASUREMENT-20261129.md` | Correct position |
| --- | --- |
| "hc is ABSENT on nixos" | **WRONG.** hc 0.1.22 is installed at `~/.local/bin/hc` and runs. |
| "complete absence, not a PATH problem" (readiness doc §1) | **WRONG, and inverted.** It is exactly a PATH problem. |
| "state dir intact" | Still correct, and now consistent: the user tree survived the profile reset; what the reset took was the **nix profile entry that put `~/.local/bin` on PATH**. |
| Desk-side `hc machine ls` says "hc is not installed" | Correct **as the Desk observed it**, but its cause is the missing PATH entry, not a missing binary. |

The failure mode is worth naming, because it is the one this repo keeps re-learning: **an
absence probe (`command -v`) was treated as an absence fact.** The binary's own `--version` was
never run against its real path until now. A path check answers "is it reachable by name", not
"is it installed", and only the second answers the question that was being asked.

## So what is actually broken

`hc` is present and functional but **unreachable by name** for any process that inherits the
default PATH — including the SSH commands the Desk uses to probe this host. That is why a working
runtime was reported as missing.

The repair is a **one-line** change: add `~/.local/bin` to PATH in `~/.profile`. It is much
smaller than the install that `HC-RESTORE-READINESS-20261129.md` proposed, and that document's
install procedure is **withdrawn** as the fix for this symptom.

## Why the repair is not applied here

Deliberately not executed, for two reasons that are both current:

1. **A sibling lane is live on this host.** A `cargo test -p herdr-app` build ran under a
   `systemd-inhibit` idle lock through 07:14Z, and the lane has committed to the NixOS topic as
   recently as 07:00Z.
2. **`hosts/nixos/INCIDENT-20261128-user-profile-reset.md` declares the incident read-only**:
   "Status: open, read-only investigation. No repair attempted." Its own section "What this lane
   will not do" refuses profile repair outright. Editing `~/.profile` to repopulate what the reset
   removed is squarely a profile repair on a host whose incident owner has said not to.

So the correct state for this is **diagnosed and gated**, not unblocked. That is a change from
what the readiness doc said ("wait for the lock, then install") — the lock is not the only gate,
and the install was the wrong remedy anyway.

## One housekeeping note

`~/.local/bin/$n` is a **dangling symlink to `$S/bin/$n`, dated 2026-11-28 05:04:28 -0800**. It
predates every 2026-11-29 session and is therefore **not** residue from this work — an earlier
`for n in ...; do echo "$n"` style probe on that host evidently expanded an unset variable. It is
recorded here so that a later reader does not attribute it to this lane, or mistake it for
evidence. Not removed: it is inside a user tree an open incident is treating as read-only.
