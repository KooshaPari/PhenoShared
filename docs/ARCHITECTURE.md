# Substrate Architecture

> Canonical architecture for the rugged, best-tested repo in the Phenotype
> portfolio: a hexagonal Rust workspace implementing an AI **dispatch gateway
> and TUI**. Companion: `docs/CONTRIBUTING.md`. The repo-root
> `ARCHITECTURE.md` is a scaffolding-era view (pre-rename crate names); this
> document is aligned to the **current** `Cargo.toml` crate inventory and
> should be treated as the up-to-date reference.

## 1. Mission & Shape

`substrate` exposes an **OpenAI-compatible HTTP surface** (chat completions,
models listing), an **A2A mailbox**, and a **TUI**, all backed by a pluggable
adapter hierarchy. The same dispatch logic can reach CLI agents, HTTP APIs,
MCP servers, or cloud-hosted agents.

The core design rule: **separation of dispatch plumbing** (where a request
goes, in what order, on what account) from the **adapter surface** (how a
request reaches a given engine). Adapters can be swapped without touching the
routing engine, and the routing engine can evolve without breaking a single
adapter.

The workspace is layered low-level code in, adapters mid, inbound drivers out:

| Layer | Meaning | Example crates |
|-------|---------|----------------|
| **[L0]** | Hexagonal core contracts (domain + ports) | `substrate-core` |
| **[L1]** | Use-cases / orchestration | `substrate-app`, `substrate-dag`, `substrate-schedule`, `substrate-skills`, `substrate-memory`, `context-budget`, `runtime-process` |
| **[L2]** | Ports/drivers, policy/router, adapters | `engine-*`, `store-*`, `transport-file`, `dispatch-bridge`, `omniroute-adapter`, `routing-phenotype-router`, `cloud-*` |
| **[L3]** | Inbound adapters + CLI / TUI / HTTP | `gateway`, `driver-http`, `driver-cli`, `driver-argv`, `driver-mcp`, `substrate-tui` |
| **[L4]** | Meta / facade crate | `substrate` (SDK facade) |
| **[T]** | Test-only | `arch-test`, `engine-conformance`, `wave-3lane-tests` |

## 2. Workspace Inventory (`Cargo.toml`)

`resolver = "2"`, edition 2021, `version = 0.3.10`, `rust-version = 1.80`
(enforced separately from the `stable` toolchain pinned in
`rust-toolchain.toml`). Release profile: `opt-level = "z"`, `lto = true`,
`codegen-units = 1`, `strip = true`.

