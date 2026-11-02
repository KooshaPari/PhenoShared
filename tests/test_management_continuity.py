"""Tests for scripts/write_management_continuity_20261025.py.

The script reads the live WBS2 heartbeat files and writes
``reports/management-continuity-20261025.json``.  It does both at import time, so
importing the *real* module would rewrite the tracked historical receipt with
today's timestamp.  To keep this suite side-effect free we exercise a *copy* of
the script rooted in a temporary directory: the copy still reads the (read-only)
live inputs, but its receipt lands in the temp tree and never in the repository.
"""
import hashlib
import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / "scripts" / "write_management_continuity_20261025.py"
LIVE = Path("/Users/kooshapari/.loop/projects/wbs2-browser-review")
REQUIRED_LIVE = [
    LIVE / "ledger.jsonl",
    LIVE / "prompt.md",
    LIVE / "state.json",
    LIVE / "tick.py",
    LIVE / "stop.sh",
    LIVE / "logs" / "management-continuity-20261017T103912Z.json",
]
PRIOR_RECEIPT = REPO / "reports" / "management-continuity-20261017.json"
REAL_RECEIPT = REPO / "reports" / "management-continuity-20261025.json"
PLIST = Path.home() / "Library" / "LaunchAgents" / "com.kooshapari.wbs2-browser-review-heartbeat.plist"

pytestmark = pytest.mark.skipif(
    not SCRIPT.is_file()
    or not PRIOR_RECEIPT.is_file()
    or not PLIST.is_file()
    or not all(p.is_file() for p in REQUIRED_LIVE),
    reason="required live inputs, prior receipt, or plist missing",
)

if not (
    SCRIPT.is_file()
    and PRIOR_RECEIPT.is_file()
    and PLIST.is_file()
    and all(p.is_file() for p in REQUIRED_LIVE)
):
    pytest.skip("required inputs missing", allow_module_level=True)


@pytest.fixture
def isolated_root(tmp_path):
    scripts = tmp_path / "scripts"
    reports = tmp_path / "reports"
    scripts.mkdir()
    reports.mkdir()
    shutil.copy(SCRIPT, scripts / SCRIPT.name)
    shutil.copy(PRIOR_RECEIPT, reports / "management-continuity-20261017.json")
    return tmp_path


def _real_receipt_bytes():
    return REAL_RECEIPT.read_bytes() if REAL_RECEIPT.is_file() else None


def test_isolated_run_writes_receipt_and_leaves_real_receipt_untouched(isolated_root):
    real_before = _real_receipt_bytes()
    result = subprocess.run(
        [sys.executable, str(isolated_root / "scripts" / SCRIPT.name)],
        capture_output=True,
        text=True,
        timeout=120,
        cwd=str(isolated_root),
    )
    assert result.returncode == 0, result.stderr
    out = isolated_root / "reports" / "management-continuity-20261025.json"
    assert out.is_file(), "receipt was not written"
    data = json.loads(out.read_text())
    assert data["record_id"] == "browser-management-continuity-20261025T0146Z"
    assert data["supersedes"] == "reports/management-continuity-20261017.json"
    assert data["superseded_by"] is None
    assert isinstance(data["ledger_window"]["active_tick_starts_in_window"], int)
    assert data["ledger_window"]["active_tick_starts_in_window"] >= 0
    assert data["not_claimed"], "receipt must list what it does not claim"
    assert any("product completion" in s.lower() for s in data["not_claimed"])
    assert "scheduler_code_unchanged" in data
    assert isinstance(data["scheduler_code_unchanged"]["matches_prior_receipt"], bool)
    real_after = _real_receipt_bytes()
    assert real_after == real_before, "isolated run touched the tracked receipt"


def test_pure_helpers_behave(isolated_root):
    real_before = _real_receipt_bytes()
    spec = importlib.util.spec_from_file_location(
        "management_continuity_iso", isolated_root / "scripts" / SCRIPT.name
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert callable(mod.sha)
    assert callable(mod.utc)
    f = isolated_root / "sample.bin"
    f.write_bytes(b"payload")
    assert mod.sha(f) == hashlib.sha256(b"payload").hexdigest()
    f.write_bytes(b"payloae")
    assert mod.sha(f) != hashlib.sha256(b"payload").hexdigest()
    import datetime
    parsed = mod.utc("2026-01-02T03:04:05+00:00")
    assert parsed == datetime.datetime.fromisoformat("2026-01-02T03:04:05+00:00")
    real_after = _real_receipt_bytes()
    assert real_after == real_before, "importing the isolated copy touched the tracked receipt"


def test_receipt_is_not_product_completion(isolated_root):
    real_before = _real_receipt_bytes()
    subprocess.run(
        [sys.executable, str(isolated_root / "scripts" / SCRIPT.name)],
        check=True,
        capture_output=True,
        text=True,
        timeout=120,
        cwd=str(isolated_root),
    )
    out = isolated_root / "reports" / "management-continuity-20261025.json"
    data = json.loads(out.read_text())
    assert data.get("actions_taken_by_this_receipt", "").startswith("READ ONLY")
    assert data["canonical_docket"]["docket_not_regenerated_by_this_receipt"] is True
    assert real_before == _real_receipt_bytes()

