#!/usr/bin/env python3
"""Smoke tests for scripts/build_dag_graph_html.py::render()."""
import pathlib, sys
import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import build_dag_graph_html as bdg  # noqa: E402


def test_render_returns_nonempty_string():
    out = bdg.render()
    assert isinstance(out, str) and len(out) > 1000


def test_render_substitutes_all_placeholders():
    out = bdg.render()
    for token in ("__W__", "__H__", "__NOW__", "__NODES_JSON__", "__EDGES_JSON__"):
        assert token not in out, f"placeholder {token} leaked into rendered output"


def test_render_contains_svg_and_nodes():
    out = bdg.render()
    assert "<svg" in out
    assert "dag" in out


def test_render_is_deterministic_up_to_timestamp():
    a = bdg.render()
    b = bdg.render()
    # timestamp differs by second; strip it
    import re
    a2 = re.sub(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", "TS", a)
    b2 = re.sub(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", "TS", b)
    assert a2 == b2
