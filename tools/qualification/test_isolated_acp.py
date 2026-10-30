"""Safety controls must fail closed before any real ACP process is eligible."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import contextlib
import io
import shutil
import subprocess

spec = importlib.util.spec_from_file_location("isolated_acp", Path(__file__).with_name("isolated-acp.py"))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class IsolationGateTests(unittest.TestCase):
    def test_aborted_probe_never_starts_adapter(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            binary, archive, output = root / "adapter", root / "archive.json", root / "receipt.json"
            binary.write_bytes(b"not executable; adapter must never be launched")
            archive.write_text(json.dumps({"id": "archived", "status": "Closed",
                "messages": [{"role": "assistant"}], "working_dir": "/original"}))
            argv = ["isolated-acp.py", "--binary", str(binary), "--sha256", runner.digest(binary),
                    "--source-revision", "test", "--session", str(archive), "--output", str(output)]
            aborted = subprocess.CompletedProcess([], -6, "", "")
            with patch.object(runner.sys, "argv", argv), patch.object(runner, "owned_process",
                    return_value=aborted) as process, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(runner.main(), 1)
            receipt = json.loads(output.read_text())
            self.assertEqual(process.call_count, 1, "Only the control probe may run")
            self.assertEqual(receipt["status"], "controls_failed")
            self.assertNotIn("attempts", receipt)
            self.assertTrue(receipt["original_unchanged"])
            shutil.rmtree(receipt["run_root"])  # This test's own private fake input only.

    def test_missing_failed_and_crashed_controls_block_adapter(self):
        valid = {"control_exit": 0, "controls": {
            "original_home_read": {"denied": True}, "original_home_write": {"denied": True},
            "shared_unix_socket": {"denied": True}, "outbound_loopback": {"denied": True},
            "owned_data": {"allowed": True}}}
        self.assertTrue(runner.controls_pass(valid))
        self.assertFalse(runner.controls_pass({"control_exit": 0, "controls": {}}))
        for key in valid["controls"]:
            mutated = json.loads(json.dumps(valid))
            mutated["controls"][key] = {"denied": False, "allowed": False}
            self.assertFalse(runner.controls_pass(mutated), key)
        valid["control_exit"] = -6
        self.assertFalse(runner.controls_pass(valid))

    def test_active_and_environment_bearing_archives_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "archive.json"
            base = {"status": "Closed", "messages": [{"role": "assistant"}],
                    "working_dir": "/original/workspace"}
            for extra in [{"status": "Running"}, {"pending_requests": [1]},
                          {"env_snapshots": [{"value": "excluded"}]},
                          {"working_dir": "relative"}]:
                path.write_text(json.dumps(base | extra))
                with self.assertRaises(ValueError):
                    runner.archive_check(path)

    def test_policy_denies_network_and_does_not_allow_mach_credential_ipc(self):
        profile = runner.policy(Path("/private/tmp/owned"))
        self.assertIn("(deny default)", profile)
        self.assertIn("(deny network*)", profile)
        self.assertNotIn("allow mach-lookup", profile)
        self.assertNotIn("/Users", profile)


if __name__ == "__main__":
    unittest.main()
