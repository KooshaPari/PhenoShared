# Provenance: herdr-revive-hc

Patched fork of [`cantona/herdr-revive`](https://github.com/cantona/herdr-revive),
vendored into PhenoShared so Heardr-core (HC) layouts can restore exact
`jcode`/`kcode` conversations and so the crate builds on native Windows.

| Field | Value |
|---|---|
| Upstream | `https://github.com/cantona/herdr-revive` |
| Upstream tag | `v0.3.1` |
| Upstream commit | `9854631bb6bbea1b64b951a0b6396b50ad42c5a5` |
| Upstream author | Su Kang Yin <paradyse@gmail.com> |
| Upstream license | Apache-2.0 (see `LICENSE`, `THIRD_PARTY_NOTICES.md`) |
| Fork version | `0.3.1-hc.1` |
| Package name | `herdr-revive-hc` |
| Binary name | `herdr-revive` (unchanged: upstream's shell hook and docs resolve it by this name) |

The vendored files are the upstream tag verbatim except for the changes below.
Every upstream `SPDX-FileCopyrightText` / `SPDX-License-Identifier` header is
kept. Apache-2.0 permits redistribution and modification provided the license,
notices and any modified-file statements are preserved; `LICENSE`,
`THIRD_PARTY_NOTICES.md` and the repository `NOTICE` cover that obligation.

## Changes against upstream v0.3.1

1. **Package identity** (`Cargo.toml`): package renamed to `herdr-revive-hc`,
   version `0.3.1-hc.1`, explicit `[[bin]] name = "herdr-revive"` and
   `[lib] name = "herdr_revive"`, plus a `[package.metadata.fork]` block naming
   the upstream repository, tag and commit. The upstream `repository` field and
   `authors` are untouched.

2. **jcode / kcode agent kinds** (`src/model.rs`): `AgentKind::{Jcode, Kcode}`
   added to the enum, `ALL`, `name()`, `executable()`, `agent_launcher()` and the
   `agent_extra_args` key allowlist. Resume argv falls through to the existing
   `--resume <id>` arm, which is the real syntax on both harnesses:

   ```
   jcode v1.0.3   --resume [<RESUME>] Resume a session by ID, or list sessions if no ID provided
   kcode v0.93.458-k0.1.0-dev  --resume [<RESUME>]  (no `resume` subcommand exists)
   ```

3. **Native Windows port** (`src/capture_windows.rs`, `src/winapp.rs`, the
   `#[cfg(windows)]` `Host` implementation in `src/transport.rs`, and the
   `#[cfg(windows)]` re-exports in `src/lib.rs`). Upstream re-exported only
   `linux` and `macos`, so the crate did not compile for Windows at all. Herdr
   Core on Windows reports a pane's foreground job as concrete process records
   (`panes.process_info`) over a named pipe instead of a readable process table,
   so capture derives every command from those records and refuses to guess where
   they are silent. Save, list, preview, restore, config and status work; layout
   capture, stdio-redirection detection and the typed-command fallback have no
   Windows equivalent and are not claimed.

4. **jcode / kcode session-ID grammar** (`src/model.rs`, `src/command.rs`):
   upstream validated every session reference as a 36-character UUID, which no
   `jcode` or `kcode` session ever is (`session_<label>_<epoch_ms>_<hex>`).
   `validate_agent_session_id` dispatches per agent: `jcode`/`kcode` accept the
   `session_` grammar, everything else keeps the UUID rule, in both the argv
   parser and the launch builder.

5. **Reported-session capture** (`src/command.rs`, both backends): a pane
   outlives the agent that ran in it, and a pane with no foreground job keeps no
   argv at all (always on native Windows; once the agent exits, on Unix), so
   such a pane used to be saved with no identity. `reported_session_command`
   derives the resume from the session Herdr reports for the pane, accepting it
   only when it is an `herdr:<agent>` source, an `id` reference, a resumable
   agent, no different agent running in the pane, and an ID that agent's own
   resume flag accepts. Both capture backends call it.

No upstream behaviour for `claude`, `codex`, `gemini`, `copilot` or `cursor` is
changed.

## Re-syncing from upstream

Re-fetch the tag, re-apply the five changes above, refresh
`upstream_rev`/`upstream_tag` in `Cargo.toml`, and re-run
`cargo test -p herdr-revive-hc`.

## Verification

Measured, per host, with the toolchain each host actually resolves. A build
that only compiles one platform proves nothing about the other.

| Host | Command | Result |
|---|---|---|
| `nixos` | `nix shell nixpkgs#cargo nixpkgs#rustc nixpkgs#gcc` → `cargo test --lib` | 275 passed, 12 failed; the same 12 names and count as the unpatched baseline in the same harness (login-shell, migrate-remote and migrate-tree tests, which need a host fixture the build node does not provide) |
| `nixos` | same → `cargo check --workspace` | exit 0 |
| desk (native Windows) | `cargo +1.99.1 test --lib` | 28 passed, 0 failed |
| desk (native Windows) | `cargo +1.99.1 test --test windows_identity` | 2 passed, 0 failed |
| desk (native Windows) | `cargo +1.99.1 build --bin herdr-revive` | exit 0 |

Native Windows needs the explicit toolchain: the package declares
`rust-version = "1.97.1"`, and a bare `cargo` on the desk resolves 1.96.1 and
refuses the build before compiling anything.
