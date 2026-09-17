# PhenoTooling

**Consolidated Rust workspace and absorbed developer tooling for the Phenotype org — CI wrappers, quality gates, requirement traceability, release and supply-chain automation, agent-cost instrumentation, and platform primitives.**

[![CI](https://github.com/KooshaPari/PhenoTooling/actions/workflows/ci.yml/badge.svg)](https://github.com/KooshaPari/PhenoTooling/actions/workflows/ci.yml)
[![Rust CI](https://github.com/KooshaPari/PhenoTooling/actions/workflows/rust-ci.yml/badge.svg)](https://github.com/KooshaPari/PhenoTooling/actions/workflows/rust-ci.yml)
[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](#license)
[![Rust](https://img.shields.io/badge/rust-1.88%2B-orange.svg)](https://www.rust-lang.org)

Boundary class `tooling` · role `platform/tooling` · lifecycle `active`.
See [charter.md](charter.md) for the authoritative scope contract.

---

## Table of contents

- [What this repository is](#what-this-repository-is)
- [Scope and boundaries](#scope-and-boundaries)
- [Repository layout](#repository-layout)
- [Workspace crate inventory](#workspace-crate-inventory)
- [The `pt` CLI](#the-pt-cli)
- [Subprojects and absorbed trees](#subprojects-and-absorbed-trees)
- [Quickstart](#quickstart)
- [Common commands](#common-commands)
- [Architecture](#architecture)
- [Documentation map](#documentation-map)
- [Release and distribution](#release-and-distribution)
- [Status](#status)
- [Contributing](#contributing)
- [Governance](#governance)
- [License](#license)

---

## What this repository is

PhenoTooling is a single Cargo workspace that hosts the tools the rest of the
Phenotype ecosystem is built, reviewed, released, and audited with. It exists to
stop the same lint/audit/release logic from being reimplemented in every repo:

- **Quality gates** — recursive coverage and check orchestration (`qgate`),
  documentation health (`docs-health`, `doc-link-check`), scripting-policy
  enforcement (`legacy-scan`), commit-convention checks (`commit-msg-check`).
- **Requirement traceability** — Functional-Requirement to code/test scanning
  (`fr-trace`, `fr-coverage`) plus declarative acceptance contracts evaluated
  through a dependency-ordered DAG (`acceptance-contract`, `dag-scheduler`).
- **Release and supply chain** — release planning (`release-cut`), SBOM
  generation (`sbom-gen`), fuzz harness setup (`fuzz-setup`), and a
  governance-gate wrapper (`ptx`).
- **Agent operations and cost** — Anthropic usage polling (`anthropic-usage-poll`),
  per-category token forecasting (`agent-forecast`), budget/quota hook injection
  (`bin/hook-entry`), token pricing governance (`tokn-tokenledger`), and
  session temporal grounding (`temporal-grounding`).
- **Platform primitives** — configuration layering, resilience patterns, service
  registry, diffing, observability, worktree automation, and the absorbed
  `pheno-*` utility crates (shell, fs, crypto, net, testing, schema port, terminal).
- **A unified entrypoint** — the `phenotype-cli` (`pt`) facade that fronts the
  workspace and the absorbed compute/infra ecosystem behind one command surface.

A large share of the workspace is **absorbed** from retired or consolidated
repositories, so the repository also serves as the ecosystem's consolidation
ledger: every absorbed subtree carries provenance, and 109 `docs/absorbed-from-*`
directories preserve the original documentation.

## Scope and boundaries

In scope (per [charter.md](charter.md)):

- Rust workspace crates under `crates/` (`docs-health`, `qgate`, `fr-trace`,
  `release-cut`, `sbom-gen`, and the rest of the inventory below).
- Absorbed standalone tools under `crates/` (`heliosbench`, `nanovms`,
  `policystack`, `tokn`).
- Reusable GitHub workflow federation (cargo-deny, trufflehog, journey-gate).
- Templates under `just/`, `hooks/`, `templates/`.
- Genesis governance artifacts: intent, charter, review, SOTA, OKF.

Explicitly out of scope:

| Boundary | Owner repository |
|---|---|
| Go platform modules (devhex, devenv) | `phenotype-go-sdk` |
| Python domain kits | `phenotype-python-sdk` |
| Static analysis runtime (vibes engine) | `KodeVibe` |
| LLM validation | `kwality` |
| Genesis templates and bootstrap scaffolds | `HexaKit` |
| Application / product logic | product repos |
| nanovms VM runtime in production fleets | consumer repos (tooling ships the crate) |

## Repository layout

```
PhenoTooling/
├── crates/               # 39 workspace member crates + 4 absorbed source trees
├── bin/                  # hook-entry (workspace member) + pheno-tracing-stub + ops scripts
├── apps/                 # phinbox-app (macOS/Swift shell), tooling
├── packages/             # design (ARCHIVED → phenoDesign), profila
├── src/                  # cheap_llm.py
├── Benchora/             # published benchmark harness (crates.io: benchora)
├── Eventra/              # tombstoned — historical record only
├── absorption/           # absorption trackers (byteport, helios-bench, router-monitor)
├── cr_roster/            # code-review provider catalog (schema + loader + tests)
├── cr_router/            # code-review provider queue / routing / quota store
├── governance/  deploy/  hooks/  just/  npm/  observability/  okf/
├── templates/            # repo hygiene templates (cliff, CODEOWNERS, deny, dependabot)
├── scripts/              # 22 build/audit/ops scripts
├── tests/  benches/  fuzz/
├── worklogs/             # architecture + governance working notes
├── docs/                 # 4,061 markdown files (109 absorbed-from-* trees)
└── zz-*/ PhenoCompose/ Tools/ bluebubbles/   # absorbed / in-flight subtrees
```

## Workspace crate inventory

39 workspace member crates plus one binary crate, declared in the root
[`Cargo.toml`](Cargo.toml). Descriptions are taken verbatim from each crate's
`Cargo.toml`.

### Quality gates and documentation

| Crate | Description |
|---|---|
| [`qgate`](crates/qgate) | Granular-recursive quality gate CLI: 85%+ coverage per-module, all check types, JSON + tree reports |
| [`docs-health`](crates/docs-health) | Scans markdown files for vale/markdownlint compliance and broken links |
| [`doc-link-check`](crates/doc-link-check) | Doc link checker — validates Markdown links without a broad crawler |
| [`legacy-scan`](crates/legacy-scan) | Detects scripting-policy violations and deprecated library usage |
| [`commit-msg-check`](crates/commit-msg-check) | Commit-message checker |
| [`bench-guard`](crates/bench-guard) | Benchmark regression guard |
| [`audit-privacy`](crates/audit-privacy) | Privacy audit utility for diagnostic outputs |

### Traceability and acceptance

| Crate | Description |
|---|---|
| [`fr-trace`](crates/fr-trace) | FR → test traceability scanner (AgilePlus `FR-*` convention) |
| [`fr-coverage`](crates/fr-coverage) | FR coverage analysis |
| [`acceptance-contract`](crates/acceptance-contract) | Declarative acceptance-contract engine with hard and soft probes |
| [`dag-scheduler`](crates/dag-scheduler) | Runs acceptance-contracts through a dependency-ordered DAG |
| [`ptx`](crates/ptx) | Phenotype Tool eXtensions — Phase 3 governance gate wrapper |

### Release and supply chain

| Crate | Description |
|---|---|
| [`release-cut`](crates/release-cut) | Release-cut utility: bump version, generate changelog, tag, push |
| [`sbom-gen`](crates/sbom-gen) | SBOM (Software Bill of Materials) generator for the FocalPoint workspace |
| [`fuzz-setup`](crates/fuzz-setup) | Fuzz harness scaffolding |

### Agent operations and cost governance

| Crate | Description |
|---|---|
| [`agent-orchestrator`](crates/agent-orchestrator) | Coordinates multi-lane agent execution |
| [`agent-forecast`](crates/agent-forecast) | Per-category p50/p90 token budget forecasting from agent history |
| [`anthropic-usage-poll`](crates/anthropic-usage-poll) | Daemon polling the Anthropic Admin API for token usage data |
| [`temporal-grounding`](crates/temporal-grounding) | Temporal grounding utilities for Claude Code agent sessions |
| [`tokn-tokenledger`](crates/tokn-tokenledger) | Token management and pricing governance CLI for AI coding agents |
| [`tokn-pareto-rs`](crates/tokn-pareto-rs) | Pareto analysis helpers for tokenledger |
| [`hook-entry`](bin/hook-entry) | Shared `PreToolUse` hook — injects a budget + quota line into Claude Code agent context |

### Runtime and platform primitives

| Crate | Description |
|---|---|
| [`phenotype-config`](crates/phenotype-config) | Layered configuration (figment + serde + env) |
| [`phenotype-resilience`](crates/phenotype-resilience) | Shared resilience primitives (rate limiter, circuit breaker, bulkhead) |
| [`phenotype-service-registry`](crates/phenotype-service-registry) | Service registry and discovery with hexagonal port + in-memory adapter |
| [`phenotype-diff`](crates/phenotype-diff) | Line-level unified diff and patch-apply library (wraps `similar`) |
| [`phenotype-tooling-observability`](crates/phenotype-tooling-observability) | OTel/OTLP observability — Prometheus metrics, `/health` endpoint, SLOs |
| [`worktree-manager`](crates/worktree-manager) | Git worktree automation and management |

### Developer experience

| Crate | Description |
|---|---|
| [`phenotype-cli`](crates/phenotype-cli) | Tooling CLI facade — `pt <subcmd>` entrypoint into the absorbed compute/infra ecosystem |
| [`phinbox`](crates/phinbox) | Native OS popup elicitation tool — Rust library + CLI + MCP server |
| [`perfharness`](crates/perfharness) | Reusable 3-regime profiling harness for perf-critical projects |
| [`tasken`](crates/tasken) | Universal task execution framework with scheduling, workflow orchestration, and plugin support |
| [`pheno-forge-scaffold`](crates/pheno-forge-scaffold) | Documented scaffold-only task-runner shape (ported from phenoForge) |

### Absorbed `phenoUtils` utilities

Merged into this workspace by the `absorb(phenoUtils)` consolidation commit.

| Crate | Description |
|---|---|
| [`pheno-shell`](crates/pheno-shell) | CLI shell framework |
| [`pheno-fs`](crates/pheno-fs) | Filesystem utilities |
| [`pheno-crypto`](crates/pheno-crypto) | Cryptographic utilities |
| [`pheno-net`](crates/pheno-net) | Network utilities |
| [`pheno-testing`](crates/pheno-testing) | Testing utilities |
| [`pheno-schema-port`](crates/pheno-schema-port) | PhenoSchema hexagonal port definitions |
| [`pheno-terminal`](crates/pheno-terminal) | Terminal utilities: clipboard, interception, image processing, shell hooks |

> `bin/pheno-tracing-stub` is not a product crate. It is a build-unblocking patch
> target that re-exports the crates.io `tracing` crate to satisfy the private
> `pheno-tracing` git dependency in offline and CI environments (ADR-012).

## The `pt` CLI

[`phenotype-cli`](crates/phenotype-cli) installs as the `phenotype-cli` binary and
presents the workspace as a single `pt <subcmd>` surface. Five subcommands are
implemented **in-process**; the rest **delegate** by spawning the underlying
crate binary (or `cargo run -p <name>` when no compiled binary is present), which
keeps the facade independent of the absorbed crates at runtime.

```bash
cargo run -p phenotype-cli -- --help
cargo run -p phenotype-cli -- workspace      # print the resolved workspace topology
cargo run -p phenotype-cli -- qgate          # run the quality gate
```

| Subcommand | Backing crate | Mode |
|---|---|---|
| `docs-health` | `docs-health` | in-process |
| `qgate` | `qgate` | in-process |
| `fr-trace` | `fr-trace` | in-process |
| `release-cut` | `release-cut` | in-process |
| `sbom-gen` | `sbom-gen` | in-process |
| `workspace` | — | in-process (topology report) |
| `observability` | `phenotype-tooling-observability` | in-process (feature `observability`) |
| `acceptance-contract` | `acceptance-contract` | delegated |
| `agent-forecast` | `agent-forecast` | delegated |
| `agent-orchestrator` | `agent-orchestrator` | delegated |
| `anthropic-usage-poll` | `anthropic-usage-poll` | delegated |
| `audit-privacy` | `audit-privacy` | delegated |
| `bench-guard` | `bench-guard` | delegated |
| `commit-msg-check` | `commit-msg-check` | delegated |
| `dag-scheduler` | `dag-scheduler` | delegated |
| `doc-link-check` | `doc-link-check` | delegated |
| `fr-coverage` | `fr-coverage` | delegated |
| `legacy-scan` | `legacy-scan` | delegated |
| `worktree-manager` | `worktree-manager` | delegated |
| `upgrade` | — | self-update from a release channel (WP-28) |

Cargo features: `async` (Tokio runtime for I/O-bound subcommands), `telemetry`
(structured logging), `observability` (metrics/health/SLO server).

## Subprojects and absorbed trees

| Path | What it is |
|---|---|
| [`Benchora/`](Benchora) | Benchmark harness, published to crates.io as `benchora` 0.2.0. Actively maintained. |
| [`Eventra/`](Eventra) | **Tombstoned.** Absorbed into zz-HexaKit + phenotype-registry; historical record only. |
| [`absorption/`](absorption) | Absorption trackers for byteport, helios-bench, phenotype-router-monitor. |
| [`cr_roster/`](cr_roster) | Static catalog of code-review providers (`providers.yaml` + JSON Schema + Python loader + pytest suite). |
| [`cr_router/`](cr_router) | Code-review provider queue, routing, and quota store. |
| [`packages/design/`](packages/design) | **Archived.** Moved to the canonical [phenoDesign](https://github.com/KooshaPari/phenoDesign) repo. |
| [`packages/profila/`](packages/profila) | Profiling package (bin, config, docs). |
| `crates/heliosbench` | Absorbed source tree (TypeScript + Python). Not a workspace member. |
| `crates/nanovms` | Absorbed source tree (Go + TypeScript, with bindings). Not a workspace member. |
| `crates/policystack` | Absorbed source tree (TypeScript + Python). Not a workspace member. |
| `crates/tokn` | Absorbed upstream source tree for the `tokn-*` crates. Not a workspace member. |
| `PhenoCompose/`, `zz-*/`, `Tools/`, `bluebubbles/` | Absorbed or in-flight subtrees retained in-place. |

## Quickstart

### Prerequisites

- **Rust** — workspace minimum is 1.75 (`rust-version` in `[workspace.package]`);
  `phenotype-cli` itself requires **1.88**. Use 1.88 or newer.
- **Bun or npm** — only for the VitePress documentation site.
- Standard C toolchain for linking.

### Clone and build

```bash
git clone https://github.com/KooshaPari/PhenoTooling.git
cd PhenoTooling

cargo build --workspace
cargo test  --workspace
```

### Supply your own environment

Copy [`.env.example`](.env.example) and fill in only what the crates you run
require. Never commit secrets; see [`.gitleaks.toml`](.gitleaks.toml).

### Build the docs site (optional)

```bash
bun install          # or: npm install
bun run docs:dev     # VitePress dev server
bun run docs:build
```

## Common commands

```bash
# Format, lint, test — the local gate set from CONTRIBUTING.md
cargo fmt --all -- --check
cargo clippy --workspace -- -D warnings
cargo test --workspace

# Quality gate (recursive, per-module coverage floor)
cargo run -p qgate -- --help

# Benchmarks (criterion)
cargo bench -p temporal-grounding
cargo bench -p phenotype-diff

# CI-friendly benchmark run
cargo bench -p temporal-grounding -p phenotype-diff \
  -- --warm-up-time 1 --measurement-time 1 --sample-size 10

# Documentation health
cargo run -p docs-health
cargo run -p doc-link-check

# Requirement traceability
cargo run -p fr-trace
cargo run -p fr-coverage
```

Recorded Criterion baselines live in [`BENCHMARKS.md`](BENCHMARKS.md).

## Architecture

A thin, single-entry design: every capability is a crate with a narrow CLI
surface, and `phenotype-cli` composes them into one `pt` command tree. Delegated
subcommands are spawned as subprocesses so the facade has no compile-time
dependency on the crates it fronts.

```
        pt / phenotype-cli  (facade)
                │
   ┌────────────┼─────────────┬──────────────┬─────────────────┐
   ▼            ▼             ▼              ▼                 ▼
 quality     traceability  release &     agent ops &      platform
 gates       & acceptance  supply chain  cost control     primitives
 qgate       fr-trace      release-cut   agent-forecast   phenotype-config
 docs-health acceptance-*  sbom-gen      anthropic-*-poll phenotype-resilience
 doc-link-*  dag-scheduler fuzz-setup    tokn-tokenledger phenotype-*-registry
 legacy-scan ptx                         temporal-grounding phenotype-diff
 commit-msg-*                                          phenotype-observability
```

Cross-cutting facts:

- **Rust-first.** Per Phenotype governance, scripting is Rust-first; `legacy-scan`
  exists to enforce that policy mechanically.
- **`resolver = "2"`, edition 2021**, thin-LTO release profile with
  `codegen-units = 1`.
- **Observability is a first-class crate**, not an afterthought:
  `phenotype-tooling-observability` ships Prometheus metrics, a `/health`
  endpoint, and SLO definitions, with matching `observability/` Grafana +
  Prometheus compose stack.
- **Offline-safe builds.** The `[patch.crates-io]` block redirects the private
  `pheno-tracing` git dependency to a local stub so the workspace resolves
  without network access to private remotes.

Deeper design material: [`DESIGN.md`](DESIGN.md), [`SOTA.md`](SOTA.md),
[`docs/`](docs), [`worklogs/ARCHITECTURE.md`](worklogs/ARCHITECTURE.md).

## Documentation map

4,061 markdown files, in two tiers.

**Canonical, hand-maintained:**

| Path | Contents |
|---|---|
| [`docs/index.md`](docs/index.md) | Auto-generated documentation index |
| [`docs/GLOBAL_HANDBOOK.md`](docs/GLOBAL_HANDBOOK.md) | Phenotype Global Handbook (pinned rev 2026-09-16) — the governing policy corpus |
| [`docs/tools.md`](docs/tools.md) | Tool catalog organized by function |
| [`docs/app-inventory.md`](docs/app-inventory.md) | Org-wide app inventory snapshot |
| [`docs/observability.md`](docs/observability.md) | Observability posture |
| [`docs/slsa.md`](docs/slsa.md) | SLSA provenance level |
| [`docs/absorption/`](docs/absorption) | Absorption trackers |
| [`docs/acceptance-contracts/`](docs/acceptance-contracts) | Acceptance contract definitions |
| [`docs/intent/`](docs/intent) | Prompt provenance, synthesis, assumptions |
| [`docs/sota/`](docs/sota) | Dimensional research: technical, DX, UX, AX, cost, ops, security, alternatives, fork-rationale |
| [`docs/superpowers/`](docs/superpowers) | Specs for automated workflows |
| [`docs/journeys/`](docs/journeys) | Journey definitions for the journey gate |
| [`docs/operations/`](docs/operations) | Operational runbooks |
| [`docs/worklogs/`](docs/worklogs) | Working notes |
| [`docs/history/`](docs/history) | Historical records |
| [`docs/boundary/`](docs/boundary) | Boundary analysis |
| [`docs/WP-*.md`](docs) | Work-package records WP-06 through WP-30 |
| [`docs/sessions/`](docs/sessions) | Dated agent session records |

**Provenance tier:** `docs/absorbed-from-*` — 109 directories preserving the
documentation of every repository absorbed into this workspace.

The handbook at the repository root ([`AGENTS.md`](AGENTS.md),
[`CLAUDE.md`](CLAUDE.md), [`CONTRIBUTING.md`](CONTRIBUTING.md)) covers
agent and contributor operating rules.

## Release and distribution

- **Changelog** — [`CHANGELOG.md`](CHANGELOG.md), Keep a Changelog format,
  Semantic Versioning. Latest tagged entry: **0.9.0** (2026-09-13).
- **Binary distribution** — [`dist-workspace.toml`](dist-workspace.toml) configures
  cargo-dist 0.32.0 to ship the `phinbox` package across five targets
  (`aarch64`/`x86_64` Apple Darwin, `aarch64`/`x86_64` Linux GNU,
  `x86_64-pc-windows-msvc`) with shell, PowerShell, and npm installers.
- **CI surface** — 48 workflows under [`.github/workflows/`](.github/workflows),
  including `ci.yml`, `rust-ci.yml`, `coverage.yml`, `mutation.yml`,
  `cargo-deny.yml`, `trufflehog.yml`, `license-check.yml`, `sbom-diff.yml`,
  `signed-release.yml`, `release-please.yml`, `scorecard.yml`, and the
  `readme-workstate.yml` reusable header generator.
- **Repo hygiene** — [`.pre-commit-config.yaml`](.pre-commit-config.yaml),
  [`commitlint.config.cjs`](commitlint.config.cjs), [`cliff.toml`](cliff.toml),
  [`deny.toml`](deny.toml), [`.mergify.yml`](.mergify.yml).

## Status

Active. Current workspace version is `0.1.0` (unreleased); the most recent tagged
work is **0.9.0 (2026-09-13)**, covering the Phinbox macOS app bundle, the
file-size decomposition pass (all Rust sources under 350 lines), and release
pipeline fixes.

Known work in flight, per [`docs/`](docs) work-package records and
[`deprecation_notice.md`](deprecation_notice.md): WP-13 → WP-30.

## Contributing

Full guidance in [`CONTRIBUTING.md`](CONTRIBUTING.md) and
[`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). The short version:

1. Track non-trivial work in AgilePlus before implementation, and cite `FR-*` IDs.
2. Make `cargo fmt --all -- --check`, `cargo clippy --workspace -- -D warnings`,
   and `cargo test --workspace` pass locally before opening a PR.
3. Follow Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`,
   `test:`), enforced by `commit-msg-check` and
   [`commitlint.config.cjs`](commitlint.config.cjs).
4. Document user-facing changes under `[Unreleased]` in
   [`CHANGELOG.md`](CHANGELOG.md).

## Governance

| Concern | Authority |
|---|---|
| Scope and boundaries | [`charter.md`](charter.md) — supersedes informal README scope claims |
| Org handbook | [`docs/GLOBAL_HANDBOOK.md`](docs/GLOBAL_HANDBOOK.md) (pinned 2026-09-16) |
| Agent operating rules | [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) |
| Intent and provenance | [`intent.md`](intent.md), [`docs/intent/`](docs/intent) |
| Review standard | [`review.md`](review.md) — Kilo Code Stand `kilo-code-stand@1` |
| Machine-readable index | [`okf/manifest.okf.yaml`](okf/manifest.okf.yaml), [`okf/wiki/`](okf/wiki) |
| Code ownership | [`CODEOWNERS`](CODEOWNERS) |
| Security policy | [`SECURITY.md`](SECURITY.md) |

Merge to `main` requires the code owner plus one reviewer. Agent-authored PRs are
allowed under [`review.md`](review.md). New absorbed repo subtrees require
absorption proof plus a registry update. Charter amendments require an explicit
scope-expansion record.

## Repository naming

The git remote is `github.com/KooshaPari/PhenoTooling`, while `Cargo.toml`,
the changelog, and much of `docs/` refer to legacy `phenotype-tooling`. Both names
appear throughout the codebase; this README uses the remote name for repository
links.

## License

Licensed under either of

- MIT License — [LICENSE](LICENSE)
- Apache License, Version 2.0 — [LICENSE-APACHE](LICENSE-APACHE)

at your option. Crates inherit the workspace default (`license = "MIT"` in
`[workspace.package]`) unless they declare an override; for example
`phenotype-cli` is `MIT OR Apache-2.0`. Dependency license policy is enforced by
[`license-check.yml`](.github/workflows/license-check.yml) against
[`LICENSE_ALLOWLIST.toml`](LICENSE_ALLOWLIST.toml).

Unless you explicitly state otherwise, any contribution intentionally submitted
for inclusion in this workspace by you, as defined in the Apache-2.0 license,
shall be dual licensed as above, without any additional terms or conditions.
