# kmobile coverage SUMMARY

- Generated: 2026-06-13 03:33:25 UTC
- Source: `coverage/lcov.info` (cargo-llvm-cov 0.6.18, lcov format)
- Toolchain: stable-aarch64-apple-darwin (rustup) with `llvm-tools-preview`
- Command: `cargo llvm-cov --workspace --no-default-features --lcov --output-path coverage/lcov.info`
- Files in lcov: 28 (project: 27, excluded: 1)

> **Coverage mode:** `--no-default-features` is used because all unit /
> integration tests live behind no feature gate (they exercise the
> `kmobile-core` trait contracts and the `kmobile-cli-stub` adapter
> shim).  The optional `desktop` / `audio` features pull in heavy GUI
> / audio deps that do not affect test coverage and are out of scope.

## Headline numbers

| Metric | Hit | Found | % |
|---|---:|---:|---:|
| Lines   | 700 | 5691 | [##..................]  12.3% |
| Functions | 139 | 867 | [###.................]  16.0% |
| Branches | 0 | 0 |   0.0% |

> **Note.** Most kmobile-cli adapter shims (and the `kmobile-api` /
> `kmobile-mcp` binary entry points) currently sit at 0% because the
> hexagonal refactor is mid-flight: tests target the `kmobile-core`
> port traits + in-memory adapters, not the concrete CLI / API / MCP
> shims.  See `AGENTS.md` and the `[lib]/[[bin]]` split in the root
> `Cargo.toml` for context.

## Per-crate rollup

| Crate | Files | Lines hit / found | Functions hit / found | Branches hit / found | Line % |
|---|---:|---|---|---|---:|
| `kmobile (root)` | 12 | 81/3366 | 12/469 | 0/0 | 2.4% |
| `kmobile-api` | 1 | 0/6 | 0/2 | 0/0 | 0.0% |
| `kmobile-cli` | 7 | 0/1339 | 0/187 | 0/0 | 0.0% |
| `kmobile-core` | 6 | 619/871 | 127/188 | 0/0 | 71.1% |
| `kmobile-mcp` | 1 | 0/109 | 0/21 | 0/0 | 0.0% |

## Per-file coverage

| File | Lines hit / found | Functions hit / found | Line % |
|---|---|---|---:|
| `crates/kmobile-api/src/main.rs` | 0/6 | 0/2 | 0.0% |
| `crates/kmobile-cli/src/adapters/device.rs` | 0/234 | 0/35 | 0.0% |
| `crates/kmobile-cli/src/adapters/material.rs` | 0/81 | 0/28 | 0.0% |
| `crates/kmobile-cli/src/adapters/project.rs` | 0/227 | 0/35 | 0.0% |
| `crates/kmobile-cli/src/adapters/serialization.rs` | 0/65 | 0/16 | 0.0% |
| `crates/kmobile-cli/src/adapters/simulator.rs` | 0/271 | 0/45 | 0.0% |
| `crates/kmobile-cli/src/adapters/testing.rs` | 0/211 | 0/24 | 0.0% |
| `crates/kmobile-cli/src/main.rs` | 0/250 | 0/4 | 0.0% |
| `crates/kmobile-core/src/config.rs` | 0/94 | 0/9 | 0.0% |
| `crates/kmobile-core/src/error.rs` | 0/76 | 0/8 | 0.0% |
| `crates/kmobile-core/src/ports/material.rs` | 133/154 | 27/39 | 86.4% |
| `crates/kmobile-core/src/ports/mcp.rs` | 174/194 | 37/46 | 89.7% |
| `crates/kmobile-core/src/ports/plugin.rs` | 223/246 | 43/56 | 90.7% |
| `crates/kmobile-core/src/ports/serialization.rs` | 89/107 | 20/30 | 83.2% |
| `crates/kmobile-mcp/src/main.rs` | 0/109 | 0/21 | 0.0% |
| `src/cli.rs` | 0/118 | 0/18 | 0.0% |
| `src/config.rs` | 0/94 | 0/9 | 0.0% |
| `src/device_basic.rs` | 0/280 | 0/41 | 0.0% |
| `src/device_bridge.rs` | 0/498 | 0/88 | 0.0% |
| `src/error.rs` | 0/79 | 0/9 | 0.0% |
| `src/hardware_emulator.rs` | 0/397 | 0/72 | 0.0% |
| `src/main.rs` | 16/70 | 3/6 | 22.9% |
| `src/mcp.rs` | 0/576 | 0/75 | 0.0% |
| `src/project.rs` | 0/265 | 0/31 | 0.0% |
| `src/simulator_basic.rs` | 0/333 | 0/53 | 0.0% |
| `src/testing.rs` | 0/404 | 0/38 | 0.0% |
| `src/utils.rs` | 65/252 | 9/29 | 25.8% |

## Excluded from totals

These entries are emitted by the toolchain and are excluded from
the project rollup:

- `/opt/homebrew/Cellar/rust/1.95.0/lib/rustlib/src/rust/library/std/src/sys/thread_local/native/mod.rs` (11/14 lines)

## How to reproduce

```bash
# 1. Ensure llvm-tools-preview is installed (rustup component add llvm-tools-preview)
# 2. From the repo root:
export LLVM_COV="$(rustup which --toolchain stable llvm-cov 2>/dev/null \
  || echo /Users/kooshapari/.rustup/toolchains/stable-aarch64-apple-darwin/lib/rustlib/aarch64-apple-darwin/bin/llvm-cov)"
export LLVM_PROFDATA="$(rustup which --toolchain stable llvm-profdata 2>/dev/null \
  || echo /Users/kooshapari/.rustup/toolchains/stable-aarch64-apple-darwin/lib/rustlib/aarch64-apple-darwin/bin/llvm-profdata)"

cargo llvm-cov --workspace --no-default-features --lcov \
  --output-path coverage/lcov.info
python3 scripts/coverage_summary.py coverage/lcov.info coverage/SUMMARY.md
```

## Artifacts

- `coverage/lcov.info` — LCOV tracefile (machine-readable, used by IDEs / Codecov)
- `coverage/SUMMARY.md` — this file (human-readable rollup)
