"""RED TDD contracts for the benchmark stack (events, metrics, traces).

Stdlib unittest only. Implementation modules are discovered defensively so a
missing module or symbol fails as an explicit assertion naming the contract,
never as a collection-time ImportError or a syntax error.
"""

import copy
import importlib
import json
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
FIXTURES = HERE / "fixtures"

MODULE_CANDIDATES = (
    "phenoshared.benchmark_contracts",
    "src.phenoshared.benchmark_contracts",
    "benchmark_contracts",
)

REQUIRED_FIELDS = (
    "event_id", "schema_version", "run_id", "task_id", "trial_id", "span_id",
    "trace_id", "pinned_commit", "harness", "router", "route_id", "model_id",
    "host", "sandbox_id", "tool_call_id", "observed_at", "source_updated_at",
)
ALLOWED_VERDICTS = (
    "PASS", "FAIL", "UNKNOWN", "NOT_RUN", "STALE", "BLOCKED",
    "NOT_APPLICABLE", "UNPROVEN", "?", "ACTIVE", "OPEN",
)
DIRECTIONS = ("higher_is_better", "lower_is_better", "informational")


def load_fixture(name):
    with (FIXTURES / name).open(encoding="utf-8") as handle:
        return json.load(handle)


def find_module():
    for name in MODULE_CANDIDATES:
        try:
            return importlib.import_module(name)
        except ImportError:
            continue
    return None


def require(testcase, *symbols):
    module = find_module()
    testcase.assertIsNotNone(
        module,
        "expected benchmark contract implementation missing; tried: "
        + ", ".join(MODULE_CANDIDATES),
    )
    found = []
    for symbol in symbols:
        value = getattr(module, symbol, None)
        testcase.assertIsNotNone(value, "missing implementation symbol: " + symbol)
        found.append(value)
    return found


def is_valid(result):
    return bool(getattr(result, "valid", False)) and not getattr(result, "errors", [])


def error_text(result):
    return " ".join(str(item) for item in getattr(result, "errors", []))


def normalize_registry(registry):
    if isinstance(registry, dict):
        return dict(registry)
    return {entry["name"]: entry for entry in registry}


class FixtureIntegrityTests(unittest.TestCase):
    def test_event_fixture_declares_all_contract_fields(self):
        fixture = load_fixture("benchmark_slice1_events.json")
        missing = set(REQUIRED_FIELDS) - set(fixture["required_identity_fields"])
        self.assertEqual(set(), missing, "fixture dropped required identity fields")
        for word in ALLOWED_VERDICTS:
            self.assertIn(word, fixture["verdict_enum"])
        self.assertEqual(
            {"clean", "redacted", "blocked", "unknown"},
            set(fixture["redaction_statuses"]),
        )
        self.assertEqual(set(DIRECTIONS), set(fixture["directions"]))
        self.assertGreaterEqual(len(fixture["cases"]), 12)

    def test_metric_and_span_fixtures_exist(self):
        metrics = load_fixture("benchmark_metric_dictionary.json")
        spans = load_fixture("benchmark_span_chain.json")
        self.assertGreater(len(metrics["metrics"]), 40)
        self.assertEqual(9, len(spans["expected_chain"]))


class EventContractTests(unittest.TestCase):
    def setUp(self):
        self.fixture = load_fixture("benchmark_slice1_events.json")
        self.cases = {case["name"]: case for case in self.fixture["cases"]}

    def _check_case(self, name):
        (validate_event,) = require(self, "validate_event")
        case = self.cases[name]
        result = validate_event(dict(case["event"]))
        token = case.get("expect_error_token")
        if case["expect_valid"]:
            self.assertTrue(
                is_valid(result),
                name + ": expected valid, got " + error_text(result),
            )
        else:
            self.assertFalse(is_valid(result), name + ": expected invalid")
            if token:
                self.assertIn(token, error_text(result), name + ": missing " + token)
        return result

    def test_implementation_declares_required_identity_fields(self):
        (declared,) = require(self, "REQUIRED_IDENTITY_FIELDS")
        self.assertEqual(set(self.fixture["required_identity_fields"]), set(declared))

    def test_implementation_declares_verdict_and_redaction_enums(self):
        verdicts, statuses = require(self, "VERDICT_ENUM", "REDACTION_STATUSES")
        self.assertTrue(set(self.fixture["verdict_enum"]) <= set(verdicts))
        self.assertEqual(set(self.fixture["redaction_statuses"]), set(statuses))

    def test_valid_event_with_all_required_fields(self):
        self._check_case("valid_event")

    def test_missing_required_fields_are_rejected(self):
        self._check_case("missing_required_identity_fields")

    def test_empty_string_identity_is_rejected(self):
        self._check_case("empty_string_identity_is_invalid")

    def test_observed_at_is_not_source_updated_at(self):
        self._check_case("observed_at_is_not_source_updated_at")

    def test_unknown_and_not_run_are_valid_read_verdicts(self):
        self._check_case("unknown_and_not_run_are_valid_read_verdicts")

    def test_failed_read_never_passes(self):
        self._check_case("failed_read_never_passes")

    def test_verdict_must_be_enum_word(self):
        self._check_case("verdict_must_be_enum_word")

    def test_redaction_status_is_required(self):
        self._check_case("redaction_status_required")

    def test_redacted_fields_hold_names_not_values(self):
        self._check_case("redacted_fields_hold_names_not_values")

    def test_blocked_redaction_carries_pointer_only(self):
        self._check_case("blocked_redaction_carries_pointer_only")

    def test_raw_home_path_in_prose_is_invalid(self):
        self._check_case("raw_home_path_in_prose_is_invalid")

    def test_external_liveness_not_inferred_from_local_read(self):
        self._check_case("external_liveness_not_inferred_from_local_read")


