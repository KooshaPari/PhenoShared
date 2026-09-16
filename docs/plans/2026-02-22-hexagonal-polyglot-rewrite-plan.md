# thegent Hexagonal Split + Full Polyglot Rewrite Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Simultaneously split thegent into 4 hexagonal sub-projects and rewrite all non-orchestration Python to Rust/Zig/Go, reducing Python from 74% → ≤25% of LOC with zero feature regression.

**Architecture:** Four parallel tracks execute simultaneously (not incrementally): CLIProxy absorbs all LLM routing/auth, Rust rewrites governance/session/audit/metrics, Zig replaces all shell hook scripts, and the monolith splits into thegent-cli / thegent-agents / thegent-mcp sub-projects. All sub-projects communicate exclusively via MCP protocol. FastMCP 3.x stays as the MCP server frontend (not replaced by Rust MCP SDK).

**Tech Stack:** Python (FastMCP 3.x, Typer, Textual), Rust (PyO3, maturin, existing 21 crates), Zig (pinned stable, WASM-compilable), Go (CLIProxyAPI++ v6), MCP protocol, uv workspaces

**Design doc:** `docs/plans/2026-02-22-hexagonal-polyglot-rewrite-design.md`

---

## Track Dependency Overview

```
Track 1 (CLIProxy migration)   ─────────────────────────────► cutover
Track 2 (Rust rewrites)        ─────────────────────────────► cutover
Track 3A (Zig hooks)           ──────────────────────────────► cutover
Track 3B (Quality fixes)       ──────────────────────────────► cutover
Track 4 (Sub-project split)    ─────────────────────────────► cutover

All tracks ──► Parity Verification ──► Deletion Sprint ──► DONE
```

All tracks start simultaneously. Cutover for each track is gated by parity tests passing.

---

## Track 1: Migrate thegent routing/adapters/auth → CLIProxyAPI++ (Go)

**Detailed plan:** `docs/changes/hexagonal-split-track-1/TRACK1_TDD_IMPLEMENTATION_PLAN.md`

**Python LOC removed:** ~30,300 (routing 12K + adapters 8K + auth 5K + quota 3K + litellm config 2K)

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Discovery | T1.D.1 | Map all LiteLLM call sites in thegent | — |
| Discovery | T1.D.2 | Audit thegent-router Pareto crate API | — |
| Discovery | T1.D.3 | Audit CLIProxy registry/translator interfaces | — |
| Design | T1.D2.1 | Design CLIProxy `/v1/routing/select` endpoint | T1.D.1, T1.D.2 |
| Design | T1.D2.2 | Design adapter merge strategy (30+ combinations) | T1.D.3 |
| Design | T1.D2.3 | Design auth token handoff protocol | T1.D.3 |
| Build | T1.1 | Write failing Go test for Pareto routing endpoint | T1.D2.1 |
| Build | T1.2 | Implement Pareto router in CLIProxy (Go port from Rust) | T1.1 |
| Build | T1.3 | Write failing Go tests for adapter merge (3 providers) | T1.D2.2 |
| Build | T1.4 | Merge thegent adapters into CLIProxy translators | T1.3 |
| Build | T1.5 | Write failing Go tests for OAuth token lifecycle | T1.D2.3 |
| Build | T1.6 | Merge thegent auth integrations into CLIProxy auth | T1.5 |
| Build | T1.7 | Write failing Go tests for quota enforcer | T1.4 |
| Build | T1.8 | Merge quota tracking into CLIProxy registry | T1.7 |
| Build | T1.9 | Write parity test suite (Python behavior vs CLIProxy) | T1.4, T1.6, T1.8 |
| Build | T1.10 | Update thegent to call CLIProxy instead of LiteLLM | T1.9 passing |
| Validate | T1.V.1 | Run full parity suite — must be 100% pass | T1.10 |
| Validate | T1.V.2 | E2E test: thegent → CLIProxy → real provider | T1.V.1 |
| Delete | T1.DEL.1 | Delete `src/thegent/routing/` | T1.V.2 |
| Delete | T1.DEL.2 | Delete `src/thegent/adapters/` | T1.V.2 |
| Delete | T1.DEL.3 | Delete routing portions of `src/thegent/integrations/` | T1.V.2 |
| Delete | T1.DEL.4 | Update tach.toml — remove deleted module boundaries | T1.DEL.1-3 |

