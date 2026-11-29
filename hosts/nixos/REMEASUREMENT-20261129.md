# NixOS state re-measurement, 2026-11-29T06:56Z

Read-only measurements taken over the working ssh wrapper. Every claim below names its
instrument. Where a measurement contradicts a stored document, the contradiction is stated as
a correction rather than silently preferred.

**Contention note:** the branch `chore/legacy-preservation-20261126` received commits at
`06:48:48Z` and `07:00:17Z` while this was being measured, so another lane is active on the
NixOS topic. This file is on its own branch and does not modify that branch's documents.

---

## 1. NixOS is REACHABLE — the stored "offline" state is stale

```
$ ssh nixos "hostname; uptime"
nixos
 22:56:12  up  4:56, 1 user, load average: 1.24, 2.77, 3.82
```

Reachable at `100.112.143.99` (tailnet). The LAN address `192.168.1.11:22` still times out, and
the Mac control answered in the same batch (`MacBookPro.lan1`), so the transport was healthy when
the negative was taken. Per the report's own Method note 13, the tailnet path is what works now;
it is not necessary to re-derive why the LAN path fails to conclude that the host is up.

**Correction:** earlier state recorded NixOS as unreachable on all three known addresses. That is
now false for the tailnet address. It was true when measured; it is not true now.

## 2. `hc` is ABSENT on nixos — this contradicts the report's HC claim

The retirement report states, under PROVEN:

> HC identity: Desk `e053d16013d3693604448a7e483c9dc6`, Mac `871d34df79104d5d90b43ce96feb6260`,
> NixOS `81a9243a9f881df5ab846f876c47d771`, all v0.1.22.

Measured now:

```
$ command -v hc                      -> (nothing)
$ bash -lc 'command -v hc'           -> HC_ABSENT_LOGIN
$ nix profile list | grep '^Name:'   -> gh, git, jq, python3, sqlite
```

Six explicit paths checked, all absent: `/run/current-system/sw/bin/hc`,
`/etc/profiles/per-user/kooshapari/bin/hc`, `~/.nix-profile/bin/hc`,
`~/.local/state/nix/profiles/profile/bin/hc`, `~/.cargo/bin/hc`, `/usr/local/bin/hc`.
The login shell does not find it either, so this is not a non-interactive PATH artifact.

`hc machine ls` from the Desk independently reports:

```
{"name":"nixos","state":"unreachable","why":"hc is not installed on ... nixos"}
```

**This is a live gap, not a legacy-Herdr issue.** HC is the sanctioned successor runtime, and the
report lists it as present on all three hosts. On NixOS it is not installed. The likely cause is
the 2026-11-28 user-profile recreation documented in
`hosts/nixos/INCIDENT-20261128-user-profile-reset.md` — the profile now holds five unrelated
packages and no `herdr-core` — but that is an inference from profile contents, not a proven
causal chain, and is labelled as such.

## 3. The pinned 0.9.5 store path is NO LONGER ROOTED

The report states the nixos residue is "one store path pinned by exactly 5 `nix-env` generations".
Measured now:

```
SP=/nix/store/7096k4awrllkwxfd6k54sandb6ffpyfm-herdr-0.9.5
du -sb $SP                       -> 31597085 bytes
nix-store --check-validity $SP   -> OK (still on disk)
nix-store -q --roots $SP         -> ROOTS=0
nix-store --gc --print-dead | grep -c herdr -> 1
nix-env --list-generations       -> only generations 1 and 2 exist
```

So the store path is **valid, still on disk, and GC-dead**: zero roots hold it, and a GC would
reclaim it. The five `profile-15..19-link` roots recorded earlier are gone, consistent with the
profile reset. Generation numbering now reads 1 and 2 only.

**Correction:** "pinned by 5 GC roots" is no longer true. The residue is collectable now. This
improves the retirement position (the residue will drain on the next GC without any deletion
action) and simultaneously invalidates the recorded root count.

## 4. Other residue, measured

| Item | Measured | Note |
| --- | --- | --- |
| Dead `herdr.sock` files in `/tmp` | **0** | was 17 |
| `/tmp` herdr fixture dirs | **39** | was 2 |
| Live `herdr`-matching processes | **1** | a `bash -c` wrapper running `cargo test -p herdr-app`, i.e. HC app build work, not legacy Herdr |
| Legacy config dirs (`~/.config/herdr`, `~/.herdr`) | both **ABSENT** | retirement holds |

The `cargo test -p herdr-app` process is worth naming explicitly: a `pgrep -f herdr` count of 1
could easily be misread as a resurrected legacy daemon. It is not. It is a build of the HC app.

---

## What this changes

- NixOS reachability: **stale**, now up.
- NixOS `hc` installation: **the report's claim is false as of now**; nixos has no HC runtime.
- NixOS 0.9.5 pinning: **stale**; 0 roots, GC-dead.
- Socket and fixture counts: **stale**; 0 sockets, 39 fixture dirs.

Nothing here was deleted or modified on the host. All commands are read-only queries.
