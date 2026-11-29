# nixos reachability: two faults, partly fixed, 2026-11-29T07:28Z

The Desk reported `nixos: unreachable`. That single verdict was hiding two independent faults.
The first is now fixed. The second is diagnosed, with its exact remedy.

Everything below is measured; the `why` string changing mid-investigation is the evidence that
these are two faults and not one.

---

## Fault 1 (FIXED): the `herdr-core` name was missing

The Desk does not run `hc` on a remote. It runs, verbatim:

```
p=$(command -v herdr-core) || p=$HOME/.local/bin/herdr-core
[ -x "$p" ] || { echo "herdr-core is not installed here" >&2; exit 127; }
exec "$p" connect
```

On nixos only `~/.local/bin/hc` existed — an **8,279,256-byte regular file**. There was no
`herdr-core` name anywhere, so the desk's probe failed at `127` and reported
`hc is not installed on ... nixos`.

It is the same binary. `hc` accepts every core verb the desk needs:

```
$ hc connect --help   -> "Speak the protocol over stdin/stdout (`ssh box hc connect`)"
$ hc serve --help     -> Usage: hc serve [OPTIONS]
$ hc hold --help      -> Usage: hc hold [OPTIONS] --socket <SOCKET>
```

The Mac, which works, ships **both names as symlinks to one binary**:

```
~/.local/bin/hc         -> ~/.local/share/herdr-core/current/Contents/MacOS/herdr-core
~/.local/bin/herdr-core -> ~/.local/share/herdr-core/current/Contents/MacOS/herdr-core
```

### Proof of fix, staged without touching the real directory

```
symlink staged in a temp dir:
  herdr-core connect (no stdin)          -> RC=0
  desk's exact one-liner with it on PATH -> RESOLVED=.../herdr-core, CONNECT_RC=0
  control, no symlink                    -> "herdr-core is not installed here", RC=127
```

### Applied

One additive symlink, no clobber check bypassed, no restart, no service change:

```
$ ln -s hc ~/.local/bin/herdr-core
lrwxrwxrwx 1 kooshapari users 2 Nov 28 23:26 /home/kooshapari/.local/bin/herdr-core -> hc

$ ~/.local/bin/herdr-core --version
hc 0.1.22

desk's exact probe line -> RESOLVED=/home/kooshapari/.local/bin/herdr-core, VERSION=hc 0.1.22, PROBE_OK
```

Verified through the Desk's real invocation form (PowerShell arg-array, matching
`hc machine add --via`'s CommandLineToArgvW semantics), not just a piped shell.

**This did not require an install, a PATH edit, or a profile change.** The binary, the running
`hc serve` / `hc hold` core, and `~/.local/state/herdr-core/` were all already in place.

## Fault 2 (NOT fixed, diagnosed): the core identity was regenerated

After fault 1 was removed, the Desk's `why` string **changed** — which is how we know these are
two faults:

| | before symlink | after symlink |
| --- | --- | --- |
| `state` | unreachable | unreachable |
| `why` | `hc is not installed on ... nixos` | `a different core answers there ("f559e5c8...")` |

The identities disagree:

```
nixos core.json :  {"id": "f559e5c80a81d8eab731b3b43340d018",
                    "name": "nixos",
                    "machine_id": "7e9b15fff7954240a840ae3d3a8f10a3"}
desk remembers  :  81a9243a9f881df5ab846f876c47d771
```

`~/.local/state/herdr-core/default/core.json` was written `2026-11-28 23:19:39 -0800` — the same
window as the profile/state reset. **The reset regenerated the core identity**, so the Desk is
holding a peer id that no longer exists. This is the machine-readable consequence of the incident
`hosts/nixos/INCIDENT-20261128-user-profile-reset.md` already describes.

nixos still knows the Desk and the Mac:

```
peers.json: 871d34df... -> macbookpro    e053d160... -> kooshapari-desk
```

### Remedy (not applied)

The Desk must accept the new identity. That is a **desk-side registry change** —
`hc machine rm nixos` then `hc machine add nixos` — so the decision sits with whoever owns the
Desk's peer records, not with nixos, and it may require an interactive login on the Desk
(`hc machine login` refuses: "logging in needs a terminal").

Not applied here because: it mutates the Desk's machine registry and plausibly needs a person at
the Desk. It is also not urgent — nixos's own core is running and healthy; only the Desk's
*record of it* is stale.

## Corrected understanding of the earlier claims

- "hc is ABSENT on nixos" (`REMEASUREMENT`, #9) — **wrong**, retracted in #11. It is a PATH/name
  problem, not an absence.
- "0.9.5 store path is the nixos residue" (#9) — still correct and unchanged.
- The `why` string is **not** a defect list. Per INDEX's own classification, it is a transport
  signal; here it tracked the transport fault correctly and then switched to the session fault.

## Method note

The single most useful measurement in this investigation was **re-reading the same field after
changing one thing**. `since_ms` staying at `1795908245171` proved the verdict was latched and not
re-measured; then `why` changing after the symlink proved the latch could clear and had exposed a
different fault beneath. One field, read twice, separated "no fix" from "fix worked, next problem".
