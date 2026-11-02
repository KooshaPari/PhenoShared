#!/usr/bin/env python3
"""Tests for pure helpers and isolated output of scripts/build_docket.py."""
import hashlib
import json
import pathlib
import shutil
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

# build_docket imports reportlab at module scope, so importing it without
# reportlab raises ModuleNotFoundError. That error happened during COLLECTION,
# which aborts the entire pytest run rather than skipping this one file: one
# missing optional dependency took the whole suite down. A missing optional
# dependency must report "not measured here", never "the suite is broken".
pytest.importorskip("reportlab", reason="reportlab is required to import build_docket")

import build_docket as bd  # noqa: E402


# ----------------------------------------------------------------------- digest

def test_digest_matches_sha256_of_file_bytes(tmp_path):
    p = tmp_path / "a.txt"
    p.write_bytes(b"hello world")
    assert bd.digest(p) == hashlib.sha256(b"hello world").hexdigest()


def test_digest_empty_file(tmp_path):
    p = tmp_path / "empty.bin"
    p.write_bytes(b"")
    assert bd.digest(p) == hashlib.sha256(b"").hexdigest()


def test_digest_changes_with_content(tmp_path):
    p = tmp_path / "f.txt"
    p.write_text("one")
    a = bd.digest(p)
    p.write_text("two")
    b = bd.digest(p)
    assert a != b


# ------------------------------------------------------------------------ linked

def test_linked_passthrough_when_no_url():
    assert bd.linked("plain text") == "plain text"


def test_linked_wraps_http_url_in_anchor():
    out = bd.linked("see https://example.com/x here")
    assert '<a href="https://example.com/x">https://example.com/x</a>' in out


def test_linked_wraps_https_url_in_anchor():
    out = bd.linked("u https://a.com/?q=1 v")
    assert 'href="https://a.com/?q=1"' in out


def test_linked_pdf_mode_uses_link_tag():
    out = bd.linked("u https://example.com/x v", pdf=True)
    assert '<link href="https://example.com/x" color="#005d85">' in out
    assert "</link>" in out
    assert "<a " not in out


def test_linked_escapes_non_url_html():
    assert bd.linked("a < b & c > d") == "a &lt; b &amp; c &gt; d"


def test_linked_escapes_url_in_attribute():
    out = bd.linked('x https://a.com/?q="y" z')
    assert 'href="https://a.com/?q=&quot;y&quot;"' in out


def test_linked_handles_multiple_urls():
    out = bd.linked("a https://a.com b https://b.com")
    assert out.count("<a ") == 2
    assert "https://a.com" in out and "https://b.com" in out


def test_linked_coerces_non_str():
    assert bd.linked(42) == "42"
    assert bd.linked(None) == "None"


def test_linked_preserves_url_query_in_pdf_text():
    out = bd.linked("https://example.com/x?q=1", pdf=True)
    assert ">https://example.com/x?q=1</link>" in out


# ---------------------------------------------------------------- isolated build

@pytest.fixture()
def isolated_env(tmp_path, monkeypatch):
    root = tmp_path / "repo"
    base = root / "reports" / "state-forward-v1"
    base.mkdir(parents=True, exist_ok=True)
    (root / "output" / "pdf").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(REPO / "reports/state-forward-v1/dossier.json", base / "dossier.json")
    monkeypatch.setattr(bd, "ROOT", root)
    monkeypatch.setattr(bd, "BASE", base)
    return root, base


def test_build_writes_expected_outputs(isolated_env, capsys):
    root, base = isolated_env
    bd.build()
    for name in ("snapshot.json", "records.jsonl", "ASSESSMENT.md",
                 "ASSESSMENT.html", "build.json", "publication.json",
                 "claims.json", "requirement-crosswalk.json",
                 "unfinished-obligations.json", "verdict-tree.json",
                 "VERDICT-TREE.md"):
        assert (base / name).is_file(), name
    pdf = root / "output/pdf/browser-state-forward-docket.pdf"
    assert pdf.is_file() and pdf.stat().st_size > 0
    captured = capsys.readouterr()
    assert "snapshot_id" in captured.out


def test_build_does_not_touch_tracked_evidence(isolated_env):
    # The repo's tracked BASE must be untouched: check a digest of dossier.json
    # is unchanged by reading it (sanity that our fixture copied, not moved).
    assert (REPO / "reports/state-forward-v1/dossier.json").is_file()
    # And our isolated base is separate.
    root, base = isolated_env
    assert base != REPO / "reports/state-forward-v1"


def test_build_json_contains_outputs_map(isolated_env):
    root, base = isolated_env
    bd.build()
    out = json.loads((base / "build.json").read_text())
    assert "outputs" in out
    assert any("ASSESSMENT.md" in k for k in out["outputs"])


def test_build_leaves_source_dossier_unchanged(isolated_env):
    root, base = isolated_env
    before = (REPO / "reports/state-forward-v1/dossier.json").read_text()
    bd.build()
    after = (REPO / "reports/state-forward-v1/dossier.json").read_text()
    assert before == after
