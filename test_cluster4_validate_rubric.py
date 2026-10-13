"""Synthetic negative controls; no private corpus fixtures."""
import copy
from pathlib import Path
import tempfile
import unittest

from cluster4_validate_rubric import inspect_evidence, inspect_rubric


class NegativeControls(unittest.TestCase):
    def setUp(self):
        self.schema = {"required": ["id", "domain", "title", "status"],
                       "properties": {"id": {"type": "string", "pattern": "^[A-Z]{2}-[0-9]{3}$"},
                                      "domain": {"type": "string"},
                                      "title": {"type": "string", "minLength": 3},
                                      "status": {"enum": ["reference"]}}}
        self.rubric = {"total_criteria": 1,
                       "domains": [{"domain": "demo", "count": 1}],
                       "criteria": [{"id": "AA-001", "domain": "demo",
                                     "title": "Synthetic criterion", "status": "reference"}]}

    def test_clean_control_passes(self):
        self.assertTrue(inspect_rubric(self.rubric, self.schema)["valid"])

    def test_duplicate_ids_fail(self):
        data = copy.deepcopy(self.rubric)
        data["criteria"].append(data["criteria"][0].copy())
        data["total_criteria"] = data["domains"][0]["count"] = 2
        self.assertFalse(inspect_rubric(data, self.schema)["valid"])

    def test_domain_count_drift_fails(self):
        data = copy.deepcopy(self.rubric)
        data["domains"][0]["count"] = 2
        self.assertFalse(inspect_rubric(data, self.schema)["valid"])

    def test_schema_violation_fails(self):
        data = copy.deepcopy(self.rubric)
        data["criteria"][0]["id"] = "invalid"
        self.assertFalse(inspect_rubric(data, self.schema)["valid"])

    def test_evidence_controls(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "evidence.txt").write_text("synthetic evidence")
            index = {"summary": {"total": 1, "resolved": 1,
                                 "by_domain": {"demo": {"resolved": 1}}},
                     "index": [{"id": "AA-001", "resolved_path": "evidence.txt",
                                "resolution": "auto"}]}
            self.assertTrue(inspect_evidence(index, self.rubric, root)["valid"])
            for path in ["missing.txt", ".", "../outside", ""]:
                with self.subTest(path=path):
                    mutated = copy.deepcopy(index)
                    mutated["index"][0]["resolved_path"] = path
                    self.assertFalse(inspect_evidence(mutated, self.rubric, root)["valid"])
            index["index"][0]["resolution"] = "fallback-anchor"
            self.assertFalse(inspect_evidence(index, self.rubric, root)["valid"])

    def test_summary_inconsistency_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "evidence.txt").write_text("synthetic")
            index = {"summary": {"total": 1, "resolved": 1,
                                 "by_domain": {"demo": {"resolved": 0}}},
                     "index": [{"id": "AA-001", "resolved_path": "evidence.txt",
                                "resolution": "auto"}]}
            self.assertFalse(inspect_evidence(index, self.rubric, root)["valid"])


if __name__ == "__main__":
    unittest.main()
