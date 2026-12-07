# Event Schema Specification

Normative for events emitted by Harbor, observed by Langfuse/OpenTelemetry, and
exported to DuckDB/Parquet. This is a schema contract, not a claim that a collector
is deployed.

## 1. Coordinates and timestamps

Every event must carry these identity fields; empty strings are invalid, use
`null` plus a verdict of `UNKNOWN` or `NOT_RUN`.

| Field | Type | Meaning |
|---|---|---|
| `event_id` | string ULID/UUID | Unique event identity |
| `schema_version` | semver string | Version of this schema |
| `run_id` | string | One benchmark run invocation |
| `task_id` | string | Stable dataset task identity |
| `trial_id` | string | One task x trial execution |
| `span_id` | string? | Link to trace span, see TRACE_CONTRACT_SPEC |
| `trace_id` | string? | W3C trace id |
| `pinned_commit` | string | Immutable source commit under test |
| `harness` | enum | `codex`, `kcode`, `cursor`, `jcode`, or `other` with reason |
| `router` | string | Router implementation id; `none` if bypassed |
| `route_id` | string | Selected route id; `none` if bypassed |
| `model_id` | string | Model that served the call; `unknown` if not observed |
| `host` | enum | `mac`, `nixos`, `desk`, or `other` with reason |
| `sandbox_id` | string | Sandbox instance id |
| `tool_call_id` | string? | Tool call identity; null for non-tool events |
| `observed_at` | RFC3339 UTC | When the emitting process observed the fact |
| `source_updated_at` | RFC3339 UTC? | Upstream artifact's own last-modified time, if read |

`observed_at` and `source_updated_at` are NEVER interchangeable. `observed_at`
answers "when did we look"; `source_updated_at` answers "when did the source say
it changed". A missing source timestamp stays null; do not substitute `observed_at`.

## 2. Verdict fields

Verdict enum: `PASS`, `FAIL`, `UNKNOWN`, `NOT_RUN`, `STALE`, `BLOCKED`,
`NOT_APPLICABLE`, `UNPROVEN`, `?`, plus transient `ACTIVE`/`OPEN` for lanes.

| Field | Meaning |
|---|---|
| `verifier_verdict` | Deterministic verifier result |
| `gate_verdict` | Security/policy gate result |
| `read_verdict` | Result of the source read itself |

Rules:

- A failed read is `UNKNOWN` or `NOT_RUN`, never `PASS`.
- `UNPROVEN` is used for claims not established by the read at hand, for example
  GitHub reachability, remote existence, or estate-wide liveness.
- A local dataset state cannot produce `PASS` for a remote/network verdict.
- Verdicts are enum words; never percentages and never a bare glyph.

## 3. Cost, tokens, latency

| Field | Type | Notes |
|---|---|---|
| `cost_usd` | decimal string | Null/unknown if no pricing source; never guessed |
| `cost_currency` | string | `USD` by default |
| `tokens_in` | integer? | Input tokens if reported |
| `tokens_out` | integer? | Output tokens if reported |
| `tokens_cached` | integer? | Cache-read tokens if reported |
| `latency_ms` | integer? | Wall time of the observed operation |
| `ttfb_ms` | integer? | First-token latency for model calls |
| `tokens_per_second` | float? | Derived, only when both tokens and duration observed |

Nulls carry `UNKNOWN` for the relevant metric; zero is only used for a measured zero.

## 4. Redaction and safety

| Field | Type | Meaning |
|---|---|---|
| `redaction_status` | enum | `clean`, `redacted`, `blocked`, `unknown` |
| `redacted_fields` | string[] | Field names that were redacted, never their values |
| `raw_home_paths_present` | boolean | Must be false in emitted prose fields |

Rules:

- Never emit raw secrets, tokens, keys, passwords, or credential file contents.
- Never emit raw home paths in prose; use logical labels such as `<repo>` or
  `<work-root>`.
- If a payload cannot be safely redacted, set `redaction_status=blocked` and
  emit a pointer plus verdict instead of content.
- No event may assert network or host liveness from local state alone.

## 5. Dataset context block

Dataset-derived events must include a `dataset_context` object:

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

The overlap figure is heuristic replication only, not a certified duplicate rate.
External claims are copied as verdicts, not inferred from these counts.

## 6. Sink mapping

| Sink | Mapping |
|---|---|
| Langfuse | One observation per event with matching `trace_id`/`span_id` |
| OpenTelemetry | Event becomes a span event or log record with same ids |
| Prometheus | Numeric fields become labeled metrics; verdicts stay enum labels |
| Tempo | `trace_id` joins spans; never re-derive verdicts from timings |
| Loki | Structured JSON logs; redaction enforced before emit |
| DuckDB/Parquet | Flattened fact table keyed by `event_id`; preserve nulls and verdicts |

## 7. Validation gate

An event is valid only if:

1. All required identity fields are present or explicitly null with a verdict.
2. `observed_at` is UTC RFC3339 and is not copied into `source_updated_at`.
3. Verdicts use the enum; failed reads are `UNKNOWN`/`NOT_RUN`.
4. `redaction_status` is set and no raw secret or home path appears in prose.
5. No external liveness claim is derived from local dataset state.
