# Residue pre-state, Mac and NixOS — 2026-11-28T12:00Z

Read-only capture taken before any cleanup, so that an approval becomes a one-command execution with a
pinned before-state. Two passes: a narrow targeted probe, then a **wider** probe to test whether the
census counts reproduce.

**Headline: the operator-gated cleanup is substantially smaller than the census implied, and one item
is already done.** Two of the census's three NixOS claims do not reproduce, and the Mac symlink no
longer exists.

Access note: the first attempt used bare IPs and failed for two different reasons — `100.112.14.98`
defaulted to user `koosh` (Mac wants `kooshapari`) and `192.168.1.11` tripped `Host key verification
failed` (new address). The **SSH alias** (`mac`, `nixos`) is the working form because it carries the
right user and host key. An IP is not an alias.

---

## MAC — `Kooshas-Laptop.local`, up 8 days 4:47, load average 214.25

| Item | Result | Label |
| --- | --- | --- |
| `/opt/homebrew/bin/herdr` exists | **`PATH_ENTRY_EXISTS=no`** | **PROVEN absent** |
| `/opt/homebrew/bin/herdr` is a symlink | **`IS_SYMLINK=no`** | **PROVEN absent** |
| bare `herdr` resolves | `command -v herdr` → exit 1 | PROVEN not resolvable |
| `~/.config/herdr` | ABSENT | PROVEN absent |
| `~/.local/state/herdr` | ABSENT | PROVEN absent |
| `~/.local/bin/herdr` | ABSENT | PROVEN absent |
| brew formula / Cellar | none (`brew list` exit 1, no Cellar match) | PROVEN absent |

**The "dangling Homebrew symlink" from the census no longer exists.** There is nothing to remove. That
census item is **already resolved** — by whom and when is UNKNOWN, and no deletion was performed by
this lane.

### What IS present, and why it is not legacy

| Item | Result | Interpretation |
| --- | --- | --- |
| `~/Applications/Herdr.app` | EXISTS, bundle id **`dev.herdr.app`**, version **`0.1.17`**, Mach-O arm64, signed, **running as PID 97198** | **OUTDATED HC, not legacy Herdr.** `0.1.17` is the same 0.1.x line as the current `0.1.22`. This is version skew inside the *current* product line, not `herdr-legacy` residue |
| `~/.local/bin/herdr-core` | symlink (75 B) → `~/.local/share/herdr-core/current/Contents/MacOS/herdr-core`, Mach-O arm64 | current HC; `--version` → **`hc 0.1.22`** |
| sockets, wider search | **2**: `~/.config/herdr-app/herdr-app.sock`, `~/.jcode/scratch/herdr-remote-38582-nixos-default.sock` | both non-legacy: one current app socket, one jcode agent scratch socket |

**Consequence:** the Mac item is **version hygiene, not legacy retirement**. Retiring legacy Herdr does
not require touching `Herdr.app 0.1.17`. Whether to update it to `0.1.22` is a separate decision and is
**out of scope** for this programme.

---

## NIXOS — `nixos`, up 2 days 10:55, load average 17.54

### The one confirmed legacy artifact

| Item | Result | Label |
| --- | --- | --- |
| `/nix/store/7096k4awrllkwxfd6k54sandb6ffpyfm-herdr-0.9.5` | **EXISTS** | **PROVEN present** — this is the legacy package |
| store paths matching `*herdr*` | **1** | PROVEN |

### Two census claims that DO NOT reproduce

| Census claim | Wider measurement | Label |
| --- | --- | --- |
| **17 dead `herdr.sock` files** | whole-filesystem search excluding `/nix/store`, `/proc`, `/sys`: **`ALL_FS_SOCKET_COUNT=1`**, and it is `~/.config/herdr-app/herdr-app.sock` — the **current** app socket | **NOT REPRODUCED. PROVEN absent** at this scope |
| **2 empty fixture dirs under `/tmp`** | `TMP_HERDR_NAMED=1`, and it is a **regular file** `/tmp/agents-herdrfleet.bak`, not a directory | **NOT REPRODUCED. PROVEN absent** at this scope |

So the destructive NixOS work reduces to **one store path**, not seventeen sockets and two directories.
No socket or fixture directory remains to delete.

### What remains genuinely UNKNOWN

**RESOLVED 2026-11-28T12:09Z — see the addendum below.** The question was left open here because the
narrow test was insufficient; the depth-aware test has now answered it, and the answer **reproduces the
census's figure of 5 GC roots**, which makes the GC-root count the one census claim that was correct.

`~/.local/bin/herdr` is ABSENT; `herdr-core` on PATH is **`hc 0.1.22`** (current).
`~/.config/herdr` and `~/.config/herdr-core` are both ABSENT.

---

## Effect on the operator-gated items

| Item | Census said | Measured now |
| --- | --- | --- |
| Mac residue | "dangling symlink + HC-era plugin dir + stale socket" | **symlink already gone; nothing legacy to remove.** Outdated `Herdr.app 0.1.17` is version skew, out of scope |
| NixOS residue | "0.9.5 store path + 17 dead sockets + 2 /tmp dirs" | **0.9.5 store path only.** Sockets and fixtures not reproduced |

**Approving the old scope would have authorised work on 19 artifacts that do not exist**, against one
that does. The pre-state is therefore the deliverable this tick produced, and it is worth more than the
cleanup would have been: it turns a three-part destructive task into a one-line `nix-store --delete`
with an unresolved GC-root question in front of it.

