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

| Question | Why unresolved |
| --- | --- |
| **Which GC roots pin `herdr-0.9.5`?** | 11 `profile-*-link` entries exist. My reference test (`profile-manifest` grep, or `ls \| grep herdr`) found **none** naming `herdr-0.9.5` — but that test is insufficient, because the package may sit in a *transitive* closure rather than directly in the profile's top level. Determining this needs `nix-store -q --references` walked to closure depth. **UNVERIFIED, not disproven** |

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