### Key Task Details

**T1.1 — Failing Pareto routing test**

```go
// File: /Users/<REDACTED>/temp-PRODVERCEL/485/kush/CLIProxyAPI-plusplus/pkg/llmproxy/registry/pareto_test.go
func TestParetoSelectsOptimalModel(t *testing.T) {
    router := NewParetoRouter(testProviders())
    req := &RoutingRequest{
        TaskComplexity: ComplexityNormal,
        MaxCostPerCall: 0.01,
        MaxLatencyMs:   5000,
        MinQuality:     0.75,
    }
    selected, err := router.Select(context.Background(), req)
    require.NoError(t, err)
    assert.NotEmpty(t, selected.ModelID)
    assert.LessOrEqual(t, selected.CostPerCall, req.MaxCostPerCall)
}
```

Run: `cd /kush/CLIProxyAPI-plusplus && go test ./pkg/llmproxy/registry/... -run TestParetoSelectsOptimalModel -v`
Expected: FAIL — NewParetoRouter undefined

**T1.10 — Update thegent call site**

```python
# File: src/thegent/core/llm_client.py (replaces all litellm imports)
import httpx

CLIPROXY_BASE = "http://localhost:8317"

async def complete(messages: list[dict], model: str, **kwargs) -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"{CLIPROXY_BASE}/v1/chat/completions",
            json={"model": model, "messages": messages, **kwargs},
            timeout=120.0,
        )
        resp.raise_for_status()
        return resp.json()
```

---

## Track 2: Rewrite Python Infrastructure → Rust

**Detailed plan:** `docs/changes/track-2-hexagonal-split-tdd-plan.md`

**Python LOC removed:** ~54,000 → ~15,000 Rust LOC

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Build | T2.1.1 | Create `crates/thegent-policy` skeleton | — |
| Build | T2.1.2 | Write failing Rust tests for policy evaluation | T2.1.1 |
| Build | T2.1.3 | Implement policy engine (port governance/ logic) | T2.1.2 |
| Build | T2.1.4 | PyO3 bindings for thegent-policy | T2.1.3 |
| Build | T2.1.5 | Write failing pytest for Python→Rust parity | T2.1.4 |
| Build | T2.2.1 | Extend thegent-zmx: session state management | — |
| Build | T2.2.2 | PyO3 bindings for session state | T2.2.1 |
| Build | T2.3.1 | Extend thegent-jsonl: immutable audit log | — |
| Build | T2.3.2 | PyO3 bindings for audit log | T2.3.1 |
| Build | T2.4.1 | Create `crates/thegent-metrics` | — |
| Build | T2.4.2 | PyO3 bindings for metrics | T2.4.1 |
| Build | T2.5.1 | Extend thegent-crypto: security primitives | — |
| Build | T2.5.2 | PyO3 bindings for crypto | T2.5.1 |
| Build | T2.6.1 | Rust PyO3 modules for FastMCP CPU-bound tools (search, diff, parse) | T2.1.4 |
| Validate | T2.V.1 | Parity tests: all Python → Rust 1:1 verified | All T2.x |
| Validate | T2.V.2 | Benchmark: each crate ≥2x speedup over Python | T2.V.1 |
| Delete | T2.DEL | Delete 6 Python modules after parity confirmed | T2.V.2 |

### Key Task Details

**T2.1.1 — Create thegent-policy skeleton**

```bash
cd /Users/<REDACTED>/temp-PRODVERCEL/485/kush/thegent/crates
cargo new --lib thegent-policy
```

```toml
# crates/thegent-policy/Cargo.toml
[package]
name = "thegent-policy"
version = "0.1.0"
edition = "2021"

[dependencies]
pyo3 = { version = "0.24", features = ["extension-module"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"
```

Run: `cargo test -p thegent-policy`
Expected: PASS (empty test suite)

**T2.1.4 — PyO3 bindings**

```rust
// crates/thegent-policy/src/lib.rs
use pyo3::prelude::*;

#[pyfunction]
fn evaluate_policy(policy_json: &str, context_json: &str) -> PyResult<bool> {
    // implementation
    Ok(true)
}

#[pymodule]
fn thegent_policy(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(evaluate_policy, m)?)?;
    Ok(())
}
```

