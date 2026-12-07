# Benchmark Specifications Session

Date: 2026-12-07
Repo: `PhenoShared` (docs only)
Branch: `docs/benchmark-specs-20261207`

## Goal

Define shared contracts for the benchmark stack so every layer agrees on the same
identities, timestamps, verdicts, metrics, and trace spans. These documents are
normative for future implementation work, not claims that any layer is live.

## Scope

Only these files were authored:

- `00_SESSION_OVERVIEW.md` (this file)
- `EVENT_SCHEMA_SPEC.md`
- `METRIC_DICTIONARY_SPEC.md`
- `TRACE_CONTRACT_SPEC.md`

No runtime code, config, memory, or session stores outside this repo were touched.

## Architecture addressed

| Layer | Role in contract |
|---|---|
| Harbor execution runner | Owns `run_id`, `task_id`, `trial_id`, sandbox boot, artifact write |
| Langfuse + OpenTelemetry | Observation and span/trace collection for one task x trial |
| Prometheus / Tempo / Loki | Performance metrics, distributed traces, structured logs |
| DuckDB / Parquet | Analysis fact table derived from exported events and metrics |
| Dagrun / HC (Pier-like later) | Control plane; Pier is NOT assumed defined |
| Cockpit renderer | Verdict cells using explicit enum words, never percentages |

Pier-like control-plane wording is conditional: no Pier contract is defined here.
Dagrun and HC are the named control-plane surfaces. If a future Pier exists, its
adapter must map to the same event and trace identities without inventing new
verdict vocabulary.

## Dataset facts carried into the specs

Finalized human-only dataset:

- `n = 609`
- `parse_errors = 0`
- `schema_error_count = 0`
- `real_failures = 198`
- `annoyance_marker=true = 146`
- hosts: `mac = 458`, `nixos = 150`, `desk = 1`
- harnesses: `codex = 201`, `kcode = 153`, `cursor = 150`, `jcode = 105`

Caveats that MUST propagate as metadata, not as prose claims of success:

- The reported ~15% overlap is a heuristic replication signal only; it is not a
  certified duplicate rate and not evidence of cross-harness equivalence.
- GitHub reachability, remote existence, and estate-wide liveness are separate
  checks with verdict `UNPROVEN` or `NOT_RUN` unless independently measured.
- A local dataset state never proves a network or remote-host state.

## Verdict vocabulary

The only allowed verdict cells are:

`PASS`, `FAIL`, `NOT_RUN`, `UNKNOWN`, `STALE`, `BLOCKED`, `NOT_APPLICABLE`, `?`,
plus transient `ACTIVE` and `OPEN` for lanes and work items.

A failed read is `UNKNOWN` or `NOT_RUN`. It is never `PASS`. Percentages are not
verdicts and must not be rendered as verdict cells.

## Privacy and evidence rules

- No raw secrets or credential values in events, metrics, traces, or docs.
- No raw home paths in prose; redacted path references use logical labels.
- No network, reachability, or liveness claim derived from local file state.
- `observed_at` and `source_updated_at` are distinct fields and never conflated.
- A failed read records a verdict, not a guessed value.
