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

# ------------------------------------------------- pane map discrepancy note

def _matrix(panes, area=None):
    return {"panes": panes, "area": area or {"x": 0, "y": 0, "width": 120, "height": 40},
            "error": None}

def _pane(pid, x, y, w=60, h=20, label="lbl", cwd="/tmp", title="t"):
    return {"pane": pid, "x": x, "y": y, "w": w, "h": h, "label": label,
            "title": title, "cwd": cwd, "status": "idle", "agent": "jcode",
            "mine": False, "attributed": False}

def test_render_matrix_renders_the_scale_and_the_pane_rows():
    m = _matrix([_pane("wZ:p1", 0, 0), _pane("wZ:p2", 60, 0)])
    out = bsw.render_matrix(m, "wZ:p1")
    assert 'class="scale"' in out
    assert out.count('class="sp') >= 2
    assert "wZ:p1" in out and "wZ:p2" in out

def test_render_matrix_states_the_derived_sheet_shape():
    m = _matrix([_pane("wZ:p1", 0, 0), _pane("wZ:p2", 60, 0)])
    out = bsw.render_matrix(m, "wZ:p1")
    assert "derived sheet" in out
    assert "2x1" in out

def test_missing_attributed_pane_is_surfaced_not_hidden():
    """The attributed pane absent from the live workspace must be stated.

    Otherwise the reader sees a pane map with no PROBABLE cell and no
    explanation, and assumes the attribution was simply rendered elsewhere.
    """
    m = _matrix([_pane("wZ:p1", 0, 0)])
    out = bsw.render_matrix(m, "wZ:p1")
    assert "Three readings of" in out
    assert "not present in the live workspace" in out
    assert bsw.ATTRIBUTED_PANE in out

def test_present_attributed_pane_is_marked_probable():
    m = _matrix([_pane("wZ:p1", 0, 0), _pane(bsw.ATTRIBUTED_PANE, 60, 0)])
    out = bsw.render_matrix(m, "wZ:p1")
    assert "PROBABLE" in out
    assert "not present in the live workspace" not in out

def test_unreadable_workspace_yields_an_explicit_empty_state():
    out = bsw.render_matrix({"error": "layout not found", "panes": [], "area": None}, "wZ:p1")
    assert "could not be read at build time" in out
    assert "layout not found" in out
    assert "deliberately left empty" in out
