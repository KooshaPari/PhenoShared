# Stashly

**A port-and-adapter caching framework for Rust.** Stashly gives you one set of
cache ports (`get` / `set` / `remove` / `clear` / stats) and lets you swap the
backend behind them, so caching policy and backend mechanics stop leaking into
your business logic.

[![Rust](https://img.shields.io/badge/rust-1.75%2B-orange.svg)](https://www.rust-lang.org)
[![edition](https://img.shields.io/badge/edition-2021-blue.svg)](Cargo.toml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

---

## Why Stashly

Most Rust caching crates hand you a concrete map with concrete semantics. That is
fine until you need to add TTL, bound the cache, split hot and warm tiers, expose
hit-rate stats, or emit cache events. Then backend details spread across the
codebase.

Stashly instead separates:

- **What a cache must do** — the ports in `src/ports/` and `src/domain/ports.rs`.
- **What a backend does** — the adapters in `src/adapters/`.
- **How values are represented** — typed `CacheKey` / `CacheValue` with serde
  serialization and entry metadata (`Ttl`, tier, hits).

The result is a cache layer your application code can depend on without knowing
whether it is backed by an in-process LRU or a two-tier L1/L2 cache.

## Status

Stashly is **early stage (0.2.0)** and the implemented surface is deliberately
small. This README documents only what is actually in the crate today; see
[Not yet implemented](#not-yet-implemented) for the honest gap list.

| Area | State |
|------|-------|
| In-memory LRU adapter (async) | Implemented, tested |
| Two-tier L1/L2 adapter (sync) | Implemented, tested |
| TTL (per-entry, checked on read) | Implemented |
| Eviction policies LRU / LFU / TTL | Implemented |
| Eviction policy FIFO | Not implemented |
| Statistics (hits, misses, evictions, size, per-tier hits) | Implemented |
| Domain events (`CacheEvent`) | Implemented as an in-memory event buffer |
| Singleflight | Types + port trait only; no executor |
| Redis / Memcached / disk adapters | Not implemented |

## Key capabilities

- **Two cache adapters** with different concurrency models: `InMemoryCache`
  (async, `RwLock<LruCache>`) and `TieredCache` (sync, `Mutex<LruCache>` +
  `DashMap`).
- **CQRS-shaped ports** — `CachePort` for reads, `CacheWritePort` for writes,
  plus `StatsPort`, `EventPort`, `EvictionPort`, and `SingleflightPort<T>`.
- **Typed values with metadata** — `CacheValue::serialize` / `deserialize`
  round-trips any `serde` type; `Entry` tracks TTL, expiry, access count, and
  last-access time.
- **TTL support** — `Ttl` value object (`from_secs`, `from_millis`,
  `zero`, `infinite`); expired entries are evicted on read and by `cleanup()`.
- **Capacity-bounded LRU** — `InMemoryCache::new(capacity)` evicts through a
  pluggable `EvictionPolicy`, and `LfuPolicy` / `TtlPolicy` are available for
  custom eviction.
- **Statistics** — `CacheStats` records hits, misses, evictions, size, and
  per-tier hits, and exposes `hit_rate()` / `miss_rate()`.
- **Domain events** — `CacheEvent` covers hits, misses, creation, eviction,
  expiry, clear, and singleflight lifecycle; `EvictionReason` explains why.

## Quickstart

Add Stashly as a dependency:

```toml
[dependencies]
stashly = { git = "https://github.com/KooshaPari/Stashly" }
tokio = { version = "1", features = ["full"] }
serde = { version = "1", features = ["derive"] }
```

The example below is verified against this crate: it compiles and prints
`hello world Some(CacheValue("v")) CacheStats { hits: 1, misses: 0, evictions: 0, size: 2, tier_hits: [1, 0, 0] }`.

```rust
use stashly::domain::value_objects::Ttl;
use stashly::ports::driven::{CachePort, CacheWritePort, StatsPort};
use stashly::{
    domain::{Cache, CacheKey, CacheValue},
    InMemoryCache, TieredCache,
};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Single-tier, async, capacity-bounded LRU.
    let cache = InMemoryCache::new(1_000);
    let key = CacheKey::from("greeting");
    cache
        .set(key.clone(), CacheValue::serialize(&"hello world")?)
        .await?;
    let hit: String = cache.get(&key).await?.expect("present").deserialize()?;

    // Two-tier, synchronous: L1 (LRU) + L2 (DashMap).
    let mut tiered = TieredCache::with_config(1_000, 10_000, Ttl::from_secs(60));
    tiered.set_with_ttl("k".into(), "v".into(), Ttl::from_secs(30))?;
    let value = tiered.get(&"k".into());
    let stats = tiered.get_stats();
    tiered.clear(None)?;

    println!("{hit} {value:?} {stats:?}");
    Ok(())
}
```

### Typed access through the application service

`CacheService` wraps any `Arc<dyn Cache>` and handles serialization for you:

```rust
use std::sync::Arc;

use stashly::{application::services::CacheService, domain::Cache, InMemoryCache};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let backend = Arc::new(InMemoryCache::new(100)) as Arc<dyn Cache>;
    let service = CacheService::new(backend);

    service.set("answer".into(), &42u32).await?;
    let answer: Option<u32> = service.get(&"answer".into()).await?;
    assert_eq!(answer, Some(42));
    Ok(())
}
```

### Two-tier behavior

`TieredCache` writes every entry to **both** tiers and reads L1 first, then L2.
A miss in the LRU-bounded L1 does not lose the value; L2 still holds it.

```rust
use stashly::ports::driven::{CachePort, CacheWritePort};
use stashly::TieredCache;

let mut cache = TieredCache::new();
cache.set("key".into(), "value".into()).unwrap();
assert_eq!(cache.get(&"key".into()), Some("value".into()));
```

## Architecture

Stashly is organized as hexagonal (ports & adapters):

```
                 driving ports                     driven ports
             src/ports/driving/                  src/ports/driven/
           (CliPort, HttpPort)          (CachePort, CacheWritePort,
                                         StatsPort, EventPort,
                                         SingleflightPort, EvictionPort)
                    │                                ▲
                    ▼                                │ implemented by
   ┌───────────────────────────────────┐             │
   │      application (use cases)      │      ┌──────┴───────────────┐
   │      CacheService                 │      │  adapters            │
   └───────────────┬───────────────────┘      │  InMemoryCache (async)│
                   │                          │  TieredCache (sync)   │
                   ▼                          └──────────────────────┘
   ┌───────────────────────────────────┐
   │  domain (pure)                    │
   │  CacheKey/CacheValue/Entry        │
   │  Ttl/CacheTier/CacheStats         │
   │  EvictionPolicy (LRU/LFU/TTL)     │
   │  CacheEvent/CacheError            │
   └───────────────────────────────────┘
```

- **Domain** (`src/domain/`) — no backend dependencies. Entities, value objects,
  eviction policies, domain events, and errors.
- **Application** (`src/application/`) — use cases over the domain, currently
  `CacheService`.
- **Ports** (`src/ports/`) — the contracts adapters implement. Note that Stashly
  has two port styles: the async `domain::ports::Cache` used by the async
  in-memory adapter, and the sync CQRS ports in `ports::driven` used by the
  two-tier adapter.
- **Adapters** (`src/adapters/`) — concrete backends.
- **Infrastructure** (`src/infrastructure/`) — cross-cutting error types.

## Module map

| Path | Lines | Purpose |
|------|-------|---------|
| `src/lib.rs` | 50 | Crate root, module wiring, public re-exports, `VERSION` |
| `src/domain/mod.rs` | 15 | Domain layer facade and re-exports |
| `src/domain/cache.rs` | 168 | `CacheKey`, `CacheValue` (serde), `Entry` with TTL/access metadata |
| `src/domain/ports.rs` | 30 | Async `Cache` trait (`get`/`set`/`remove`/`contains`/`clear`/`len`/`is_empty`) |
| `src/domain/policy.rs` | 163 | `EvictionPolicy` trait plus `LruPolicy`, `LfuPolicy`, `TtlPolicy` |
| `src/domain/errors.rs` | 63 | `CacheError` enum with `serde::Serialize` support |
| `src/domain/entities/mod.rs` | 252 | `CacheEntry`, `SingleflightRequest<T>`, `CrossProcessRequest` |
| `src/domain/events/mod.rs` | 190 | `CacheEvent` enum and `EvictionReason` |
| `src/domain/value_objects/mod.rs` | 367 | `CacheKey`, `CacheValue`, `Ttl`, `CacheTier`, `CacheStats`, `CacheConfig` |
| `src/application/services.rs` | 128 | `CacheService`: typed `get`/`set`/`remove`/`contains`/`len` |
| `src/adapters/memory.rs` | 290 | `InMemoryCache`: async LRU adapter over `std::sync::RwLock` |
| `src/adapters/tiered/mod.rs` | 319 | `TieredCache`: sync L1 LRU + L2 `DashMap`, TTL, stats, events, cleanup |
| `src/ports/driven/mod.rs` | 114 | Driven ports: `CachePort`, `CacheWritePort`, `StatsPort`, `EventPort`, `SingleflightPort`, `EvictionPort`, `CacheError` |
| `src/ports/driving/mod.rs` | 27 | Driving port stubs: `CliPort`, `HttpPort` |
| `src/infrastructure/error.rs` | 45 | `CacheKitError` (`Config` / `Init` / `Runtime`) |
| `src/phenotype-cache-adapter/` | 186 | Separate standalone crate: generic `TwoTierCache<K, V>` with a `MetricsHook` trait |

### Public re-exports

The crate root re-exports the most-used items:

```rust
pub use adapters::memory::InMemoryCache;
pub use adapters::tiered::TieredCache;
pub use domain::entities::{CacheEntry, SingleflightRequest};
pub use domain::errors::CacheError;
pub use domain::events::CacheEvent;
pub use domain::value_objects::{CacheStats, CacheTier, Ttl};
pub use domain::{Cache, CacheKey, CacheValue, Entry};
pub use infrastructure::error::CacheKitError;
pub use ports::driven::{CachePort, CacheWritePort, EvictionPort, SingleflightPort, StatsPort};
```

`CacheService` is not re-exported at the root; import it from
`stashly::application::services::CacheService`.

### `src/phenotype-cache-adapter`

This directory contains a **separate crate** (`phenotype-cache-adapter`) with its
own `Cargo.toml`. It is **not** a member of the root Cargo workspace, so
`cargo test` from the repository root does not build or test it. It provides a
generic `TwoTierCache<K, V>` with optional `MetricsHook` instrumentation.

## Development

Requires Rust **1.75+** (see `rust-toolchain.toml`). `mise.toml` and
`Taskfile.yml` describe the same commands; plain cargo also works.

```bash
# Core loop
cargo build                       # debug build
cargo build --release             # LTO, codegen-units = 1 (see Cargo.toml)
cargo test                        # 41 unit + 16 integration tests
cargo test --all-targets          # unit + integration + benches
cargo doc --no-deps --open        # build docs

# Quality gates
cargo fmt --all                   # format
cargo fmt --all -- --check        # format check
cargo clippy --all-targets --all-features -- -D warnings
cargo clippy ... -- -D warnings -A clippy::unwrap_or_default ... # see Taskfile lint
cargo audit                       # dependency advisories
cargo deny check                  # advisories + licenses (deny.toml)
```

Taskfile shortcuts (requires [Task](https://taskfile.dev)):

```bash
task quality         # fmt:check + lint + test + audit
task quality:strict  # fmt:check + clippy + test:all + audit + deny:check
task test:coverage   # cargo tarpaulin --out Html --out Lcov
task test:bench      # cargo bench
task ci              # see Taskfile.yml for the full CI command set
```

## Testing and benchmarks

- **Unit tests**: 41 inline `#[cfg(test)]` modules across the domain,
  application, and adapter layers (`cargo test --lib`).
- **Integration tests**: `tests/integration_inmemory.rs` (9) and
  `tests/integration_tiered.rs` (7), exercising the public ports.
- **Benchmarks**: `benches/perf.rs` uses Criterion for `inmemory/set`,
  `inmemory/get_hit`, `inmemory/get_miss`, `inmemory/eviction`,
  `tiered/set`, `tiered/get_hit`, and `tiered/get_miss` (`cargo bench`).
- **Fuzzing**: `fuzz/` contains a `libfuzzer-sys` scaffold but **no fuzz
  targets** yet.

Current verified result of `cargo test`:

```
running 41 tests  ... ok
running  7 tests  ... ok
running  9 tests  ... ok
running  1 test   ... ok
```

## Documentation index

| Document | Contents |
|----------|----------|
| `PRD.md` | Product goals and epics |
| `SPEC.md` | High-level specification and performance targets |
| `FUNCTIONAL_REQUIREMENTS.md` | `FR-CACHE`, `FR-BACKEND`, `FR-TTL`, `FR-EVICT` requirements with code locations |
| `TEST_COVERAGE_MATRIX.md` | Requirement-to-test mapping and coverage gaps |
| `QA_MATRIX.md` | Dated quality assessment (2026-04-02, predates the current test suite) |
| `VERIFICATION_POLICY.md` | Required and recommended quality gates |
| `STANDARDS.md` | xDD methodology checklist |
| `ADR.md` | Index of architecture decision records |
| `CHANGELOG.md` | Keep a Changelog / SemVer history |
| `docs/research/SOTA.md` | State-of-the-art comparison (template, partially unfilled) |
| `docs/stories/`, `docs/journeys/` | VitePress user stories and journeys (aspirational examples) |
| `trace-gate.toml` | Functional-requirement coverage gate configuration (75% floor, strict) |

> Note: a few documents (`docs/traceability/index.md`, `docs/journeys/quick-start.md`,
> `docs/stories/hello-world.md`) describe an aspirational `stashly::Client` API
> and CLI that **do not exist in this crate yet**. Treat `src/` and this README as
> the source of truth.

## Not yet implemented

Stashly is honest about its gaps. The following appear in planning documents or
in earlier README revisions but are **not** in the code:

- **Redis, Memcached, and disk adapters.** Only `InMemoryCache` and
  `TieredCache` exist. `FR-BACKEND-002` (Redis) and `FR-BACKEND-003` (Backend
  trait) are marked N/A in the coverage matrix.
- **FIFO eviction.** `LruPolicy`, `LfuPolicy`, and `TtlPolicy` exist;
  `FR-EVICT-003` (FIFO) is not implemented.
- **Singleflight execution.** `SingleflightPort<T>`, `SingleflightRequest<T>`,
  `CrossProcessRequest`, and singleflight domain events exist, but there is no
  adapter implementing the port and no request coalescing runtime.
- **Shared-memory cross-process coordination.** `CrossProcessRequest` is a data
  type only.
- **`InMemoryCache::with_ttl`.** Currently a no-op: it returns `self` unchanged.
- **`TieredCache` L2 bound.** `with_config` accepts `_l2_max_size` but ignores
  it, so L2 (`DashMap`) is unbounded.
- **Durable persistence.** No adapter survives process exit.
- **Fuzz targets.** The `fuzz/` crate has no `[[bin]]`/`fuzz_targets` entries.

## Contributing

1. Fork the repository and create a feature branch.
2. Keep `cargo fmt --all -- --check` and `cargo clippy --all-targets --all-features -- -D warnings` clean.
3. Add tests for new behavior; run `cargo test --all-targets`.
4. Follow the requirement-traceability convention in `FUNCTIONAL_REQUIREMENTS.md`
   (the `trace-gate.toml` gate enforces a 75% floor under `src/`).
5. Open a pull request describing the requirement it advances.

See `CONTRIBUTING.md`, `SECURITY.md`, and `VERIFICATION_POLICY.md` for the full
process.

## License

MIT. See [LICENSE](LICENSE). The crate manifest additionally declares
`MIT OR Apache-2.0`; the `LICENSE` file in this repository is the MIT text.
