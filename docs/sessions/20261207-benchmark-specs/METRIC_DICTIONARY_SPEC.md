# Metric Dictionary Specification

Normative definitions for benchmark metrics. A metric is only usable when its
source read succeeded; failed reads produce `UNKNOWN` or `NOT_RUN`, never `PASS`.
Percentages may be reported as aggregate statistics, but never as verdict cells in
the Cockpit renderer (see `EVENT_SCHEMA_SPEC.md` for verdict vocabulary).

## 1. Data layer

| Metric | Definition | Verdict source |
|---|---|---|
| `data_purity` | Fraction of task rows from finalized human-only source with no synthetic or agent-authored rows | Dataset compile read |
| `data_leakage_count` | Count of task rows whose prompt contains solution artifacts or verifier answers | Leakage scan |
| `parse_errors` | Count of rows failing dataset parse; must be 0 for the finalized set | Parse read |
| `schema_error_count` | Count of rows failing schema validation; must be 0 for the finalized set | Schema read |
| `overlap_rate_heuristic` | ~15% signal for the finalized human-only set; replication heuristic only, not certified duplicates | Heuristic scan; always caveat |

Dataset facts for this spec: `n=609`, `parse_errors=0`, `schema_error_count=0`,
`real_failures=198`, `annoyance_marker_true=146`, hosts `mac=458/nixos=150/desk=1`,
harnesses `codex=201/kcode=153/cursor=150/jcode=105`.

GitHub reachability, remote existence, and estate-wide liveness are separate
metrics with `UNPROVEN`/`NOT_RUN` unless independently observed. Never derive them
from the dataset counts.

## 2. Reproducibility and isolation

| Metric | Definition |
|---|---|
| `reproducibility_verdict` | Same pinned commit + task + trial seeds produce the same verifier verdict |
| `pinned_commit_present` | Every event carries a non-null pinned commit or `UNKNOWN` verdict |
| `isolation_verdict` | Sandbox boundary held; no cross-trial state bleed detected |
| `cold_start_ms` | Time from sandbox create to harness-ready state |
| `dirty_state_count` | Count of trials entered with pre-existing state outside declared fixtures |

A reproducibility check that cannot be run is `NOT_RUN`, not a pass.

## 3. Harness layer

| Metric | Definition |
|---|---|
| `tool_discipline_verdict` | Harness used only declared tools with declared arguments |
| `false_completion_count` | Trials claiming success where verifier verdict is `FAIL` or `UNKNOWN` |
| `undeclared_tool_calls` | Count of tool calls outside the allowed set for the task |
| `harness_tool_success_rate` | Successful declared tool calls divided by attempted declared tool calls |

Harness names in the finalized set: `codex`, `kcode`, `cursor`, `jcode`.

## 4. Router layer

| Metric | Definition |
|---|---|
| `router_correctness_verdict` | Selected `route_id` matched the routing policy for that task/trial |
| `route_id` | Selected route identity from the event schema |
| `fallback_count` | Number of fallback route switches in one trial |
| `cooldown_hits` | Number of times a route was skipped due to cooldown |
| `route_429_count` | Count of 429 responses by route; a 429 is a routing event, not a task failure |

Router correctness is not inferred from a successful model response; it is a
separate policy comparison.

## 5. Model layer

| Metric | Definition |
|---|---|
| `pass_at_k` | Probability at least one of k samples passes the verifier; k must be printed |
| `pass_power_k` | Probability all k samples pass the verifier; k must be printed |
| `refusal_count` | Count of trials where the model refused the task |
| `hallucination_count` | Count of claims not grounded in provided context, per judge rubric |
| `model_id` | Observed serving model identity, or `unknown` with `UNKNOWN` verdict |

Judge outputs carry verdicts; a judge that failed to run is `NOT_RUN`.

## 6. Tool layer

| Metric | Definition |
|---|---|
| `tool_success_rate` | Successful tool calls divided by attempted tool calls |
| `tool_side_effect_count` | Count of side effects outside declared sandbox scope |
| `tool_call_p95_ms` | 95th percentile tool-call latency |
| `tool_call_id_coverage` | Fraction of tool calls with a non-null `tool_call_id` |

## 7. Prompt context and policy layers

| Metric | Definition |
|---|---|
| `schema_overhead_tokens` | Tokens spent on schema/policy boilerplate versus task payload |
| `context_bloat_tokens` | Tokens present beyond declared task context |
| `stale_rules_count` | Count of loaded rules whose source update predates the pinned commit |
| `memory_lapse_count` | Count of required durable facts absent from an agent's context when needed |
| `security_gate_verdict` | Gate verdict for secret leakage, path escape, forbidden commands |

Stale rules are measured from `source_updated_at`, not `observed_at`.

## 8. Host and deterministic verification

| Metric | Definition |
|---|---|
| `host_placement_verdict` | Execution host matched the placement policy for that task |
| `host` | One of `mac`, `nixos`, `desk`, or other with reason |
| `deterministic_verification_verdict` | Same artifacts re-verified with the same toolchain produce the same verdict |
| `verifier_verdict` | Deterministic verifier result from the event schema |

Host placement is a policy verdict, not a performance measurement.

## 9. Cost and efficiency

| Metric | Definition |
|---|---|
| `tokens_per_pass` | Total tokens divided by passing trials; null if no passes |
| `cache_tokens_per_pass` | Cache-read tokens divided by passing trials |
| `dollars_per_pass` | Total cost divided by passing trials; null if cost source unknown |
| `tokens_per_second` | Generated tokens divided by generation seconds |
| `ttfb_ms` | Time to first token for model calls |
| `throughput_trials_per_hour` | Completed trials divided by wall-clock run hours |
| `fast_fail_ms` | Time from first hard failure to run termination |
| `fast_fail_verdict` | PASS when termination happened within the declared budget |

Cost must never be back-computed from a guessed price; keep `UNKNOWN`.

## 10. End-to-end latency and resource metrics

| Metric | Definition |
|---|---|
| `e2e_p50_ms` | 50th percentile end-to-end trial latency |
| `e2e_p95_ms` | 95th percentile end-to-end trial latency |
| `e2e_p99_ms` | 99th percentile end-to-end trial latency |
| `cpu_percent` | CPU utilization sampled during the trial |
| `rss_bytes` | Resident set size sampled during the trial |

Percentiles are statistics with explicit sample counts; they are not verdict cells.

## 11. Aggregation and fact table

The DuckDB/Parquet fact table has one row per `event_id` with dimensions
`run_id`, `task_id`, `trial_id`, `pinned_commit`, `harness`, `router`, `route_id`,
`model_id`, `host`, `sandbox_id`, and verdict columns. Measurements are joined to
the trace via `trace_id`/`span_id`. A null metric remains null; an unknown verdict
remains an enum word. Do not coalesce unknown into zero or pass.

## 12. Cockpit rendering

Cockpit cells use explicit enum verdict words with measured `(n/N)` denominators.
Percentages are derived statistics only and never replace the verdict word. A
glyph alone is not a verdict.