No writes were made on either host. No socket, file, directory, service or store path was touched.

---

## Addendum 2026-11-28T12:09Z — the GC-root question is RESOLVED (5 roots, proven)

Read-only analysis via `nix-store` (`/run/current-system/sw/bin/nix-store`). No write, no delete.

### The authoritative answer: exactly 5 GC roots

`nix-store -q --roots /nix/store/7096k4awrllkwxfd6k54sandb6ffpyfm-herdr-0.9.5`

| Root link | Points at |
| --- | --- |
| `profile-19-link` | `/nix/store/ifjlx14gq6kgncs42k1axrqb254sj2sy-profile` |
| `profile-15-link` | `/nix/store/4xihqhghrvhxdyywhcm8pi6mys0g36v1-profile` |
| `profile-18-link` | `/nix/store/1jv03w2apxxq5z2nfg61jln8xfv34f77-profile` |
| `profile-16-link` | `/nix/store/7j329lbd3k20f5cy8l3gf87y7n2f0xy1-profile` |
| `profile-17-link` | `/nix/store/cnhwlk4z780qar034gjgb99brn6bi8cc-profile` |

`nix-store -q --referrers` returns exactly those same **5** profile store paths — a clean one-to-one
match, so the roots are direct referrers rather than incidental closure members.

**All five are under `/home/kooshapari/.local/state/nix/profiles/` — user profiles, not system ones**,
so this is user-level pinning and reachable without root.

### My earlier narrow test was wrong, and this corrects it

The pre-state above reported "none found" from a `profile-manifest` grep plus a top-level `ls`. The
depth-aware test — `nix-store -q --tree <link> | grep <store-hash>` — finds **`PROFILE_CLOSURE_HITS=5`**.
So that "none" was an **insufficient instrument**, not an absence, and the census's figure of
**5 GC roots was correct all along** — the only one of the census's four NixOS claims that reproduced.

### Consequence: plain `nix-collect-garbage` will NOT remove it

`nix-store --gc --print-dead` filtered for this path returns **0** lines. The path is **live**, reachable
from those five roots. So this is not a one-line delete:

1. The path is **31M** (`du -sh`).
2. To collect it, the five **profile generations** that reference it must first be removed or replaced
   (`nix-env --delete-generations`, or updating those profiles so `herdr-0.9.5` leaves their closure),
   after which `nix-collect-garbage` would take it.
3. `nix-store --delete --ignore-liveness` would remove it directly but is **explicitly not
   recommended**: it breaks the profiles that reference it and can leave the generation set
   inconsistent.

**Positive control:** `nix-store -q --roots` against a known-live `bash` store path exited 0 and returned
roots, so the tooling enumerates correctly and "5" is a measurement, not a failure artifact.

### Net effect on the operator decision

The approval is no longer "delete a store path". It is **"remove 5 user profile generations that pin
`herdr-0.9.5`, then collect garbage"** — a different and larger action than the census implied, with a
known **31M** outcome and no root requirement. That is a materially better-informed decision than either
the census or my first pre-state provided.

---

## Addendum 2026-11-28T12:11Z — the exact procedure, and it is SAFE for the live environment

Second read-only probe, to verify the mechanism I had asserted loosely. It confirms `nix-env`, rules out
home-manager, and shows the change does not touch the running system.

### Mechanism: classic `nix-env` generations — NOT home-manager

| Check | Result |
| --- | --- |
| `nix-env --list-generations -p ~/.local/state/nix/profiles/profile` | lists **generations 1–23**, generation **23 current** (exit 0) |
| `command -v home-manager` | **not found** (exit 1) |
| `~/.local/state/home-manager` | ABSENT |
| `~/.local/state/nix/profiles/home-manager*` | ABSENT |
| `/nix/var/nix/profiles/per-user/kooshapari/` | empty/absent |

So these are plain `nix-env` profile generations. `nix-env --delete-generations` **is** the right tool;
my earlier phrasing was correct in mechanism but the earlier addendum's "remove 5 profile generations"
was vaguer than it needed to be.

### The live environment does NOT depend on it

| Check | Result |
| --- | --- |
| `nix-env -q` (current profile) | **1** package, and **no herdr** in it |
| `~/.local/state/nix/profiles/profile/bin` for herdr | **no herdr** |

So `herdr-0.9.5` entered the profile at generation 15 (2026-11-20) and **left it well before the current
generation 23** (2026-11-27). Only the historical generations still pin it. **Removing them cannot
affect the running system**, because the current profile never references the package.

### The exact command, and why not `old`

```
nix-env --delete-generations -p /home/kooshapari/.local/state/nix/profiles/profile 15 16 17 18 19
nix-collect-garbage
```

- Target generations **15–19 explicitly**, because `nix-store -q --roots` listed **exactly those five**
  and no others. Generations 1–14 and 20–22 are also live roots but do **not** reference
  `herdr-0.9.5`, so they need no change.
- **`--delete-generations old` would be over-broad**: it drops all 22 non-current generations, far
  beyond the 5 that matter. Targeted is correct.
- No root required: the profiles are under `/home/kooshapari/`.
- `nix-store --delete --ignore-liveness` remains **not recommended**.

### Net effect

The operator decision is now a **two-command, no-root, live-environment-safe** action with a 31M outcome,
and the blast radius is pinned to five named generation numbers that were verified as the only roots.
That is the smallest correct action, and it is materially different from both the census ("5 GC roots",
vague) and my first pre-state ("none found", wrong).


