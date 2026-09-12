# Traceability Index — FR → test → impl

> Phase 3 traceability layer for the `agentkit` crate. Each functional
> requirement in `docs/specs/FR.md` is mapped to candidate test and
> implementation evidence; a mapping is not proof of full acceptance.
> Tests live in `tests/` and are named `test_<topic>.rs`; each test
> carries a leading comment that repeats the FR id it verifies.
> Impl files live under `src/`. The crate name is `agentkit`; the
> repository slug is `Agentora`.

## Matrix

| FR       | Acceptance test(s)                                | Implementation file(s)                                                                              |
|----------|---------------------------------------------------|------------------------------------------------------------------------------------------------------|
| FR-001   | `tests/test_agent_dispatch.rs`                    | `src/domain/agents/mod.rs`, `src/domain/context/mod.rs`, `src/application/mod.rs`, `src/lib.rs`       |
| FR-002   | `tests/test_skill_registry.rs`                    | `src/domain/skills/mod.rs`                                                                           |
| FR-003   | `tests/test_tool_registry.rs`                     | `src/domain/tools/mod.rs`                                                                            |
| FR-004   | `tests/test_memory_tiers.rs`                      | `src/domain/memory/mod.rs`, `src/adapters/memory/mod.rs`                                             |
| FR-005   | `tests/test_executor_and_ports.rs`                | `src/application/mod.rs`, `src/domain/ports/mod.rs`, `src/adapters/llm/mod.rs`, `src/adapters/memory/mod.rs`, `src/lib.rs` |
| NFR-001  | `tests/test_hexagonal_boundary.rs`                | `src/domain/mod.rs`, `src/application/mod.rs`, `src/adapters/mod.rs`, `src/lib.rs`                   |
| NFR-002  | `tests/test_feature_flags.rs`                     | `Cargo.toml`                                                                                         |
| NFR-003  | `tests/test_deterministic_surface.rs`             | `src/adapters/llm/mod.rs`, `src/adapters/memory/mod.rs`, `src/domain/memory/mod.rs`                  |
| NFR-004  | `tests/test_async_send_sync.rs`                   | `src/domain/agents/mod.rs`, `src/domain/skills/mod.rs`, `src/domain/tools/mod.rs`, `src/domain/ports/mod.rs` |
| FR-LLM-001 | Re-homing: catalog test `crates/phenoai-router/tests/repoint_smoke.rs` missing locally | UNRESOLVED destination/authority; see detail |
| FR-LLM-002 | Routing trait surface: catalog test `crates/phenoai-router/tests/router_trait.rs` missing locally | UNRESOLVED destination/authority; see detail |
| FR-LLM-003 | ADR inheritance: catalog references [repoint document](../absorption/PHENOROUTERMONITOR_REPOINT.md), not a runtime test | UNRESOLVED ADR disposition and destination evidence |
| FR-LLM-004 | Tier-1 governance: catalog target `registry/disposition-index.json` missing locally | UNRESOLVED gate and destination evidence |

## Per-FR detail

### FR-001 — Agent dispatch

- Trait: `Agent` at `src/domain/agents/mod.rs:7-21`.
- I/O: `Context`/`Output`/`OutputContent` at `src/domain/context/mod.rs:6-102`.
- Use-case: `AgentExecutor::run` at `src/application/mod.rs:40-49`.
- Built-in agent: `SimpleAgent` at `src/application/mod.rs:60-72`.
- Re-export: `src/lib.rs:20-25`.
- Test surface: `tests/test_agent_dispatch.rs`.

### FR-002 — Skill registry

- Trait: `Skill` at `src/domain/skills/mod.rs:9-21`.
- Result type: `SkillResult` at `src/domain/skills/mod.rs:23-47`.
- Registry: `SkillRegistry` at `src/domain/skills/mod.rs:49-87`.
- Built-in: `WebSearchSkill` at `src/domain/skills/mod.rs:89-114`.
- Test surface: `tests/test_skill_registry.rs`.

### FR-003 — Tool registry

- Call/Response: `ToolCall`/`ToolResponse` at `src/domain/tools/mod.rs:9-50`.
- Trait: `Tool` at `src/domain/tools/mod.rs:52-74`.
- Registry: `ToolRegistry` at `src/domain/tools/mod.rs:76-126`.
- Built-in: `CalculatorTool` at `src/domain/tools/mod.rs:128-178`.
- Test surface: `tests/test_tool_registry.rs`.

### FR-004 — Two-tier memory

- Entry types: `MemoryEntry`/`MemoryRole` at `src/domain/memory/mod.rs:6-51`.
- Ring buffer: `ShortTermMemory` at `src/domain/memory/mod.rs:53-95`.
- Store trait: `MemoryStore` at `src/domain/memory/mod.rs:97-107`.
- In-memory backend: `InMemoryStore` at `src/domain/memory/mod.rs:109-144`.
- Long-term wrapper: `LongTermMemory` at `src/domain/memory/mod.rs:146-167`.
- Thread-safe adapter: `InMemoryAdapter` at `src/adapters/memory/mod.rs:18-64`.
- Test surface: `tests/test_memory_tiers.rs`.

### FR-005 — Orchestration and ports

- `AgentExecutor` at `src/application/mod.rs:11-58`.
- `AgentConfig` at `src/domain/agents/mod.rs:23-64`.
- LLM port: `LLM` at `src/domain/ports/mod.rs:7-44`.
- Memory port: `MemoryPort` at `src/domain/ports/mod.rs:46-56`.
- Tool-executor port: `ToolExecutor` at `src/domain/ports/mod.rs:58-62`.
- Echo LLM adapter: `EchoLLM` at `src/adapters/llm/mod.rs:28-68`.
- OpenAI adapter (feature `openai`): `OpenAIChatLLM` at
  `src/adapters/llm/mod.rs:70-314`.
