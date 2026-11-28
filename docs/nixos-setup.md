# nixos setup — jcode-only scope

**Status: everything except `jcode` itself is installed and verified. `jcode` cannot
execute on this host, and that is a NixOS configuration issue, not ours.**

## Installed and verified

| Piece | Result |
|---|---|
| repo | `~/CodeProjects/harness-plumbing` at `27b05c9` |
| `bun` | 1.4.4 via `nix profile install nixpkgs#bun` (user profile, no sudo) |
| shims | `~/.local/share/harness-plumbing/bin/{hx,hx-mcp}`, PATH block in `~/.bashrc` |
| skills | 7 in `~/.jcode/skills` |
| MCP | `~/.jcode/mcp.json` → `mcpServers.hx-mcp` |
| hooks | `~/.jcode/config.toml` `[hooks]` → `hooks/state/agent-state.sh` (5 events) |
| `hx doctor` | 6/7 — `hc` 0.1.21 found, core `nixos` reachable via `hc connect` |
| `hx-mcp` | prints `hx-mcp 0.1.0 ready (tools: 11)` and answers an MCP `initialize` |

Hook entries are written but cannot fire yet, because nothing can start `jcode` here.

## The blocker: nix-ld stub refuses the binary

```
$ jcode --version
Could not start dynamically linked executable: ~/.local/bin/jcode-linux-x86_64.bin
NixOS cannot run dynamically linked executables intended for generic linux environments
```

Diagnostics gathered, in order:

| Check | Result |
|---|---|
| ELF `PT_INTERP` of the `.bin` | `/lib64/ld-linux-x86-64.so.2` |
| that path exists | yes → `/nix/store/233vwqp…-stub-ld-x86_64-unknown-linux-musl` |
| `NIX_LD` | `/run/current-system/sw/share/nix-ld/lib/ld.so` |
| `NIX_LD_LIBRARY_PATH` | `/run/current-system/sw/share/nix-ld/lib` |
| running that `ld.so` directly | works — `GNU ld.so 2.44` |
| binary size / integrity | 191,394,232 bytes, unchanged |

So the loader it wants is present, the loader it is told to use works, and the stub
still refuses. That points at the hand-rolled nix-ld in `/etc/nixos/nix-ld.nix`, whose
own header says it is "a custom overlay, not the nixpkgs module". A stub that rejects a
valid `NIX_LD` is not what upstream `programs.nix-ld.enable = true` does.

**Fix belongs to the NixOS owner, and needs sudo + a rebuild:**

```nix
programs.nix-ld.enable = true;
# plus whatever libraries the binary needs at runtime, e.g.
programs.nix-ld.libraries = with pkgs; [ zlib openssl curl libxml2 libssh ];
```

Then `sudo nixos-rebuild switch` and re-run `jcode --version`. Do not treat the custom
overlay in `nix-ld.nix` as equivalent until that comparison is done.

## Re-running the install after the fix

```sh
cd ~/CodeProjects/harness-plumbing
sh install/install.sh --profile "$HOME/.bashrc"
```

Then prove the hooks with a real session, exactly as on the mac:

```sh
jcode run 'reply with the single word ok'
tail -n 2 ~/.jcode/state/agent-ledger.jsonl   # expect "harness":"jcode"
```

## Scope note

Codex and OpenCode were deliberately **not** wired here — the operator's instruction was
"nixos only needs jcode for now". `install.sh` skips those harnesses automatically when
their directories are absent.
