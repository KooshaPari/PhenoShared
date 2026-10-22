"""Tests for scripts/relock_source_lock.py.

The tool exists because an ad-hoc re-pin loop once re-pinned a
LIVE_STATE_EXPECTED_TO_DRIFT entry and inverted the recorded drift count. These
tests pin the guard so that mistake cannot recur: the live-drift class is never
re-pinned, under any invocation.
"""
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).parents[1] / "scripts/relock_source_lock.py"

SPEC = importlib.util.spec_from_file_location("relock_source_lock", SCRIPT)
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)

STALE_STRICT = "a" * 64
STALE_LIVE = "b" * 64


class RelockSourceLockTests(unittest.TestCase):
    """Behavioral tests for the guarded relock tool."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
        self.lock_path = self.root / "reports/state-forward-v1/source-lock.json"
        self.lock_path.parent.mkdir(parents=True)
        self.scripts = self.root / "scripts"
        self.scripts.mkdir()
        shutil.copy(SCRIPT, self.scripts / "relock_source_lock.py")
        self.strict = self.root / "strict.txt"
        self.live = self.root / "live.txt"
        self.strict.write_text("abc")
        self.live.write_text("xyz")
        self.write_lock()

    def write_lock(self):
        lock = {
            "files": [
                {"path": "strict.txt", "sha256": STALE_STRICT, "bytes": 3},
                {
                    "path": "live.txt",
                    "sha256": STALE_LIVE,
                    "bytes": 3,
                    "lock_class": "LIVE_STATE_EXPECTED_TO_DRIFT",
                },
            ]
        }
        self.lock_path.write_text(json.dumps(lock, indent=2) + "\n")

    def read_lock(self):
        return json.loads(self.lock_path.read_text())

    def entry(self, path):
        for item in self.read_lock()["files"]:
            if item["path"] == path:
                return item
        raise AssertionError(f"no lock entry for {path}")

    def run_tool(self, *args):
        return subprocess.run(
            [sys.executable, str(self.scripts / "relock_source_lock.py"), *args],
            capture_output=True,
            text=True,
            cwd=str(self.root),
        )

    def test_refuses_to_repin_live_drift_entry_by_path(self):
        """Naming the live-drift entry directly must be refused."""
        result = self.run_tool("--path", "live.txt")
        self.assertEqual(result.returncode, 2)
        self.assertIn("refused", result.stderr)
        self.assertEqual(self.entry("live.txt")["sha256"], STALE_LIVE)

    def test_broad_repin_excludes_live_drift_entry(self):
        """A broad re-pin must skip the live-drift entry entirely."""
        result = self.run_tool("--all-repinable", "--dry-run")
        self.assertEqual(result.returncode, 0)
        self.assertIn("strict.txt", result.stdout)
        self.assertNotIn("live.txt", result.stdout)

    def test_no_override_flag_exists(self):
        """The guard must be an invariant, not a relaxable default."""
        result = self.run_tool("--path", "live.txt", "--allow-live-drift-refresh")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.entry("live.txt")["sha256"], STALE_LIVE)

    def test_live_drift_digest_survives_every_invocation(self):
        """No invocation may change the live-drift digest."""
        for args in (
            ("--path", "live.txt"),
            ("--all-repinable", "--dry-run"),
            ("--all-repinable",),
        ):
            with self.subTest(args=args):
                self.run_tool(*args)
                self.assertEqual(self.entry("live.txt")["sha256"], STALE_LIVE)

    def test_repins_a_strict_entry_to_its_current_digest(self):
        """A strict entry that changed on disk is re-pinned."""
        result = self.run_tool("--path", "strict.txt")
        self.assertEqual(result.returncode, 0)
        updated = self.entry("strict.txt")
        self.assertNotEqual(updated["sha256"], STALE_STRICT)
        self.assertEqual(updated["bytes"], 3)
        self.assertEqual(
            updated["sha256"], module.sha(self.strict)
        )

    def test_unknown_path_is_a_usage_error(self):
        """An unknown path is rejected without writing."""
        before = self.lock_path.read_bytes()
        result = self.run_tool("--path", "nope.txt")
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.lock_path.read_bytes(), before)

    def test_missing_file_on_disk_exits_three(self):
        """A pinned path that is absent on disk is a distinct failure."""
        self.strict.unlink()
        result = self.run_tool("--path", "strict.txt")
        self.assertEqual(result.returncode, 3)

    def test_requires_a_selection(self):
        """Invoking with no selection is a usage error."""
        result = self.run_tool()
        self.assertEqual(result.returncode, 2)

    def test_path_and_all_repinable_are_mutually_exclusive(self):
        """The two selection modes cannot be combined."""
        result = self.run_tool("--path", "strict.txt", "--all-repinable")
        self.assertEqual(result.returncode, 2)

    def test_dry_run_writes_nothing(self):
        """A dry run reports without touching the lock."""
        before = self.lock_path.read_bytes()
        result = self.run_tool("--path", "strict.txt", "--dry-run")
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.lock_path.read_bytes(), before)
        self.assertEqual(self.entry("strict.txt")["sha256"], STALE_STRICT)

    def test_no_op_write_is_byte_identical(self):
        """Re-pinning an already-correct entry must not perturb the bytes."""
        lock = self.read_lock()
        for item in lock["files"]:
            if item["path"] == "strict.txt":
                item["sha256"] = module.sha(self.strict)
                item["bytes"] = self.strict.stat().st_size
        self.lock_path.write_text(json.dumps(lock, indent=2) + "\n")
        before = self.lock_path.read_bytes()
        result = self.run_tool("--path", "strict.txt")
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.lock_path.read_bytes(), before)

    # ---------------------------------------------------------------- --add

    def test_add_registers_a_new_entry_with_the_on_disk_digest(self):
        """--add pins the file's actual bytes rather than a copied digest."""
        new_file = self.root / "receipt.json"
        new_file.write_text('{"ok": true}')
        result = self.run_tool(
            "--add", "receipt.json",
            "--lock-class", "OBSERVED_EVIDENCE_RECEIPT",
            "--lock-note", "why it is pinned",
        )
        self.assertEqual(result.returncode, 0)
        entry = self.entry("receipt.json")
        self.assertEqual(entry["sha256"], module.sha(new_file))
        self.assertEqual(entry["bytes"], new_file.stat().st_size)
        self.assertEqual(entry["lock_class"], "OBSERVED_EVIDENCE_RECEIPT")
        self.assertEqual(entry["lock_note"], "why it is pinned")

    def test_add_refuses_to_introduce_the_live_drift_class(self):
        """A live-drift class records observed drift; it cannot be invented."""
        new_file = self.root / "receipt.json"
        new_file.write_text("x")
        result = self.run_tool(
            "--add", "receipt.json",
            "--lock-class", "LIVE_STATE_EXPECTED_TO_DRIFT",
            "--lock-note", "nope",
        )
        self.assertEqual(result.returncode, 2)
        with self.assertRaises(AssertionError):
            self.entry("receipt.json")

    def test_add_refuses_a_path_that_is_already_locked(self):
        """A locked path is re-pinned, not duplicated."""
        result = self.run_tool(
            "--add", "strict.txt",
            "--lock-class", "STRICT",
            "--lock-note", "nope",
        )
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.entry("strict.txt")["sha256"], STALE_STRICT)

    def test_add_requires_a_lock_note(self):
        """Every entry must state why it is pinned."""
        result = self.run_tool(
            "--add", "new.txt",
            "--lock-class", "STRICT",
        )
        self.assertNotEqual(result.returncode, 0)

    def test_add_dry_run_writes_nothing(self):
        """A dry run reports the addition without touching the lock."""
        before = self.lock_path.read_bytes()
        new_file = self.root / "receipt.json"
        new_file.write_text("x")
        result = self.run_tool(
            "--add", "receipt.json",
            "--lock-class", "STRICT",
            "--lock-note", "n",
            "--dry-run",
        )
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.lock_path.read_bytes(), before)

    def test_add_cannot_be_combined_with_a_repin_selection(self):
        """--add and the re-pin selections are mutually exclusive."""
        result = self.run_tool(
            "--add", "receipt.json",
            "--lock-class", "STRICT",
            "--lock-note", "n",
            "--all-repinable",
        )
        self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()
