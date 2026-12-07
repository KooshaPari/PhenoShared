# Trace Contract Specification

Normative span map for one task x trial. This contract defines how Harbor,
Langfuse/OpenTelemetry, Prometheus/Tempo/Loki, DuckDB/Parquet, and the control
plane join on the same identities. It is a contract, not a claim that instrumentation
is deployed.

## 1. Trial identity

One trace equals one `(run_id, task_id, trial_id)`. The root span carries every
identity field from `EVENT_SCHEMA_SPEC.md`: `pinned_commit`, `harness`, `router`,
`route_id`, `model_id`, `host`, `sandbox_id`, and redaction status.

Span naming convention: `bench.<stage>` with stage from the table below. Child
spans carry a `tool_call_id` when the stage is a tool call.

## 2. Required spans

| Order | Span | Parent | Emitted by | Required attributes |
|---|---|---|---|---|
| 1 | `bench.dataset_compile` | root | Harbor | dataset id, `n`, parse errors, schema errors, `observed_at`, `source_updated_at` |
| 2 | `bench.sandbox_boot` | root | Harbor | `sandbox_id`, `host`, cold-start latency, isolation verdict |
| 3 | `bench.harness_init` | root | Harness adapter | `harness`, pinned commit, dirty-state count |
| 4 | `bench.router_decision` | `bench.harness_init` | Router | `router`, `route_id`, correctness verdict, fallback count, cooldown hits |
| 5 | `bench.model_call` | `bench.router_decision` | Harness | `model_id`, tokens in/out/cached, `ttfb_ms`, `cost_usd`, redaction status |
| 6 | `bench.tool_call` | `bench.model_call` | Harness | `tool_call_id`, tool name, success verdict, side-effect verdict, latency |
| 7 | `bench.verifier` | root | Verifier | `verifier_verdict`, deterministic verification verdict, read verdict |
| 8 | `bench.judge` | `bench.verifier` | Judge | refusal count, hallucination count, judge verdict |
| 9 | `bench.artifact_write` | root | Harbor | artifact pointer, `pinned_commit`, redaction status, `observed_at` |

A stage that could not run is still emitted as a span with status `NOT_RUN` or
`UNKNOWN`; it is not silently omitted. Omission breaks the trial's completeness
check and makes the trial verdict `UNKNOWN`.

## 3. Span state and verdict rules

- Span status enum: `PASS`, `FAIL`, `UNKNOWN`, `NOT_RUN`, `STALE`, `BLOCKED`,
  `NOT_APPLICABLE`, `UNPROVEN`, `?`; transient `ACTIVE`/`OPEN` only for lanes.
- A failed read of an upstream artifact yields `UNKNOWN` or `NOT_RUN`, never `PASS`.
- `UNPROVEN` is required for GitHub reachability, remote existence, and
  estate-wide liveness when those claims are copied into a span.
- No span may derive a network or host-liveness verdict from local dataset state.
- `observed_at` records when the span emitter observed the fact;
  `source_updated_at` records the upstream artifact's own timestamp. They are
  never copied into each other.

## 4. Redaction boundary

Spans and their logs must not contain raw secrets, tokens, keys, passwords, or
credential file contents. Prose fields must not contain raw home paths; use logical
labels such as `<repo>` or `<work-root>`. If a payload cannot be redacted safely,
emit `redaction_status=blocked` with a pointer and verdict instead of content.

## 5. Sink joins

| Sink | Join key | Rule |
|---|---|---|
| Langfuse | `trace_id` + `span_id` | One observation per span; same verdict enum |
| OpenTelemetry | W3C `trace_id` | Root span carries trial identity; child spans inherit |
| Tempo | `trace_id` | Span tree reproduces the order in section 2 |
| Prometheus | labels from span attributes | Numeric metrics only; verdicts stay enum labels |
| Loki | `trace_id` + `span_id` | Structured JSON logs with redaction enforced |
| DuckDB/Parquet | `trace_id` | Fact row joins to trace; nulls preserved |

## 6. Control plane

Dagrun and HC are the named control-plane surfaces. Pier-like behavior is
conditional and is NOT defined here: if a Pier is introduced later, its adapter
must map to the same `run_id`/`task_id`/`trial_id` identities and the same verdict
enum. No control-plane span may upgrade a failed read to `PASS`.

## 7. Cockpit output contract

The Cockpit renderer consumes aggregated spans, not raw logs. Every cell carries
an explicit verdict word from the enum and a measured `(n/N)` denominator. A
bare glyph is never a verdict. Percentages are derived statistics only and never
replace the verdict word. A failed read maps to `UNKNOWN` or `NOT_RUN`.

## 8. Dataset context on the root span

The root span includes the finalized human-only dataset context:

```json
{
  "dataset_id": "human-only-20261207",
  "n": 609,
  "parse_errors": 0,
  "schema_error_count": 0,
  "real_failures": 198,
  "annoyance_marker_true": 146,
  "hosts": {"mac": 458, "nixos": 150, "desk": 1},
  "harnesses": {"codex": 201, "kcode": 153, "cursor": 150, "jcode": 105},
  "overlap_caveat": "heuristic replication only",
  "external_claims": {
    "github_reachability": "UNPROVEN",
    "remote_existence": "UNPROVEN",
    "estate_wide_liveness": "NOT_RUN"
  }
}
```

The ~15% overlap is heuristic replication only, not a certified duplicate rate.
External claims remain verdicts and are never inferred from local file reads.

## 9. Completeness gate

A trial trace is complete only if all nine required spans are present with valid
identities, timestamps, verdicts, and redaction status. Missing spans mark the
trial `UNKNOWN`; a failed read marks only that stage `UNKNOWN`/`NOT_RUN` and never
`PASS`.
