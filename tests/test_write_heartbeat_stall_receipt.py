"""Tests for scripts/write_heartbeat_stall_receipt.py pure helpers."""

import hashlib
import json
import pathlib
import subprocess
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import write_heartbeat_stall_receipt as wh  # noqa: E402


def test_sha_matches_hashlib_on_bytes(tmp_path):
    data = b"some bytes here"
    f = tmp_path / "data.bin"
    f.write_bytes(data)
    assert wh.sha(f) == hashlib.sha256(data).hexdigest()


def test_sha_empty_file(tmp_path):
    f = tmp_path / "empty.bin"
    f.write_bytes(b"")
    assert wh.sha(f) == hashlib.sha256(b"").hexdigest()


def test_sha_changes_with_content(tmp_path):
    f = tmp_path / "f.bin"
    f.write_bytes(b"payload")
    before = wh.sha(f)
    f.write_bytes(b"payloae")
    assert wh.sha(f) != before
    f.write_bytes(b"")
    assert wh.sha(f) != before


def test_ledger_events_parses_valid_jsonl(tmp_path):
    lines = [json.dumps({"a": 1}), json.dumps({"b": 2}), json.dumps({"c": 3})]
    f = tmp_path / "ledger.jsonl"
    f.write_text("\n".join(lines) + "\n")
    events = wh.ledger_events(f)
    assert events == [{"a": 1}, {"b": 2}, {"c": 3}]


def test_ledger_events_skips_blank_lines(tmp_path):
    f = tmp_path / "ledger.jsonl"
    f.write_text('{"x": 1}\n\n   \n{"y": 2}\n\n')
    assert wh.ledger_events(f) == [{"x": 1}, {"y": 2}]


def test_ledger_events_skips_undecodable_lines_without_raising(tmp_path):
    f = tmp_path / "ledger.jsonl"
    f.write_text('{"ok": 1}\nnot json at all\n{"also": "ok"}\n{bad json\n')
    assert wh.ledger_events(f) == [{"ok": 1}, {"also": "ok"}]


def test_ledger_events_empty_returns_empty_list(tmp_path):
    f = tmp_path / "empty.jsonl"
    f.write_text("")
    assert wh.ledger_events(f) == []


def test_ledger_events_preserves_order(tmp_path):
    objs = [{"n": i} for i in range(5)]
    f = tmp_path / "ledger.jsonl"
    f.write_text("\n".join(json.dumps(o) for o in objs) + "\n")
    assert wh.ledger_events(f) == objs


def test_importing_module_has_no_side_effect_on_receipt():
    receipt = REPO / "reports/heartbeat-stall-repair-20261027.json"
    assert receipt.exists()
    before = receipt.read_bytes()
    code = (
        "import sys; sys.path.insert(0, %r); "
        "import write_heartbeat_stall_receipt" % str(REPO / "scripts")
    )
    result = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, timeout=120
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout == "", result.stdout
    assert receipt.read_bytes() == before


def test_build_receipt_and_main_callable():
    assert callable(wh.build_receipt)
    assert callable(wh.main)


def test_main_not_invoked_at_import():
    code = (
        "import sys; sys.path.insert(0, %r); "
        "import write_heartbeat_stall_receipt" % str(REPO / "scripts")
    )
    result = subprocess.run(
        [sys.executable, "-c", code], capture_output=True, text=True, timeout=120
    )
    assert result.returncode == 0, result.stderr
    assert "wrote" not in result.stdout
    assert "wrote" not in result.stderr
