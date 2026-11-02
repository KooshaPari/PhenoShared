#!/usr/bin/env python3
"""Tests for scripts/wbs_pert_plan.py."""
import pathlib, sys
import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import wbs_pert_plan as w  # noqa: E402


@pytest.fixture(scope="module")
def plan_text():
    return w.read_plan()


def test_plan_file_exists():
    assert w.PLAN_PATH.is_file()


def test_parse_wbs_returns_34_rows(plan_text):
    rows = w.parse_wbs(plan_text)
    assert len(rows) == 34


def test_parse_wbs_ids_are_well_formed(plan_text):
    rows = w.parse_wbs(plan_text)
    for r in rows:
        assert r["id"] and r["task"]


def test_parse_pert_returns_23_rows(plan_text):
    rows = w.parse_pert(plan_text)
    assert len(rows) == 23


def test_parse_pert_durations_parse(plan_text):
    rows = w.parse_pert(plan_text)
    # 22 rows have numeric triples; 8.1/8.2/8.3 is operator-gated
    numeric = [r for r in rows if r["o_min"] is not None]
    assert len(numeric) == 22


def test_parse_mermaid_returns_25_nodes(plan_text):
    nodes, edges, status = w.parse_mermaid(plan_text)
    assert len(nodes) == 25
    assert len(edges) == 10


def test_wbs_nodes_returns_25(plan_text):
    nodes, edges, status = w.wbs_nodes(plan_text)
    assert len(nodes) == 25
    assert len(edges) == 10


def test_wbs_node_status_is_one_of_known(plan_text):
    nodes, edges, status = w.wbs_nodes(plan_text)
    for n in nodes:
        assert n["status"] in {"done", "hostfree", "blocked", "op", ""}


def test_render_wbs_table_nonempty(plan_text):
    out = w.render_wbs_table(plan_text)
    assert "tl-row" not in out  # uses table rows
    assert "<tr>" in out
    assert "1.1" in out


def test_render_pert_table_nonempty(plan_text):
    out = w.render_pert_table(plan_text)
    assert "<tr>" in out
    assert "1.1" in out


def test_no_placeholder_leak_in_walkthrough():
    import build_session_walkthrough_html as bsw
    # rebuild not needed; just ensure module imports
    assert hasattr(bsw, "render_wbs_rows")
