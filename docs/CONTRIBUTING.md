# Contributing to substrate

Contributor guide for the substrate hexagonal Rust workspace (AI dispatch
gateway + TUI). Start with `docs/ARCHITECTURE.md` for the crate map and layer
rules, and with the repo-root `CONTRIBUTING.md` / `AGENTS.md` for program-governance
context.

## 1. Development Environment

| Tool | Version / Source | Notes |
|------|------------------|-------|
| Rust | `stable` (rust-toolchain.toml: rustfmt, clippy) | MSRV 1.80 enforced via workspace `rust-version` |
| Cargo | workspace + Cargo.lock committed | `cargo build --workspace` |
| Python | >= 3.11 | only for the `driver-mcp/` FastMCP servers (`fastmcp`, `httpx`, `pytest`) |
| Zig | local | only for `forge-daemon/` (excluded from the workspace) |
| Docker / podman | optional | container build for the gateway |

Bootstrap:

```bash
rustup toolchain install stable --component rustfmt,clippy
cargo build --workspace        # warm the workspace
cd driver-mcp && pip install -e ".[dev]"   # only if touching Python servers
```

## 2. Build

```bash
just build        # cargo build --workspace
make build        # cargo build --release
cargo build --workspace
cargo build --release                      # release profile: opt-level z, lto, strip
cargo run -p gateway                       # run the HTTP gateway
cargo run -p substrate-tui                 # run the terminal UI
process-compose up                         # gateway :3000 + TUI together
```

## 3. Test

```bash
just test                  # cargo test --workspace
cargo test --workspace
cargo test -p <crate>      # a single crate
cargo test --workspace --test integration --test e2e   # integration + e2e suites
```

The workspace relies on several conformance/test crates:
- `arch-test` — hexagonal dependency-direction conformance (run in normal `cargo test --workspace`).
- `engine-conformance` — harness-agnostic `EnginePort` conformance suite.
- `wave-3lane-tests` — sync/fanout/tree execution-lane integration tests.
- `cloud-dispatch-conformance` — contract tests for the cloud-dispatch adapters.
- `fuzz/` and `benches/criterion_bench.rs` — fuzzing and criterion benchmarks.

Test helpers live in `tests/` (`integration/`, `e2e/`, `quarantined/`); see
`TEST_QUARANTINE.md` if a test lands in the quarantine set.

## 4. Lint & Format

```bash
just lint            # cargo clippy --workspace --all-targets -- -D warnings
just check           # cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo fmt --all       # apply rustfmt (config: rustfmt.toml, max_width 100)
```

Enforcement:
- `clippy.toml` implements **CQ-10**: `.unwrap()` / `.expect()` are disallowed
  in non-test code (propagate with `?` or handle the `None`/`Err` case).
- `rustfmt.toml` pins group_imports=StdExternalCrate, imports_granularity=Crate,
  normalize_comments, wrap_comments, force_explicit_abi, etc.
- Trunk Check (`trunk.yaml`) and `pr-lint.yml` gate PRs; conventional commits
  are enforced by `.commitlintrc.json` (`.github/` and lefthook).

## 5. Code Style

- **Rust**: hexagonal layering — `substrate-core` holds ports/domain with no
  concrete deps; `substrate-app` holds use-cases; adapters implement port
  traits; inbound drivers are thin. `arch-test` enforces the direction.
- Follow the existing error style: typed `Error` enums with `thiserror`, or
  `anyhow::Result` in CLI/driver code — match the file you are editing.
- No `unwrap`/`expect` outside `#[cfg(test)]` and `tests/`.
- Keep crates cohesive; split over `<~350` lines rather than growing files.
- Python (`driver-mcp/`): matches PhenoMCPServers canonical servers (ADR-019);
  don't fork tool definitions locally.

## 6. Commit / PR Conventions

**Conventional Commits** are enforced (`.commitlintrc.json`): `feat`, `fix`,
`docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`;
subject lowercase, no trailing period, header <= 100 chars.

Every commit carries immutable-ledger trailers (repo norm):

```text
subject: type(scope): description

tx-agent:     jcode|codex|forge|human
tx-task:      <task/issue reference>
tx-validated: lint|test|build|manual|none
tx-scope:     <affected components>
tx-intent:    <one-line purpose>
```

PR flow:

1. Branch from `main`; keep changes scoped to one layer/crate family.
2. Run `just test && just lint && just check` locally before pushing.
3. Open a PR; CI (`.github/workflows/`) runs build, test, clippy, fmt, bench,
   mutation, flaky, security, trunk-check, pr-lint, and release gates.
4. Address review; land via squash merge. No force-pushes to shared branches.

## 7. Documentation

- Session-scoped work documents live under `docs/sessions/<YYYYMMDD>-<slug>/`
  (see `docs/sessions/20260717-rfc-process`).
- Architectural decisions are recorded in `docs/adr/`; reference the ADR number
  in the commit body for behavior-changing work.
- Keep `docs/ARCHITECTURE.md` and repo-root `ARCHITECTURE.md` in sync when
  crate boundaries change; the label/`[L0..L4]` mapping is the navigation key.

## 8. Security

- No secrets in code or docs; `.env.example` documents required vars.
- `gitleaks` / secret scans run in CI (`security.yml`).
- Report vulnerabilities per `SECURITY.md`.