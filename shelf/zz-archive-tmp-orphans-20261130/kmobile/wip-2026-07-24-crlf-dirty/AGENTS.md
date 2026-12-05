# AGENTS.md — `kmobile`

## Project Overview

KMobile — comprehensive mobile development and testing automation tool. A
Cargo workspace with a thin CLI binary (`kmobile`) + MCP server binary
(`kmobile-mcp`) + optional desktop GUI (`kmobile-desktop`, feature-gated).
Core logic lives in the `kmobile-core` crate; higher-level surfaces
(CLI, MCP, GUI) consume it through the `DeviceManager` port.

## Stack

- Language: Rust (edition 2021)
- Build: Cargo (workspace: `.` + `crates/*`)
- CI: GitHub Actions (`.github/workflows/ci.yml`)

## Key Commands

```bash
# Build & test
cargo check --all-features
cargo test --workspace --all-features
cargo build --release --workspace

# Lint
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings

# Security
cargo deny check licenses
cargo audit
```

## Quality Gate (run before PR)

```bash
task quality
```

## Architecture (Hexagonal)

- **Domain:** `kmobile-core` — pure logic (device discovery, simulator
  control, MCP protocol core, plugin registry).
- **Port:** `DeviceManager` trait (`crates/kmobile-core/src/ports.rs`) —
  the only surface higher-level crates depend on.
- **Adapters:**
  - `kmobile` CLI binary (clap-based; consumes `DeviceManager`)
  - `kmobile-mcp` binary (JSON-RPC; consumes `DeviceManager`)
  - `kmobile-desktop` binary (eframe/egui; feature-gated, consumes
    `DeviceManager`)
- **Resources:** `~/.config/kmobile/`, `KMOB_LOG`, `RUST_LOG`.

## Governance

- **DAG Stage 0 — State Unification:** synced with `main`, all branches
  cleaned.
- **DAG Stage 1 — Tooling Standardization:** Taskfile.yml + deny.toml
  enforce SSOT recipes.
- **DAG Stage 2 — Hexagonal / Layer Refactor:** `DeviceManager` port
  in place; CLI/MCP/Desktop are thin adapters.
- **DAG Stage 3 — QA Hardening:** CI cargo test, clippy, fmt, deny,
  security-audit, coverage gate (80%).

## License

MIT OR Apache-2.0
