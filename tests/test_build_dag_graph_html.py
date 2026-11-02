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


def test_render_is_deterministic_for_the_same_graph(monkeypatch):
    """Same graph in, same page out (modulo the build timestamp).

    This used to call render() twice and compare the results. That asserted
    determinism over LIVE data: build_graph() reads the current herdr
    workspace, so panes appearing or vanishing between the two calls made the
    outputs differ and the test flap. The assertion was about the world, not
    about the renderer.

    Pinning the graph makes it a real test of the substitution: given
    identical nodes and edges, the only thing that may differ is __NOW__.
    """
    import re

    nodes = [{"id": "S1", "kind": "stage", "x": 0, "y": 0, "w": 10, "h": 10,
              "label": "S1", "lines": ["one"], "color": "#000", "state": "UNKNOWN",
              "detail": "d"}]
    edges = [{"from": "S1", "to": "S1", "kind": "flow"}]
    monkeypatch.setattr(bdg, "build_graph",
                        lambda: (nodes, edges, "wZ:p1", [{"pane": "wZ:p1"}]))

    a = bdg.render()
    b = bdg.render()
    strip = lambda s: re.sub(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", "TS", s)
    assert strip(a) == strip(b)
    # And the pinned graph actually reached the output.
    assert "S1" in a