Build: `cd /kush/thegent && maturin develop --manifest-path crates/thegent-policy/Cargo.toml`

---

## Track 3A: Zig Hook System (Replace All Shell Scripts)

**Detailed plan:** `/kush/thegent/TRACK_3_TDD_PLAN.md`

**Shell LOC removed:** ~5,000 shell (including 99KB governance-gates.sh) + 472KB C++ dispatcher binary

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Build | T3A.1 | Pin Zig version in `.mise.toml` | — |
| Build | T3A.2 | Create `hooks/zig/build.zig` skeleton | T3A.1 |
| Build | T3A.3 | Write failing zig test for event type system | T3A.2 |
| Build | T3A.4 | Implement hook event types + DSL parser | T3A.3 |
| Build | T3A.5 | Write failing zig test for dispatcher (lock-free queue) | T3A.4 |
| Build | T3A.6 | Implement lock-free hook dispatcher | T3A.5 |
| Build | T3A.7 | Write failing zig test for governance policy evaluation | T3A.6 |
| Build | T3A.8 | Implement governance policy engine in Zig | T3A.7 |
| Build | T3A.9 | Write WASM compilation test | T3A.8 |
| Build | T3A.10 | Verify WASM target builds: `zig build -Dtarget=wasm32-freestanding` | T3A.9 |
| Build | T3A.11 | Shell compatibility test: 1000 input parity vs governance-gates.sh | T3A.8 |
| Build | T3A.12 | Update `hooks/hook-config.yaml` to use Zig binary | T3A.11 |
| Validate | T3A.V.1 | Determinism test: 10x identical runs produce identical output | T3A.12 |
| Validate | T3A.V.2 | Performance benchmark: Zig dispatcher vs C++ dispatcher | T3A.V.1 |
| Delete | T3A.DEL | Archive governance-gates.sh + rm C++ dispatcher binary | T3A.V.2 |

### Key Task Details

**T3A.1 — Pin Zig in mise.toml**

```toml
# .mise.toml — add zig
[tools]
zig = "0.14.0"  # pinned stable
```

Run: `mise install zig && zig version`
Expected: `0.14.0`

**T3A.3 — Failing Zig test**

```zig
// hooks/zig/src/events.zig
const std = @import("std");
const testing = std.testing;

const HookEvent = enum {
    PreToolUse,
    PostToolUse,
    Stop,
    SessionStart,
    SessionEnd,
    UserPromptSubmit,
    PreCompact,
    Notification,
};

test "event_from_string returns correct enum" {
    const evt = try event_from_string("PreToolUse");
    try testing.expectEqual(HookEvent.PreToolUse, evt);
}
```

Run: `cd hooks/zig && zig build test`
Expected: FAIL — event_from_string not defined

---

## Track 3B: Critical Quality Fixes (Block Cutover)

**Runs in parallel with Track 3A.**

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Fix | T3B.1 | Write failing test demonstrating race in orchestration/resource.py | — |
| Fix | T3B.2 | Fix race: add threading.Lock + async-safe patterns | T3B.1 |
| Fix | T3B.3 | Write failing test demonstrating race in integrations/auth/ | — |
| Fix | T3B.4 | Fix auth race: asyncio.Lock patterns | T3B.3 |
| Fix | T3B.5 | Validate with ThreadSanitizer + 100x stress test | T3B.2, T3B.4 |
| Coverage | T3B.6 | Write Hypothesis property tests for Pareto routing | — |
| Coverage | T3B.7 | Raise routing coverage to 100% | T3B.6 |
| Coverage | T3B.8 | Raise cli coverage to ≥80% | — |
| Split | T3B.9 | Split monolithic file 1 (>500 LOC) into submodules | — |
| Split | T3B.10 | Split monolithic file 2 (>500 LOC) | — |
| Split | T3B.11 | Split monolithic file 3 (>500 LOC) | — |
| Boundaries | T3B.12 | Fix all tach.toml boundary violations | — |

### Key Task Details

**T3B.1 — Demonstrate race condition**

