# NixOS portability sweep: the pre-existing failures found after the Unix gate

The Unix exact-resume gate (`407065b`) shipped and pushed. Running the full suite on
`nixos` then surfaced failures the macOS-only runs never showed. Each class below was
reproduced on the untouched base tree before it was fixed, so none of it is caused by
the gate.

## Classes, in the order they appeared

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | `contracts::null_output_wrapper…` — no such file `/usr/bin/printf` | a fixture named `/usr/bin` | resolve `printf` with `platform::find_program` |
| 2 | `migrate::remote` child harness — no `sh`/`cat` | fixture searched `/usr/bin`, `/bin` | resolve both through PATH |
| 3 | `examples/benchmark_idle` — missing field `shell_name` | example not updated with the fixture | state `None` |
| 4 | interactive-bash tests — stray title text in piped output | NixOS `/etc/bashrc` puts an OSC title in `PS1` | test-only `platform::without_title_sequences` |
| 5 | `core_host::kept_shell_relaunches_its_program_after_loss` — 20 s timeout | NixOS bashrc rewrites `PATH` for an interactive shell, so `RC_LINE` found neither PATH nor `~/.local/bin` | fixture links the binary into both places |
| 6 | `core_rpc::records_become_tui_shaped_panes` — `cwd` fell back to `/work` | `hc.rs` used a bare `is_dir`, so Linux's `" (deleted)"` mark was rejected even where the folder exists again | delegate to the shared `platform::existing_folder` (`7c6eb0b`) |
| 7 | `migrate_cli` — 6 tests, "hc machine printed no JSON" | the stand-in scripts run under `PATH=bin:/usr/bin:/bin`, so `cat`/`printf`/`grep` were nowhere | fake bin first, ambient PATH after |

Class 6 is the only production change; it restores the documented behaviour of
`platform::existing_folder`, which `hc.rs` had re-implemented incorrectly. Every other
fix is in a fixture, an example, or a test-only helper.

## Verification (all on `nixos`, via `~/bin/nbuild`)

```
~/bin/nbuild . test                      # exit 0
  325 passed; 0 failed; 9 ignored        # lib
   43 passed; 0 failed                   # contracts
   36 passed; 0 failed                   # core_cli
    1 passed; 0 failed                   # core_host
   23 passed; 0 failed                   # core_rpc
   11 passed; 0 failed                   # migrate_cli

NBUILD_NIX_ATTRS="nixpkgs#cargo nixpkgs#rustc nixpkgs#gcc \
  nixpkgs#pkg-config nixpkgs#openssl nixpkgs#clippy" \
  ~/bin/nbuild . clippy --all-targets -- -D warnings   # exit 0
```

Baselines proving the defects pre-date this work:

* `core_host` on `~/CodeProjects/temp/herdr-revive-hc-base` — same timeout.
* `migrate_cli` on the same base — the same 6 failures, 5 passed.

## Useful facts about this host

* `nixos` has `/bin/sh` only (`environment.binsh`), no `/usr/bin`, no `/bin/bash`.
  Stock tools live in `/run/current-system/sw/bin`.
* `~/bin/nbuild` builds with `NIX_ATTRS` defaulting to cargo/rustc/gcc/pkg-config/openssl;
  clippy needs `NBUILD_NIX_ATTRS` to add `nixpkgs#clippy`.
* An interactive bash on `nixos` emits `ESC ] … BEL` from `/etc/bashrc`, so any test
  that pipes an interactive shell's output must strip OSC sequences.
