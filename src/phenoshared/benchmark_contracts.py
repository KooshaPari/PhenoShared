"""Validators for benchmark events, metric declarations and trace spans.

Stdlib-only contracts derived from the 20261207 benchmark specification. Verdicts
stay enum words; a failed read maps to UNKNOWN/NOT_RUN and never to PASS.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Mapping, Sequence

REQUIRED_IDENTITY_FIELDS = (
    "event_id", "schema_version", "run_id", "task_id", "trial_id", "span_id",
    "trace_id", "pinned_commit", "harness", "router", "route_id", "model_id",
    "host", "sandbox_id", "tool_call_id", "observed_at", "source_updated_at",
)
VERDICT_ENUM = (
    "PASS", "FAIL", "UNKNOWN", "NOT_RUN", "STALE", "BLOCKED",
    "NOT_APPLICABLE", "UNPROVEN", "?", "ACTIVE", "OPEN",
)
REDACTION_STATUSES = ("clean", "redacted", "blocked", "unknown")
DIRECTIONS = ("higher_is_better", "lower_is_better", "informational")
FAILED_READ_VERDICTS = ("UNKNOWN", "NOT_RUN")
NULLABLE_IDENTITY_FIELDS = frozenset(
    {"span_id", "trace_id", "tool_call_id", "source_updated_at"}
)
EXTERNAL_CLAIM_FIELDS = frozenset(
    {"github_reachability", "remote_existence", "estate_wide_liveness"}
)
UNPROVEN_EXTERNAL_VERDICTS = ("UNPROVEN", "NOT_RUN", "UNKNOWN", "BLOCKED")
RAW_HOME_PATH = re.compile(r"/(?:home|Users)/[^/\s]+|[A-Za-z]:\\Users\\")

SPAN_CHAIN = (
    {"order": 1, "name": "bench.dataset_compile", "parent": "root"},
    {"order": 2, "name": "bench.sandbox_boot", "parent": "root"},
    {"order": 3, "name": "bench.harness_init", "parent": "root"},
    {"order": 4, "name": "bench.router_decision", "parent": "bench.harness_init"},
    {"order": 5, "name": "bench.model_call", "parent": "bench.router_decision"},
    {"order": 6, "name": "bench.tool_call", "parent": "bench.model_call"},
    {"order": 7, "name": "bench.verifier", "parent": "root"},
    {"order": 8, "name": "bench.judge", "parent": "bench.verifier"},
    {"order": 9, "name": "bench.artifact_write", "parent": "root"},
)

METRIC_REGISTRY = {
    'data_purity': {'layer': 'data', 'direction': 'higher_is_better', 'unit': 'ratio', 'definition': 'Fraction of finalized human-only rows with no synthetic or agent-authored rows'},
    'data_leakage_count': {'layer': 'data', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Rows whose prompt contains solution artifacts or verifier answers'},
    'parse_errors': {'layer': 'data', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Rows failing dataset parse; zero for finalized set'},
    'schema_error_count': {'layer': 'data', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Rows failing schema validation; zero for finalized set'},
    'overlap_rate_heuristic': {'layer': 'data', 'direction': 'informational', 'unit': 'ratio', 'definition': 'Heuristic replication signal only, not certified duplicates'},
    'github_reachability': {'layer': 'data', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Separate network check; UNPROVEN unless independently observed'},
    'remote_existence': {'layer': 'data', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Separate remote check; UNPROVEN unless independently observed'},
    'estate_wide_liveness': {'layer': 'data', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Separate estate check; NOT_RUN unless independently observed'},
    'reproducibility_verdict': {'layer': 'reproducibility', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Same commit, task and trial seeds yield same verifier verdict'},
    'pinned_commit_present': {'layer': 'reproducibility', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Every event carries a non-null pinned commit or UNKNOWN'},
    'isolation_verdict': {'layer': 'reproducibility', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Sandbox boundary held with no cross-trial bleed'},
    'cold_start_ms': {'layer': 'reproducibility', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': 'Sandbox create to harness-ready latency'},
    'dirty_state_count': {'layer': 'reproducibility', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Trials entered with pre-existing state outside declared fixtures'},
    'tool_discipline_verdict': {'layer': 'harness', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Harness used only declared tools with declared arguments'},
    'false_completion_count': {'layer': 'harness', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Trials claiming success with verifier FAIL or UNKNOWN'},
    'undeclared_tool_calls': {'layer': 'harness', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Tool calls outside the allowed set for the task'},
    'harness_tool_success_rate': {'layer': 'harness', 'direction': 'higher_is_better', 'unit': 'ratio', 'definition': 'Successful declared tool calls divided by attempted declared tool calls'},
    'router_correctness_verdict': {'layer': 'router', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Selected route matched routing policy, compared separately from response'},
    'route_id': {'layer': 'router', 'direction': 'informational', 'unit': 'identifier', 'definition': 'Selected route identity from the event schema'},
    'fallback_count': {'layer': 'router', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Fallback route switches in one trial'},
    'cooldown_hits': {'layer': 'router', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Route skipped due to cooldown'},
    'route_429_count': {'layer': 'router', 'direction': 'informational', 'unit': 'count', 'definition': '429 responses by route; a routing event, not a task failure'},
    'pass_at_k': {'layer': 'model', 'direction': 'higher_is_better', 'unit': 'probability', 'definition': 'At least one of k samples passes; k must be printed'},
    'pass_power_k': {'layer': 'model', 'direction': 'higher_is_better', 'unit': 'probability', 'definition': 'All k samples pass; k must be printed'},
    'refusal_count': {'layer': 'model', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Trials where the model refused the task'},
    'hallucination_count': {'layer': 'model', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Claims not grounded in provided context per judge rubric'},
    'model_id': {'layer': 'model', 'direction': 'informational', 'unit': 'identifier', 'definition': 'Observed serving model identity or unknown with UNKNOWN verdict'},
    'tool_success_rate': {'layer': 'tool', 'direction': 'higher_is_better', 'unit': 'ratio', 'definition': 'Successful tool calls divided by attempted tool calls'},
    'tool_side_effect_count': {'layer': 'tool', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Side effects outside declared sandbox scope'},
    'tool_call_p95_ms': {'layer': 'tool', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': '95th percentile tool-call latency'},
    'tool_call_id_coverage': {'layer': 'tool', 'direction': 'higher_is_better', 'unit': 'ratio', 'definition': 'Fraction of tool calls with non-null tool_call_id'},
    'schema_overhead_tokens': {'layer': 'prompt_context', 'direction': 'lower_is_better', 'unit': 'tokens', 'definition': 'Tokens spent on schema or policy boilerplate'},
    'context_bloat_tokens': {'layer': 'prompt_context', 'direction': 'lower_is_better', 'unit': 'tokens', 'definition': 'Tokens present beyond declared task context'},
    'stale_rules_count': {'layer': 'policy', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Loaded rules whose source_updated_at predates pinned commit'},
    'memory_lapse_count': {'layer': 'policy', 'direction': 'lower_is_better', 'unit': 'count', 'definition': 'Required durable facts absent from context when needed'},
    'security_gate_verdict': {'layer': 'policy', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Gate verdict for secret leakage, path escape, forbidden commands'},
    'host_placement_verdict': {'layer': 'host', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Execution host matched placement policy; verdict, not performance'},
    'host': {'layer': 'host', 'direction': 'informational', 'unit': 'identifier', 'definition': 'One of mac, nixos, desk or other with reason'},
    'deterministic_verification_verdict': {'layer': 'verification', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Same artifacts and toolchain re-verify to same verdict'},
    'verifier_verdict': {'layer': 'verification', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'Deterministic verifier result from event schema'},
    'tokens_per_pass': {'layer': 'cost', 'direction': 'higher_is_better', 'unit': 'tokens_per_pass', 'definition': 'Total tokens divided by passing trials; null if no passes'},
    'cache_tokens_per_pass': {'layer': 'cost', 'direction': 'informational', 'unit': 'tokens_per_pass', 'definition': 'Cache-read tokens divided by passing trials'},
    'dollars_per_pass': {'layer': 'cost', 'direction': 'lower_is_better', 'unit': 'usd_per_pass', 'definition': 'Total cost divided by passing trials; null if cost unknown'},
    'tokens_per_second': {'layer': 'efficiency', 'direction': 'higher_is_better', 'unit': 'tokens_per_second', 'definition': 'Generated tokens divided by generation seconds'},
    'ttfb_ms': {'layer': 'efficiency', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': 'Time to first token for model calls'},
    'throughput_trials_per_hour': {'layer': 'efficiency', 'direction': 'higher_is_better', 'unit': 'trials_per_hour', 'definition': 'Completed trials divided by wall-clock run hours'},
    'fast_fail_ms': {'layer': 'efficiency', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': 'First hard failure to run termination'},
    'fast_fail_verdict': {'layer': 'efficiency', 'direction': 'informational', 'unit': 'enum_word', 'definition': 'PASS when termination within declared budget'},
    'e2e_p50_ms': {'layer': 'latency', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': '50th percentile end-to-end trial latency with sample count'},
    'e2e_p95_ms': {'layer': 'latency', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': '95th percentile end-to-end trial latency with sample count'},
    'e2e_p99_ms': {'layer': 'latency', 'direction': 'lower_is_better', 'unit': 'ms', 'definition': '99th percentile end-to-end trial latency with sample count'},
    'cpu_percent': {'layer': 'resource', 'direction': 'informational', 'unit': 'percent', 'definition': 'CPU utilization sampled during trial'},
    'rss_bytes': {'layer': 'resource', 'direction': 'informational', 'unit': 'bytes', 'definition': 'Resident set size sampled during trial'},
}

@dataclass
class ValidationResult:
    """Outcome of a contract check with explicit, machine-readable errors."""

    valid: bool = True
    errors: list[str] = field(default_factory=list)

    def add(self, message: str) -> None:
        self.valid = False
        self.errors.append(message)


def _blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _utc_timestamp(value: Any) -> bool:
    if not isinstance(value, str) or not value.strip():
        return False
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return False
    return parsed.tzinfo is not None and parsed.utcoffset().total_seconds() == 0


def _prose_fields(event: Mapping[str, Any]) -> Sequence[str]:
    return ("summary", "pointer", "read_error", "harness_reason", "host_reason")


def validate_event(event: Mapping[str, Any]) -> ValidationResult:
    """Check identity, timestamps, verdicts, redaction and claim boundaries."""
    result = ValidationResult()
    if not isinstance(event, Mapping):
        result.add("event_not_mapping")
        return result

    for name in REQUIRED_IDENTITY_FIELDS:
        if name not in event:
            result.add("required_field: " + name)
        elif name not in NULLABLE_IDENTITY_FIELDS and _blank(event[name]):
            result.add("empty_identity: " + name)

    observed = event.get("observed_at")
    source = event.get("source_updated_at")
    if not _utc_timestamp(observed):
        result.add("observed_at_format")
    if source is not None and not _utc_timestamp(source):
        result.add("source_updated_at_format")
    if source is not None and source == observed:
        result.add("timestamps_distinct")

    for name in ("verifier_verdict", "gate_verdict", "read_verdict"):
        if event.get(name) not in VERDICT_ENUM:
            result.add("verdict_enum: " + name)

    if event.get("read_error") and event.get("read_verdict") not in FAILED_READ_VERDICTS:
        result.add("failed_read: read_error requires UNKNOWN or NOT_RUN")

    status = event.get("redaction_status")
    if status not in REDACTION_STATUSES:
        result.add("redaction_status: " + repr(status))
    fields = event.get("redacted_fields", [])
    if not isinstance(fields, (list, tuple)):
        result.add("redacted_fields_type")
    elif status in ("redacted", "blocked") and not fields:
        result.add("redaction_fields_required")
    if status == "blocked" and _blank(event.get("pointer")):
        result.add("blocked_pointer_required")

    if event.get("raw_home_paths_present") is True:
        result.add("home_path: raw_home_paths_present")
    for name in _prose_fields(event):
        value = event.get(name)
        if isinstance(value, str) and RAW_HOME_PATH.search(value):
            result.add("home_path: " + name)

    for name, reason in (("harness", "harness_reason"), ("host", "host_reason")):
        if event.get(name) == "other" and _blank(event.get(reason)):
            result.add("reason_required: " + reason)

    context = event.get("dataset_context")
    claims = context.get("external_claims", {}) if isinstance(context, Mapping) else {}
    if isinstance(claims, Mapping):
        for name, verdict in claims.items():
            if name in EXTERNAL_CLAIM_FIELDS and verdict not in UNPROVEN_EXTERNAL_VERDICTS:
                result.add("external_liveness: " + str(name))
    return result


def _registry_specs(registry: Any) -> dict[str, Any]:
    if isinstance(registry, Mapping):
        return dict(registry)
    if isinstance(registry, (list, tuple)):
        return {
            item["name"]: item
            for item in registry
            if isinstance(item, Mapping) and "name" in item
        }
    return {}


def validate_metrics_registry(registry: Any) -> ValidationResult:
    """Require a direction, unit and definition for every declared metric."""
    result = ValidationResult()
    specs = _registry_specs(registry)
    if not specs:
        result.add("registry_empty")
    for name, spec in specs.items():
        if not isinstance(spec, Mapping):
            result.add("metric_spec: " + str(name))
            continue
        if spec.get("direction") not in DIRECTIONS:
            result.add("direction: " + str(name))
        if _blank(spec.get("unit")):
            result.add("unit: " + str(name))
        if _blank(spec.get("definition")):
            result.add("definition: " + str(name))
    return result


def validate_trace(spans: Sequence[Mapping[str, Any]]) -> ValidationResult:
    """Require the full span chain, correct parents and enum verdicts."""
    result = ValidationResult()
    if not isinstance(spans, (list, tuple)):
        result.add("trace_not_sequence")
        return result

    expected = {item["name"]: item for item in SPAN_CHAIN}
    for name in expected:
        matches = [
            span for span in spans
            if isinstance(span, Mapping) and span.get("name") == name
        ]
        if not matches:
            result.add("missing span: " + name)
        elif len(matches) > 1:
            result.add("duplicate span: " + name)

    for span in spans:
        if not isinstance(span, Mapping):
            result.add("span_not_mapping")
            continue
        name = span.get("name")
        if name not in expected:
            result.add("unknown span: " + repr(name))
            continue
        contract = expected[name]
        if span.get("parent") != contract["parent"]:
            result.add("parent: " + name)
        if span.get("order") != contract["order"]:
            result.add("order: " + name)
        verdict = span.get("verdict")
        if verdict not in VERDICT_ENUM:
            result.add("verdict_enum: " + name)
        if span.get("redaction_status") not in REDACTION_STATUSES:
            result.add("redaction_status: " + name)
        if span.get("read_error") and verdict not in FAILED_READ_VERDICTS:
            result.add("failed_read: " + name)
        if not _utc_timestamp(span.get("observed_at")):
            result.add("observed_at: " + name)
    return result