```python
# tests/test_race_orchestration.py
import threading, pytest

def test_resource_allocation_race():
    """This test must fail WITHOUT the lock fix — demonstrates the race."""
    from thegent.orchestration.resource import ResourcePool
    pool = ResourcePool(capacity=1)
    errors = []
    def allocate():
        try:
            pool.allocate("agent-x", amount=1)
        except Exception as e:
            errors.append(e)
    threads = [threading.Thread(target=allocate) for _ in range(50)]
    for t in threads: t.start()
    for t in threads: t.join()
    # Without fix: random errors or double-allocation
    assert len(errors) == 49  # only 1 should succeed
```

Run: `pytest tests/test_race_orchestration.py -v`
Expected: FAIL (non-deterministic — sometimes passes, sometimes fails)

**T3B.6 — Hypothesis property test for Pareto routing**

```python
# tests/test_routing_properties.py
from hypothesis import given, strategies as st
from thegent.routing.pareto import ParetoRouter

@given(
    providers=st.lists(
        st.fixed_dictionaries({
            "model": st.text(min_size=1),
            "cost": st.floats(min_value=0.001, max_value=1.0),
            "latency_ms": st.integers(min_value=100, max_value=10000),
            "quality": st.floats(min_value=0.5, max_value=1.0),
        }),
        min_size=2, max_size=10
    ),
    max_cost=st.floats(min_value=0.01, max_value=1.0),
)
def test_pareto_never_selects_dominated_model(providers, max_cost):
    """Selected model must not be dominated by any other model."""
    router = ParetoRouter(providers)
    selected = router.select(max_cost_per_call=max_cost)
    if selected is None:
        return  # no feasible solution is valid
    for p in providers:
        if p["model"] == selected["model"]:
            continue
        dominated = (
            p["cost"] <= selected["cost"] and
            p["latency_ms"] <= selected["latency_ms"] and
            p["quality"] >= selected["quality"] and
            (p["cost"] < selected["cost"] or
             p["latency_ms"] < selected["latency_ms"] or
             p["quality"] > selected["quality"])
        )
        assert not dominated, f"Selected {selected} is dominated by {p}"
```

---

## Track 4: Sub-Project Split + Ecosystem Consolidation

**Detailed plan:** `docs/plans/TRACK_4_TDD_IMPLEMENTATION_PLAN.md`

**Python LOC reorganized:** cli 32K → 8K (surface only); agents+orchestration+planning isolated; mcp isolated

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Infra | T4.1 | Define MCP interface contracts (machine-readable) | — |
| Infra | T4.2 | Configure uv workspace: thegent-cli, thegent-agents, thegent-mcp | T4.1 |
| Infra | T4.3 | Update Cargo.toml workspace to include new sub-projects | T4.2 |
| Infra | T4.4 | Update tach.toml boundaries for sub-project layout | T4.3 |
| Extract | T4.5 | Write contract compliance tests for thegent-cli | T4.4 |
| Extract | T4.6 | Extract thegent-cli: move cli/ surface to sub-project | T4.5 |
| Extract | T4.7 | Write contract compliance tests for thegent-agents | T4.4 |
| Extract | T4.8 | Extract thegent-agents: move agents/ orchestration/ planning/ memory/ team/ | T4.7 |
| Extract | T4.9 | Write contract compliance tests for thegent-mcp | T4.4 |
| Extract | T4.10 | Extract thegent-mcp: move mcp/ to sub-project | T4.9 |
| Consolidate | T4.11 | Absorb zen-mcp-server tools into thegent-mcp | T4.10 |
| Consolidate | T4.12 | Archive AgentAPI / AgentAPI++ | — |
| Consolidate | T4.13 | Evaluate crun DAG engine: merge or keep as dep | T4.8 |
| Validate | T4.V.1 | Full pytest suite passes across all sub-projects | T4.6, T4.8, T4.10 |
| Validate | T4.V.2 | tach check: zero violations across workspace | T4.V.1 |
| Validate | T4.V.3 | MCP protocol compliance: all tools respond correctly | T4.V.1 |

### Key Task Details

**T4.1 — MCP interface contracts**

```yaml
# docs/reference/SUBPROJECT_INTERFACE_SPEC.md contracts
thegent-cli → thegent-agents:
  tools:
    - name: execute_agent
      description: Run an agent persona with a prompt
      inputSchema:
        type: object
        properties:
          persona: {type: string}
          prompt: {type: string}
          session_id: {type: string}
        required: [persona, prompt]
  slo:
    p99_latency_ms: 5000

thegent-agents → CLIProxy:
  endpoint: http://localhost:8317/v1/chat/completions
  protocol: OpenAI-compatible
```

