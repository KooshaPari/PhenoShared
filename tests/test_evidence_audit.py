import importlib.util
import json
from pathlib import Path
import tempfile
import subprocess
import sys
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location("evidence_audit", Path(__file__).parents[1] / "tools/evidence_audit.py")
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)


class EvidenceAuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve() / "bundle"
        self.root.mkdir()
        self.data = {
            "reservation.json": {"actual_cli_invocations": 1, "limit": 1, "consumed": True, "cli_returncode": 1},
            "remote-files/outcome.json": {"attach_dispatched": True, "passed": False, "result": {"returncode": 1}, "cleanup_confirmed": True},
            "remote-files/cleanup.json": {"confirmed": True, "errors": [], "stop_returncode": 0, "service": {"MainPID": "0", "ActiveState": "failed"}},
        }
        self.save()

    def save(self):
        hashes = {}
        for name, value in self.data.items():
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(value))
            hashes[name] = module.digest(path)
        (self.root / "RESULT-HASHES.json").write_text(json.dumps(hashes))

    def result(self):
        return module.audit(self.root)

    def test_failed_attach_and_cleanup_are_separate(self):
        result = self.result()
        self.assertEqual(result["disposition"], "ATTACH_FAILED")
        self.assertEqual(result["cleanup"], "RECORDED_CONFIRMED")
        self.assertEqual(result["integrity"], "MATCHED_LOCAL_MANIFEST")
        self.assertIn("No source/binary equivalence", result["limitations"][1])

    def test_unrelated_records_are_unknown(self):
        self.data = {"irrelevant.json": {"passed": True}}
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_malformed_required_record_is_unknown(self):
        self.data["reservation.json"] = []
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_tampering_is_unknown(self):
        (self.root / "reservation.json").write_text("{}")
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_missing_required_record_is_unknown(self):
        del self.data["remote-files/outcome.json"]
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_reservation_success_contradicts_failed_cli(self):
        self.data["reservation.json"]["result"] = "attach_passed"
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_success_claim_with_failure_is_unknown(self):
        self.data["remote-files/outcome.json"]["passed"] = True
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_zero_invocations_does_not_mean_exit_zero(self):
        self.data["reservation.json"].update(actual_cli_invocations=0, cli_returncode=0)
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_no_invocation_is_not_browser_pass(self):
        self.data["reservation.json"].update(actual_cli_invocations=0, cli_returncode=None)
        self.data["remote-files/outcome.json"].update(attach_dispatched=False, result=None)
        self.save()
        self.assertEqual(self.result()["disposition"], "NOT_INVOKED")

    def test_exit_zero_alone_is_unqualified(self):
        self.data["reservation.json"]["cli_returncode"] = 0
        self.data["remote-files/outcome.json"].update(result={"returncode": 0}, passed=True, binding={"anything": True})
        self.save()
        self.assertEqual(self.result()["disposition"], "UNQUALIFIED_SUCCESS_EXIT")

    def test_boolean_limit_is_not_one_attempt(self):
        self.data["reservation.json"]["limit"] = True
        self.save()
        result = self.result()
        self.assertEqual(result["disposition"], "UNKNOWN")
        self.assertEqual(result["integrity"], "MATCHED_LOCAL_MANIFEST")

    def test_cleanup_uncertainty_invalidates_disposition(self):
        self.data["remote-files/cleanup.json"]["service"]["MainPID"] = "42"
        self.save()
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_manifest_path_escape_rejected(self):
        (self.root / "RESULT-HASHES.json").write_text(json.dumps({"../escape": "0" * 64}))
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_symlink_rejected_even_if_digest_matches(self):
        victim = self.root / "reservation.json"
        other = self.root.parent / "outside.json"
        victim.rename(other)
        victim.symlink_to(other)
        self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_cli_failure_exit_and_saved_report(self):
        target = self.root.parent / "cli-report.json"
        proc = subprocess.run([sys.executable, SPEC.origin, str(self.root), "--output", str(target)], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        self.assertEqual(json.loads(target.read_text())["disposition"], "ATTACH_FAILED")

    def test_cli_refuses_output_inside_source_bundle(self):
        target = self.root / "reservation.json"
        before = target.read_bytes()
        proc = subprocess.run([sys.executable, SPEC.origin, str(self.root), "--output", str(target)], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 2)
        self.assertEqual(target.read_bytes(), before)

    def test_main_reports_failure_and_unknown(self):
        target = self.root.parent / "main.json"
        with patch.object(sys, "argv", [SPEC.origin, str(self.root), "--output", str(target)]), patch("builtins.print"):
            self.assertEqual(module.main(), 1)
            self.data["remote-files/cleanup.json"]["errors"] = ["stop failed"]
            self.save()
            self.assertEqual(module.main(), 2)

    def test_manifest_non_object_and_invalid_digest_rejected(self):
        for manifest in ([], {"reservation.json": "bad"}, {"/etc/passwd": "0" * 64}):
            (self.root / "RESULT-HASHES.json").write_text(json.dumps(manifest))
            self.assertEqual(self.result()["disposition"], "UNKNOWN")

    def test_cli_rejects_in_bundle_symlink_to_outside_without_mutation(self):
        outside = self.root.parent / "sentinel.json"
        outside.write_text("sentinel")
        link = self.root / "report.json"
        link.symlink_to(outside)
        before = sorted(str(p.relative_to(self.root)) for p in self.root.rglob("*"))
        proc = subprocess.run([sys.executable, SPEC.origin, str(self.root), "--output", str(link)], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 2)
        self.assertTrue(link.is_symlink())
        self.assertEqual(outside.read_text(), "sentinel")
        self.assertEqual(before, sorted(str(p.relative_to(self.root)) for p in self.root.rglob("*")))

    def test_cli_rejects_symlink_output_parent(self):
        alias = self.root.parent / "alias"
        real = self.root.parent / "real"
        real.mkdir()
        alias.symlink_to(real, target_is_directory=True)
        proc = subprocess.run([sys.executable, SPEC.origin, str(self.root), "--output", str(alias / "report.json")], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 2)
        self.assertFalse((real / "report.json").exists())

    def test_durable_output_roundtrip(self):
        target = self.root.parent / "output.json"
        module.write_atomic(target, self.result())
        self.assertEqual(json.loads(target.read_text())["schema"], "browser-evidence-audit/v1")
        self.assertFalse(list(target.parent.glob(".evidence-audit-*")))


if __name__ == "__main__":
    unittest.main()