- Redis adapter (feature `redis-memory`): `RedisMemoryAdapter` at
  `src/adapters/memory/mod.rs:68-145`.
- SQLite adapter (feature `sqlite-memory`): `SqliteMemoryAdapter` at
  `src/adapters/memory/mod.rs:149-282`.
- Re-exports: `src/lib.rs:11-25`.
- Test surface: `tests/test_executor_and_ports.rs`.

### NFR-001 — Hexagonal boundary

- Existing requirement: [NFR-001](FR.md) forbids domain imports from adapters
  or infrastructure and declares `domain <- application <- adapters` flow.
- `src/domain/mod.rs` declares modules/re-exports; it does not itself enforce
  an import prohibition.
- Observed divergence: [application imports](../../src/application/mod.rs)
  at lines 3-4 reference `crate::adapters::substrate`. The prior claim that
  application depends only on domain is false. This does not by itself prove
  that domain code imports adapters or infrastructure.
- [Test surface](../../tests/test_hexagonal_boundary.rs): three tests exercise
  trait/type compilation and public/prelude reachability. They do not inspect
  the dependency/import graph. Compilation cannot establish the entire boundary
  requirement or resolve the application-layer divergence.
- Intended layering and an appropriate graph-level acceptance check remain
  unresolved; no architecture change is selected by this evidence correction.

### NFR-002 — Feature-flag isolation

- `Cargo.toml:39-43` declares `reqwest`, `redis`, and `rusqlite` as
  optional dependencies.
- `Cargo.toml:52-56` declares the `openai`, `redis-memory`, and
  `sqlite-memory` features.
- Adapters gate their code with `#[cfg(feature = "...")]`:
  `src/adapters/llm/mod.rs:71-314` and
  `src/adapters/memory/mod.rs:68-282`.
- Test surface: `tests/test_feature_flags.rs`.

### NFR-003 — Deterministic test surface

- `EchoLLM` at `src/adapters/llm/mod.rs:28-68`.
- `InMemoryStore` at `src/domain/memory/mod.rs:109-144`.
- `InMemoryAdapter` at `src/adapters/memory/mod.rs:18-64`.
- Test surface: `tests/test_deterministic_surface.rs`.

### NFR-004 — Async, `Send + Sync`

- `Agent` is `#[async_trait]` and `Send + Sync` at
  `src/domain/agents/mod.rs:7-21`.
- `Skill` is `#[async_trait]` and `Send + Sync` at
  `src/domain/skills/mod.rs:9-21`.
- `Tool` is `#[async_trait]` and `Send + Sync` at
  `src/domain/tools/mod.rs:52-74`.
- `LLM` is `#[async_trait]` and `Send + Sync` at
  `src/domain/ports/mod.rs:7-21`.
- `ToolExecutor` is `#[async_trait]` and `Send + Sync` at
  `src/domain/ports/mod.rs:58-62`.
- Test surface: `tests/test_async_send_sync.rs`.

### FR-LLM-001 — phenoRouterMonitor CRATE re-homed under phenoAI

- Catalog meaning: re-home sources, CI, ADRs and traceability under phenoAI,
  with a renamed crate and preserved public API.
- Catalog test `crates/phenoai-router/tests/repoint_smoke.rs` is absent here.
  Destination and API-preservation evidence remain unresolved.

### FR-LLM-002 — phenoAI exposes the routing trait surface

- Catalog meaning: preserve routing configuration, selection and request
  envelope surface while callers change package import paths.
- Catalog test `crates/phenoai-router/tests/router_trait.rs` is absent here.
  Destination, caller migration and API parity remain unresolved.

### FR-LLM-003 — phenoAI inherits the phenoRouterMonitor ADR set

- Catalog meaning: inherit ADRs, cross-link from phenoAI README and record
  each ADR's disposition in traceability.
- The catalog's [repoint document](../absorption/PHENOROUTERMONITOR_REPOINT.md)
  exists locally. Existence alone does not prove complete ADR inheritance,
  cross-links or per-ADR dispositions; those remain unresolved in this mapping.

### FR-LLM-004 — phenoAI Tier-1 governance coverage

- Catalog meaning: inherit workflows, deny, gitleaks, CODEOWNERS and secretscan
  gates, with `gate-phenoRouterMonitor` recorded as `absorbed-by:phenoai`.
- Catalog target `registry/disposition-index.json` is absent here. Gate execution,
  authoritative registry destination and absorption status remain unresolved.

These IDs and meanings are retained from [FR.md](FR.md), whose FR-LLM section
calls phenoAI "this repository" despite this checkout being Agentora. That
authority/destination conflict is unresolved. The former dispatch/provider/
retry/observability labels did not match these catalog requirements; their four
test paths and nine `crates/phenoroutermonitor/src/` paths are absent locally.
They are recorded in the [repair report](../forensics/traceability-repair-report.md),
not repointed to similarly named crates or claimed as acceptance evidence.

## Coverage

- Baseline mapping lists five FR and four NFR test files; this is not a
  requirement-completeness score or a fresh execution result.
- NFR-001 has compilation/reachability evidence, not dependency-graph acceptance.
- FR-LLM-001..004 acceptance is unresolved; the four former LLM test paths are
  absent and cannot be included in a verified coverage total.
- Implementation files referenced: `Cargo.toml`, `src/lib.rs`, every file
  in `src/domain/`, `src/application/`, `src/adapters/llm/`, and
  `src/adapters/memory/`.