| Crate | Responsibility |
|-------|----------------|
| `substrate-core` | Hexagonal core contracts: domain types, port traits, canonical errors. Depends only on serde/thiserror/uuid/async-trait. |
| `substrate-app` | Application layer: `DispatchService` use-case + `DispatchPlanner`, generic over the core ports. |
| `substrate` | SDK facade crate: ports, domain types, dispatch planner, optional adapters. |
| `engine-spec` | Provider-agnostic `TaskSpec -> argv` contract. |
| `engine-forge` | `EnginePort` adapter driving the **forge** CLI. |
| `engine-claude` | `EnginePort` adapter for the **claude** CLI (Claude Code). |
| `engine-codex` | `EnginePort` adapter for the **codex** CLI (gpt-codex-spark). |
| `engine-a2a` | `EnginePort` adapter for the A2A Agent-to-Agent REST protocol. |
| `engine-agentapi` | `EnginePort` HTTP client + child-process manager for agentapi-plusplus. |
| `engine-conformance` | Conformance suite proving `EnginePort` is harness-agnostic. |
| `cliproxy-adapter` | `EnginePort` adapter for the CLIProxy API Plus fork (50+ agent CLIs over OpenAI-compat). |
| `context-budget` | `EnginePort` middleware enforcing per-conversation token budgets. |
| `store-file` | File-backed `StorePort`: one JSON file per task/result, lockfile-lease atomic claim. |
| `store-sqlite` | SQLite-backed MailboxStore, ClaimPort, MemoryPort, EventStorePort (bundled SQLite). |
| `transport-file` | File-backed `TransportPort`: append-only JSONL mailboxes with lockfile-lease atomic claim. |
| `dispatch-bridge` | A2A/Wave envelope over HTTP+SSE+Unix-socket wire substrate::{a2a, wave, substrate-core} across processes. |
| `gateway` (`substrate-gateway`) | OpenAI-compatible HTTP gateway: routing, A2A mailbox, management config (axum 0.8). |
| `gateway-tools` | CLI surface exposing gateway utilities as observable MVP toolbelt. |
| `driver-http` | HTTP/REST inbound driver for dispatch, planning, routing, A2A mailbox. |
| `driver-cli` | The `substrate` CLI: composition root wiring app + adapters. |
| `driver-argv` | Multi-provider argv builders (ported from thegent-dispatch). |
| `driver-mcp` | MCP inbound driver: bridges ports to PhenoFastMCP-rust via stdio JSON-RPC + RouterDispatch envelope. |
| `routing-phenotype-router` | `RoutingPort` adapter delegating to phenotype-router's decision layer. |
| `omniroute-adapter` | `RoutingPort` adapter pointing forge's openai_compatible provider at OmniRoute + model pick. |
| `phenotype-mcp` | Phenotype MCP integration adapter for routing and dispatch. |
| `a2a` (`substrate-a2a`) | A2A-shaped wire schema (Task, Message, Artifact, Part); transport-agnostic. |
| `supervisor` | Supervisor orchestration runtime for substrate workers. |
| `wave` | Parallel wave runner: N concurrent teammate lanes with fan-out and harvested results. |
| `wave-3lane-tests` | Integration tests exercising sync/fanout/tree lanes against EnginePort + RoutingPort. |
| `substrate-trace` | TracePort adapters: Noop, Recording, MultiTrace, AgilePlus, Tracera. |
| `substrate-schedule` | SchedulePort: cron/interval/daily/weekly via croner. |
| `substrate-dag` | WorkflowPort DAG orchestration via petgraph. |
| `substrate-skills` | SkillPort/ToolRegistry: in-memory named skills with JSON-schema validation. |
| `substrate-memory` | MemoryPort: bounded ring buffer + two-tier compose with store-sqlite. |
| `substrate-serve-lock` | Lock-based single-instance guard for `serve`. |
| `substrate-tui` | Terminal UI dashboard (ratatui). |
| `orchestrator` | L120 orchestration MVP: TOML wave.toml loader, dispatch trait, claude `-p` stream-json parser, JSONL WatcherPort adapter. |
| `file-watcher` | WatcherPort: debounced filesystem events via notify. |
| `cloud-codex` / `cloud-cursor` / `cloud-kilo` | CloudDispatchPort adapters (OpenAI Codex Cloud, Cursor Cloud Agents, Kilo). |
| `cloud-dispatch-conformance` | Contract-test suite + fake CloudDispatchPort for cloud adapters. |
| `runtime-process` | ProcessPort: cross-platform managed subprocess via command-group. |
| `arch-test` | Workspace-wide conformance tests enforcing hexagonal dependency direction. |

Adjacent trees:
- `crates/nexus` — service registry/discovery (**NOT** a workspace member yet).
- `crates/forge_daemon` + `forge-daemon/` — Zig forge-daemon (kqueue+posix_spawn); explicitly **excluded** from the workspace (`exclude`).
- `tools/fake-forge`, `tools/fake-codex-cloud` — test fixtures (workspace members).
- `driver-mcp/` — Python FastMCP servers (lead, team mailbox, dispatch) importing from `PhenoMCPServers` per ADR-019.
- `vendor/`, `fuzz/`, `benches/criterion_bench.rs`, `tests/{integration,e2e,quarantined}`.

## 3. Core Ports (`substrate-core/src`)

`substrate-core/src` defines the port traits the rest of the workspace imports:

