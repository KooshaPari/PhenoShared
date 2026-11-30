# Absorption Manifest — PhenoObservability

## Source

- **Repository:** `KooshaPari/PhenoObservability` — **does not exist on GitHub** (`GET` → 404), despite the local
  clone having 2 194 commits and a `origin` URL pointing at that name
- **Local clone used:** `repos/PhenoObservability` (741 tracked files, `origin/main` @ 2026-09-11)
- **Secondary source:** `KooshaPari/PhenoTooling` `origin/main` @ `2feccc2f`, path `zz-PhenoObservability/`
- **Absorbed:** 2026-11-08

## Target

`docs/absorbed-from-PhenoObservability/` in this repo, paths relative to `zz-PhenoObservability/`. Archival: not a
workspace member, not built, not linted.

**139 unique source paths (140 file copies; `crates/pheno-otel/src/lib.rs` duplicates `pheno-otel/src/lib.rs`)** across `crates/` (metrickit, tracingkit, logkit, tracely-core, tracely-sentinel,
phenotype-observably-*, pheno-dragonfly, pheno-questdb, phenotype-llm, phenotype-mcp-server),
`rust/` (phenotype-health*, phenotype-telemetry, phenotype-sentry-config, phenotype-security-aggregator),
`vendor/`, `ports/`, `profiling/`, `archive/` and the Go sibling packages.

## Status

**Absorbed, because the previous plan was unsafe.** An earlier version of this audit recommended "absorb into
`KooshaPari/PhenoObservability`". That repo returns 404, so the recommendation pointed at a home that exists only as
a local clone. This directory is a durable copy of that 139-path selection — **not a verbatim copy** of the source
tree; the omitted remainder lives in live `KooshaPari/PhenoTooling@origin/main:zz-PhenoObservability/` (see
Last-Resort-Exceptions).

132 of the copies were taken from the local clone, after verifying `git hash-object` equals the blob on
`PhenoTooling origin/main`. 6 differed between the clone and PhenoTooling and the PhenoTooling revision was used
(listed under Last-Resort-Exceptions). `pheno-otel/src/lib.rs` (213 lines) was taken from the local clone: it is the
single path whose prefix blob diverges from `2feccc2f`, it **does** have a counterpart on `PhenoTooling origin/main`
at `2feccc2f:zz-PhenoObservability/pheno-otel/src/lib.rs`, and a second copy also sits at
`crates/pheno-otel/src/lib.rs`.

## Last-Resort-Exceptions

6 files differ between the two local sources and the PhenoTooling revision was used:
`crates/logkit/src/adapters/sinks/mod.rs`, `crates/logkit/src/application/logger_builder.rs`,
`crates/phenotype-observably-macros/tests/consumer_instrumentation.rs`,
`crates/phenotype-observably-tracing/src/lib.rs`, `crates/tracely-core/src/lib.rs`,
`crates/tracely-sentinel/src/lib.rs`. (`pheno-otel/src/lib.rs`, also divergent, was taken from the local clone — see
above.)

`tracely-core` and `tracely-sentinel` are named in earlier audits as true candidates for loss — they are now covered
here, from the PhenoTooling revision.

This directory is a **curated subset**, not a verbatim copy. The curator's source universe was the 741-file local
clone `repos/PhenoObservability` (now gone), not the larger `zz-PhenoObservability` tree at `2feccc2f` (177
source-extension files). So **38 source files present at `2feccc2f:zz-PhenoObservability/` were never copied** — 17
have a byte-identical blob elsewhere in this repo's tree, and the other 21 are byte-identical in live
`PhenoTooling`.

**Where the omitted files live:** all 38 are byte-identical at
`KooshaPari/PhenoTooling@origin/main:zz-PhenoObservability/` — the one-hop place to recover any of them. No content
is lost.

## Restore-Command

```bash
# from PhenoTooling (archived; unarchive only temporarily, immediately before use)
git clone https://github.com/KooshaPari/zz-zz-agentcheck-PhenoTooling.git
git -C zz-zz-agentcheck-PhenoTooling checkout 2feccc2f5b12c77785dda7960f7c31d25baf4e54
cp -a zz-zz-agentcheck-PhenoTooling/zz-PhenoObservability/. docs/absorbed-from-PhenoObservability/
```
