#!/usr/bin/env python3
"""Tests for pure helpers in scripts/build_session_walkthrough_html.py."""
import pathlib, sys
import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import build_session_walkthrough_html as bsw  # noqa: E402


@pytest.fixture(scope="module")
def dossier():
    return bsw.read_json("reports/state-forward-v1/dossier.json")


def test_esc_escapes_html_specials():
    assert bsw.esc("<script>") == "&lt;script&gt;"
    assert bsw.esc("a & b") == "a &amp; b"
    assert bsw.esc('"') == "&quot;"


def test_parse_triples_valid():
    assert bsw.parse_triples("1/2/3") == [1.0, 2.0, 3.0]
    assert bsw.parse_triples("  0.25 / 0.5 / 1  ") == [0.25, 0.5, 1.0]


def test_parse_triples_invalid_returns_none():
    assert bsw.parse_triples("not a triple") is None
    assert bsw.parse_triples("") is None
    assert bsw.parse_triples("1/2") is None


def test_pert_formula():
    mean, sd = bsw.pert(1, 2, 3)
    assert abs(mean - 2.0) < 1e-9
    assert sd > 0


def test_fmt_num_strips_trailing_zeros():
    assert bsw.fmt_num(1.50) == "1.5"
    assert bsw.fmt_num(2.0) == "2"


def test_parse_horizon_table_returns_seven_horizons(dossier):
    horizons = bsw.parse_horizon_table(dossier)
    assert len(horizons) == 7
    labels = [h["label"] for h in horizons]
    assert labels == ["30min", "1hour", "4hours", "24hours", "CVP", "MVP", "Maturefullintent"]


def test_horizon_evidence_returns_seven_entries(dossier):
    hev = bsw.horizon_evidence(dossier)
    assert len(hev) == 7
    assert "30min" in hev


def test_render_timeline_produces_html():
    items = [{"ts": "2026-10-30T12:00:00Z", "kind": "event", "title": "t",
              "state": "CONFIRMED", "detail": "d", "src": "s"}]
    out = bsw.render_timeline(items)
    assert isinstance(out, str) and "tl-row" in out


def test_render_grants_produces_html():
    chain = [{"kind": "grant", "at": "2026-10-30", "nonce": "n", "limit": "1",
              "status": "ok", "text": "t"}]
    out = bsw.render_grants(chain)
    assert isinstance(out, str) and "grant" in out