class MetricContractTests(unittest.TestCase):
    def setUp(self):
        self.fixture = load_fixture("benchmark_metric_dictionary.json")

    def test_every_declared_metric_has_direction_and_unit(self):
        (registry,) = require(self, "METRIC_REGISTRY")
        actual = normalize_registry(registry)
        for metric in self.fixture["metrics"]:
            name = metric["name"]
            self.assertIn(name, actual, "metric not declared: " + name)
            spec = actual[name] or {}
            self.assertIn(
                spec.get("direction"), self.fixture["directions"],
                name + ": bad or missing direction",
            )
            self.assertTrue(
                str(spec.get("unit") or "").strip(), name + ": missing unit",
            )

    def test_perf_metrics_declared_with_units(self):
        (registry,) = require(self, "METRIC_REGISTRY")
        actual = normalize_registry(registry)
        for name in self.fixture["perf_metric_names"]:
            self.assertIn(name, actual, "perf metric not declared: " + name)
            self.assertTrue(
                str((actual[name] or {}).get("unit") or "").strip(),
                name + ": perf metric missing unit",
            )

    def test_registry_validation_rejects_missing_direction_or_unit(self):
        (validate_metrics,) = require(self, "validate_metrics_registry")
        good = {
            metric["name"]: {
                "direction": metric["direction"],
                "unit": metric["unit"],
                "definition": metric["definition"],
            }
            for metric in self.fixture["metrics"]
        }
        self.assertTrue(is_valid(validate_metrics(good)), "complete registry must pass")
        without_unit = copy.deepcopy(good)
        del without_unit["data_purity"]["unit"]
        result = validate_metrics(without_unit)
        self.assertFalse(is_valid(result), "missing unit must fail")
        self.assertIn("unit", error_text(result))
        without_direction = copy.deepcopy(good)
        del without_direction["ttfb_ms"]["direction"]
        result = validate_metrics(without_direction)
        self.assertFalse(is_valid(result), "missing direction must fail")
        self.assertIn("direction", error_text(result))


class SpanContractTests(unittest.TestCase):
    def setUp(self):
        self.fixture = load_fixture("benchmark_span_chain.json")
        self.chain = self.fixture["expected_chain"]

    def _spans(self):
        return [
            {
                "name": item["name"],
                "parent": item["parent"],
                "order": item["order"],
                "span_id": "span-" + str(item["order"]),
                "trace_id": "trace-1",
                "verdict": "PASS",
                "redaction_status": "clean",
                "observed_at": "2026-12-07T18:00:00Z",
                "source_updated_at": None,
            }
            for item in self.chain
        ]

    def test_implementation_declares_full_span_chain(self):
        (declared,) = require(self, "SPAN_CHAIN")
        actual = [
            item if isinstance(item, str) else item.get("name") for item in declared
        ]
        self.assertEqual([item["name"] for item in self.chain], actual)

    def test_complete_trace_is_valid(self):
        (validate_trace,) = require(self, "validate_trace")
        result = validate_trace(self._spans())
        self.assertTrue(is_valid(result), "complete trace must pass: " + error_text(result))

    def test_missing_span_marks_trace_incomplete(self):
        (validate_trace,) = require(self, "validate_trace")
        spans = self._spans()
        del spans[4]
        result = validate_trace(spans)
        self.assertFalse(is_valid(result), "missing span must fail")
        self.assertIn("span", error_text(result))

    def test_parent_links_must_match_contract(self):
        (validate_trace,) = require(self, "validate_trace")
        spans = self._spans()
        spans[3]["parent"] = "root"
        result = validate_trace(spans)
        self.assertFalse(is_valid(result), "wrong parent must fail")
        self.assertIn("parent", error_text(result))

    def test_failed_read_span_never_passes(self):
        (validate_trace,) = require(self, "validate_trace")
        spans = self._spans()
        verifier = next(item for item in spans if item["name"] == "bench.verifier")
        verifier["verdict"] = "PASS"
        verifier["read_error"] = "source artifact unreadable"
        result = validate_trace(spans)
        self.assertFalse(is_valid(result), "failed read cannot PASS")
        self.assertIn("failed_read", error_text(result))
        verifier["verdict"] = "UNKNOWN"
        result = validate_trace(spans)
        self.assertTrue(is_valid(result), "failed read must map to UNKNOWN: " + error_text(result))

    def test_spans_use_enum_verdicts_and_redaction_status(self):
        (validate_trace,) = require(self, "validate_trace")
        spans = self._spans()
        spans[1]["verdict"] = "85%"
        result = validate_trace(spans)
        self.assertFalse(is_valid(result), "percentage is not a verdict")
        spans[1]["verdict"] = "PASS"
        spans[1]["redaction_status"] = None
        result = validate_trace(spans)
        self.assertFalse(is_valid(result), "redaction status required on every span")


if __name__ == "__main__":
    unittest.main()