**T4.2 — uv workspace configuration**

```toml
# pyproject.toml (root)
[tool.uv.workspace]
members = [
    "packages/thegent-cli",
    "packages/thegent-agents",
    "packages/thegent-mcp",
]
```

```bash
mkdir -p packages/thegent-cli packages/thegent-agents packages/thegent-mcp
```

---

## Final Verification Sprint (All Tracks Complete)

Runs after all 4 tracks reach their DELETE phase.

### Phase | Task | Description | Depends On

| Phase | Task | Description | Depends On |
|-------|------|-------------|------------|
| Verify | FV.1 | LOC audit: verify Python ≤25% of codebase | All DEL phases |
| Verify | FV.2 | Full E2E test suite across all sub-projects | All tracks |
| Verify | FV.3 | Performance regression test: hook latency <5ms | T3A.DEL |
| Verify | FV.4 | Security scan: gitleaks + semgrep across all new code | All tracks |
| Verify | FV.5 | tach check: zero violations in final workspace | T4.V.2 |
| Verify | FV.6 | thegent CLI contract unchanged: all user-facing commands work | FV.2 |
| Ship | FV.7 | Tag release: `git tag v3.0.0-hexagonal` | FV.1-6 |
| Ship | FV.8 | Update WORK_STREAM.md — mark completed | FV.7 |

### Verification Commands

```bash
# LOC check
find src packages -name "*.py" | xargs wc -l | tail -1  # target: ≤65,000
find crates hooks -name "*.rs" -o -name "*.zig" | xargs wc -l | tail -1  # target: ≥20,000

# Full test suite
pytest tests/ -x --tb=short
cargo test --workspace
cd hooks/zig && zig build test
cd /kush/CLIProxyAPI-plusplus && go test ./...

# Architecture
tach check
ruff check src/ packages/
basedpyright src/ packages/

# Hook performance
time thegent doctor  # measures hook dispatch latency — target: <500ms total
```

---

## Success Criteria

| Metric | Current | Target | Verification |
|--------|---------|--------|-------------|
| Python % of LOC | 74% | ≤25% | `find src packages -name "*.py" \| xargs wc -l` |
| Python total LOC | 245,255 | ≤65,000 | same |
| Rust/Zig/Go % | ~4% | ≥60% | wc -l on crates/ + hooks/zig/ + CLIProxy |
| Hook dispatch | ~500ms | <5ms | `time thegent doctor` |
| Governance gate | 2-5s | <50ms | `time hooks/zig/zig-out/bin/governance-gate` |
| routing coverage | <50% | 100% | `pytest --cov=thegent/routing` |
| cli coverage | <60% | ≥80% | `pytest --cov=thegent/cli` |
| Race conditions | 2 known | 0 | ThreadSanitizer clean |
| tach violations | unknown | 0 | `tach check` |
| CLIProxy Python overlap | ~30K LOC | 0 | grep -r "litellm" src/ |
| Monolithic files >500 LOC | 4 | 0 | `find src -name "*.py" \| xargs wc -l \| awk '$1>500'` |

---

## Detailed Plans by Track

| Track | File |
|-------|------|
| Track 1 (CLIProxy) | `docs/changes/hexagonal-split-track-1/TRACK1_TDD_IMPLEMENTATION_PLAN.md` |
| Track 2 (Rust) | `docs/changes/track-2-hexagonal-split-tdd-plan.md` |
| Track 3 (Zig/Quality) | `TRACK_3_TDD_PLAN.md` |
| Track 4 (Split) | `docs/plans/TRACK_4_TDD_IMPLEMENTATION_PLAN.md` |
| Interface Spec | `docs/reference/SUBPROJECT_INTERFACE_SPEC.md` |
| Design Doc | `docs/plans/2026-02-22-hexagonal-polyglot-rewrite-design.md` |
| Research: LLM Proxy | `docs/research/LLM_PROXY_ROUTING_LANDSCAPE_2026-02-22.md` |
| Research: MCP | `docs/research/FASTMCP_VS_RUST_MCP_SDK_COMPARISON_2026.md` |
| Research: Frameworks | `docs/research/AGENT_ORCHESTRATION_LANDSCAPE_2025_2026.md` |
