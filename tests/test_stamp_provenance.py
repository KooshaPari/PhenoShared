#!/usr/bin/env python3
"""Tests for scripts/stamp_provenance.py.

Why these exist
---------------
The stamper records which commit a generated artifact was built from. That is a
provenance instrument, and an instrument nobody has seen refuse anything is not
evidence. In particular the value of this tool is entirely in `--verify` going
red when the artifact changes underneath the sidecar; a stamper that always
reports OK is worse than no sidecar at all, because it would launder a stale
artifact into a clean-looking record.

Every test runs against synthetic artifacts in a tmp dir. No real artifact, no
network, no git write. The git calls read the real repo (rev-parse/status are
read-only), which is what makes the recorded sha meaningful.
"""
import importlib.util
import json
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = REPO / "scripts" / "stamp_provenance.py"


def load():
    spec = importlib.util.spec_from_file_location("stamp_provenance", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


mod = load()


@pytest.fixture()
def art(tmp_path, monkeypatch):
    """A synthetic artifact plus a repo root redirected at tmp_path."""
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    p = tmp_path / "art.json"
    p.write_text('{"v":1}\n')
    return p


def test_stamp_writes_sidecar_next_to_artifact(art):
    rec = mod.stamp_one("art.json")
    side = art.with_name("art.json.provenance.json")
    assert side.is_file()
    assert rec["artifact_path"] == "art.json"
    assert json.loads(side.read_text())["artifact_path"] == "art.json"


def test_stamp_records_the_current_head_not_a_guess(art):
    rec = mod.stamp_one("art.json")
    # Compare against an independent git call, not the module's own helper.
    import subprocess
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO).decode().strip()
    assert rec["git_sha"] == head
    assert len(rec["git_sha"]) == 40
    assert rec["git_short"] == head[:7] or rec["git_short"] == head[:8]


def test_stamp_records_the_artifact_bytes_hash(art):
    import hashlib
    rec = mod.stamp_one("art.json")
    assert rec["artifact_sha256"] == hashlib.sha256(art.read_bytes()).hexdigest()


def test_verify_passes_when_artifact_is_unchanged(art):
    mod.stamp_one("art.json")
    ok, msg = mod.verify_one("art.json")
    assert ok, msg
    assert "OK" in msg


def test_verify_detects_a_changed_artifact(art):
    """The whole point: a regenerated artifact must not silently stay green."""
    mod.stamp_one("art.json")
    art.write_text('{"v":2}\n')
    ok, msg = mod.verify_one("art.json")
    assert not ok
    assert "DRIFT" in msg


def test_verify_detects_a_same_size_single_byte_change(art):
    """A size check would miss this; the digest must not."""
    mod.stamp_one("art.json")
    before = art.stat().st_size
    art.write_text('{"v":3}\n')
    assert art.stat().st_size == before, "control invalid: size changed, this would pass for the wrong reason"
    ok, msg = mod.verify_one("art.json")
    assert not ok and "DRIFT" in msg


def test_verify_fails_when_sidecar_is_absent(art):
    ok, msg = mod.verify_one("art.json")
    assert not ok
    assert "no sidecar" in msg


def test_stamp_refuses_a_missing_artifact(tmp_path, monkeypatch):
    monkeypatch.setattr(mod, "ROOT", tmp_path)
    with pytest.raises(FileNotFoundError):
        mod.stamp_one("nope.json")


def test_cli_verify_exit_code_is_nonzero_on_drift(art, monkeypatch, capsys):
    monkeypatch.setattr(mod, "ROOT", art.parent)
    assert mod.stamp_one("art.json")
    art.write_text('{"changed":true}\n')
    rc = mod.main.__wrapped__() if hasattr(mod.main, "__wrapped__") else None
    # main() parses argv, so drive it the way a caller does.
    monkeypatch.setattr(sys, "argv", ["stamp_provenance.py", "--verify", "art.json"])
    rc = mod.main()
    assert rc == 1
    out = capsys.readouterr().out
    assert "DRIFT" in out


def test_cli_verify_exit_code_is_zero_when_clean(art, monkeypatch, capsys):
    monkeypatch.setattr(mod, "ROOT", art.parent)
    mod.stamp_one("art.json")
    monkeypatch.setattr(sys, "argv", ["stamp_provenance.py", "--verify", "art.json"])
    rc = mod.main()
    assert rc == 0
    assert "OK" in capsys.readouterr().out