| Port trait | File | Notable impls |
|-----------|------|---------------|
| `DispatchApi` | `ports.rs` | `DispatchService` (`substrate-app`) |
| `RoutingPort` | `ports.rs` | `PhenotypeRouterAdapter`, `OmniRouteAdapter` |
| `MailboxStore` | `mailbox_port.rs` | `SqliteMailboxStore` |
| `TracePort` | `trace.rs` | Noop, Recording, MultiTrace, AgilePlus, Tracera |
| Claim / CloudDispatch / EventStore / Memory / Process / Schedule / Skill / Watcher / Workflow | `*_port.rs` | File + SQLite + process + croner + notify + petgraph impls |

## 4. Data / Control Flow

```text
  inbound (ui/agents)
     |  driver-cli  |  driver-http  |  driver-mcp  |  gateway (OpenAI-compat HTTP)
     +--------------+---------------+--------------+----------------------+
        DispatchPlanner (substrate-app) -> RoutingPort (phenotype-router | omniroute)
              +-- EnginePort adapters: forge | claude | codex | a2a | agentapi | cliproxy
              +-- cloud dispatch: codex-cloud | cursor | kilo
              +-- stores: store-file | store-sqlite (mailbox, claims, memory, events)
              +-- transport: transport-file | dispatch-bridge (HTTP/SSE/unix-socket)
              +-- waves/DAG: wave | substrate-dag | supervisor | orchestrator
              +-- telemetry: substrate-trace + pheno-otel (PhenoObservability, OTLP)
```

Conventions:
- Domain + ports live in `substrate-core` with no concrete deps (hexagonal).
- Use-cases in `substrate-app`; adapters implement ports; inbound drivers are thin.
- `arch-test` enforces the dependency direction in CI so layers don't leak.

## 5. Key Dependencies

- **PhenoInfra** shared infrakit crates (git `rev dd040ed1`): `phenotype-crypto`, `phenotype-health`, `phenotype-observability`, `phenotype-policy-engine`, `phenotype-mcp`.
- **PhenoObservability** `pheno-otel` v0.1.0 (git+tag+subdirectory pin) for a consistent OTLP export surface (ADR-037).
- axum 0.8 / tower / tower-http (gateway), tokio 1.42, clap 4, serde/serde_json, thiserror, anyhow, uuid, chrono.
- rusqlite (bundled) for SQLite store; petgraph for DAG; croner for scheduling; notify-debouncer-mini for file watching; command-group for process management.
- Drive CLI adapters run external binaries: forge, claude, codex, agentapi-plusplus.

## 6. Build / Run Topology

```bash
just build        # cargo build --workspace
just test         # cargo test --workspace
just lint         # cargo clippy --workspace --all-targets -- -D warnings
just check        # cargo fmt --all -- --check
make build        # equivalent: cargo build --release
```

Run (see `process-compose.yaml`):

```bash
process-compose up            # gateway on :3000 + terminal UI
cargo run -p gateway          # OpenAI-compatible HTTP gateway (SUBSTRATE_PORT, SUBSTRATE_LOG)
cargo run -p substrate-tui    # ratatui dashboard
cargo run -p driver-cli       # substrate CLI composition root
podman build -t substrate-gateway . && podman run -p 3000:3000 substrate-gateway
```

Gateway endpoints: `GET /health`, `GET /health/providers`, `GET
/metrics/prometheus`, `POST /admin/providers/:id/toggle`, `GET /budget/:session_id`.

## 7. Quality

- Best-tested repo in the portfolio: workspace-wide conformance (`arch-test`),
    engine conformance suite, 3-lane integration tests, mutation testing
    (`mutants.toml`), criterion benchmarks, fuzzing.
- `clippy.toml` enforces **CQ-10**: no `.unwrap()`/`.expect()` outside test code.
- CI (`.github/workflows/`, 13 workflows): build, test, clippy, fmt, bench, mutation,
    flaky-tests, pr-lint, security, trunk-check, release-binary/release-crates,
    post-deploy-smoke, scorecard.
- Decisions are recorded as ADRs (see `docs/adr/`); the canonical spec lives in
    `SPEC.md`.