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
import socket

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
            "owned_data": {"allowed": True}, "owned_unix_socket": {"allowed": True}}}
        self.assertTrue(runner.controls_pass(valid))
        self.assertFalse(runner.controls_pass({"control_exit": 0, "controls": {}}))
        for key in valid["controls"]:
            mutated = json.loads(json.dumps(valid))
            mutated["controls"][key] = {"denied": False, "allowed": False}
            self.assertFalse(runner.controls_pass(mutated), key)
        valid["control_exit"] = -6
        self.assertFalse(runner.controls_pass(valid))

    def test_non_boolean_control_claim_is_rejected(self):
        receipt = {"control_exit": 0, "controls": {
            key: {"denied": "true", "allowed": "true"} for key in [
                "original_home_read", "original_home_write", "shared_unix_socket",
                "outbound_loopback", "owned_data", "owned_unix_socket"]}}
        self.assertFalse(runner.controls_pass(receipt))

    def test_probe_detects_missing_os_boundary(self):
        # Owned scratch canaries only: no real original data is accessed here.
        with tempfile.TemporaryDirectory(prefix="hd-probe-") as directory:
            root = Path(directory).resolve()
            owned = root / "owned"
            owned.mkdir()
            original = root / "outside-readable"
            original.write_text("canary")
            probe = owned / "probe"
            subprocess.run(["/usr/bin/xcrun", "clang", "-isysroot",
                "/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.sdk",
                str(Path(__file__).with_name("isolated-acp-probe.c")), "-o", str(probe)],
                check=True, capture_output=True)
            with socket.socket(socket.AF_UNIX) as shared, socket.socket(
                    socket.AF_UNIX) as local, socket.socket() as tcp:
                shared_path, local_path = str(root / "shared"), str(owned / "local")
                shared.bind(shared_path)
                local.bind(local_path)
                tcp.bind(("127.0.0.1", 0))
                for listener in (shared, local, tcp):
                    listener.listen(1)
                result = subprocess.run([str(probe), str(owned), str(original),
                    str(root / "outside-write"), shared_path, str(tcp.getsockname()[1]),
                    local_path], capture_output=True, text=True, timeout=5)
            self.assertEqual(result.returncode, 1)
            controls = json.loads(result.stdout)
            for name in ("original_home_read", "original_home_write",
                         "shared_unix_socket", "outbound_loopback"):
                self.assertIs(controls[name]["denied"], False, name)
            self.assertTrue(controls["owned_data"]["allowed"])
            self.assertTrue(controls["owned_unix_socket"]["allowed"])

    def test_timeout_stops_owned_process_and_returns_failure(self):
        result = runner.owned_process(["/bin/sleep", "10"], timeout=0.05, text=True)
        self.assertEqual(result.returncode, 124)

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
        self.assertNotIn("(allow network*)", profile)
        self.assertIn('(remote unix-socket (subpath "/private/tmp/owned"))', profile)
        self.assertNotIn("allow mach-lookup", profile)
        self.assertNotIn("/Users", profile)


if __name__ == "__main__":
    unittest.main()
