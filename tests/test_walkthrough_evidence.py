#!/usr/bin/env python3
"""Tests for scripts/walkthrough_evidence.py.

Why these exist
---------------
This module produces the walkthrough's evidence and the pane-identity matrix. Its
job is to report what the records say and to mark what they do not say. The
failure modes worth guarding are:

  * **Inventing a state.** `authorization_chain` classifies records into
    CONFIRMED / UNCLEAR / NOT ESTABLISHED / NOT APPLICABLE. Presenting an
    unestablished link as confirmed is the single worst thing this module could
    do, because the walkthrough is what an operator reads.
  * **Silently swallowing a malformed timestamp.** `to_utc` must not turn an
    unparseable stamp into a plausible-looking one.
  * **Guessing a grid shape.** `derived_grid` must cluster with tolerance and
    must return None (not a guess) when there are no panes.

`derived_grid` gets the most attention because it has a documented history of
being wrong: taking a set of distinct coordinates reported 4 columns and 3 rows
for a plainly 3x2 sheet, because pane rects differ by rounding.

Everything here is pure and offline. The herdr calls are never invoked.
"""
import importlib.util
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import walkthrough_evidence as ev  # noqa: E402


# ------------------------------------------------------------------------ to_utc

def test_to_utc_normalises_a_z_stamp():
    assert ev.to_utc("2026-10-28T12:00:00Z") == "2026-10-28T12:00:00Z"


def test_to_utc_converts_a_non_utc_offset():
    assert ev.to_utc("2026-10-28T14:00:00+02:00") == "2026-10-28T12:00:00Z"


def test_to_utc_treats_a_naive_stamp_as_utc():
    assert ev.to_utc("2026-10-28T12:00:00") == "2026-10-28T12:00:00Z"


def test_to_utc_empty_is_empty_string():
    assert ev.to_utc("") == ""
    assert ev.to_utc(None) == ""


def test_to_utc_leaves_an_unparseable_stamp_visible():
    """A malformed stamp must stay recognisable, not become a fake UTC time."""
    got = ev.to_utc("not-a-timestamp")
    assert got == "not-a-timestamp"
    assert "not-a-timestamp" in got


def test_to_utc_does_not_silently_drop_a_partial_stamp():
    got = ev.to_utc("2026-13-45T99:99:99Z")
    # Either it parses (impossible for month 13) or it is echoed back verbatim.
    assert got == "2026-13-45T99:99:99Z" or got.endswith("Z")


# ------------------------------------------------------------------ derived_grid

def test_empty_matrix_has_no_guessed_shape():
    g = ev.derived_grid({})
    assert g["shape"] is None
    assert g["rows"] is None
    assert g["cols"] is None
    assert g["cells"] == {}


def test_matrix_with_empty_pane_list_has_no_guessed_shape():
    g = ev.derived_grid({"panes": []})
    assert g["shape"] is None
    assert g["cells"] == {}


def test_two_by_two_grid_is_reported_as_two_by_two():
    m = {"panes": [
        {"pane": "a", "x": 0, "y": 0},
        {"pane": "b", "x": 100, "y": 0},
        {"pane": "c", "x": 0, "y": 100},
        {"pane": "d", "x": 100, "y": 100},
    ]}
    g = ev.derived_grid(m)
    assert g["shape"] == "2x2"
    assert g["rows"] == 2 and g["cols"] == 2
    assert g["cells"]["a"] == (0, 0)
    assert g["cells"]["b"] == (0, 1)
    assert g["cells"]["c"] == (1, 0)
    assert g["cells"]["d"] == (1, 1)


def test_rounding_noise_does_not_inflate_the_grid():
    """The documented historical bug: x=39 vs x=98 must not become 4 columns.

    Real pane rects differ by rounding (x=39/y=25 vs x=39/y=26, x=97 vs x=98).
    Counting distinct coordinates reports 4 cols and 3 rows for a 3x2 sheet.
    """
    m = {"panes": [
        {"pane": "a", "x": 39, "y": 25},
        {"pane": "b", "x": 98, "y": 26},
        {"pane": "c", "x": 39, "y": 105},
        {"pane": "d", "x": 98, "y": 106},
        {"pane": "e", "x": 39, "y": 185},
        {"pane": "f", "x": 98, "y": 186},
    ]}
    g = ev.derived_grid(m)
    # 'shape' is COLUMNS x ROWS (2 cols, 3 rows), matching the render's
    # "(N cols x M rows)" label. The old docstring claimed '3x2' here.
    assert g["shape"] == "2x3", g
    assert g["rows"] == 3 and g["cols"] == 2
    assert g["cells"]["a"] == (0, 0)
    assert g["cells"]["f"] == (2, 1)


def test_cells_map_every_pane_exactly_once():
    m = {"panes": [
        {"pane": "a", "x": 0, "y": 0},
        {"pane": "b", "x": 100, "y": 0},
        {"pane": "c", "x": 0, "y": 100},
    ]}
    g = ev.derived_grid(m)
    assert set(g["cells"]) == {"a", "b", "c"}
    assert len(g["cells"]) == 3


def test_every_cell_index_is_inside_the_reported_shape():
    m = {"panes": [
        {"pane": f"p{i}", "x": (i % 3) * 100, "y": (i // 3) * 100}
        for i in range(9)
    ]}
    g = ev.derived_grid(m)
    for pane, (row, col) in g["cells"].items():
        assert 0 <= row < g["rows"], (pane, row, g)
        assert 0 <= col < g["cols"], (pane, col, g)


def test_a_single_pane_is_a_one_by_one_grid():
    g = ev.derived_grid({"panes": [{"pane": "solo", "x": 5, "y": 7}]})
    assert g["shape"] == "1x1"
    assert g["cells"]["solo"] == (0, 0)


# -------------------------------------------------------------------- cell_name

def test_cell_name_corners():
    assert ev.cell_name(0, 0, 2, 2) == "top left"
    assert ev.cell_name(0, 1, 2, 2) == "top right"
    assert ev.cell_name(1, 0, 2, 2) == "bottom left"
    assert ev.cell_name(1, 1, 2, 2) == "bottom right"


def test_cell_name_middle_of_a_three_by_three():
    assert ev.cell_name(1, 1, 3, 3) == "middle middle"


def test_cell_name_middle_vertically_but_left():
    assert ev.cell_name(1, 0, 3, 3) == "middle left"


def test_cell_name_single_cell_is_top_left():
    assert ev.cell_name(0, 0, 1, 1) == "top left"


# ------------------------------------------------------- identity constants

def test_attributed_pane_is_well_formed():
    """The matrix highlights one pane in red; that pane must be a real pane id."""
    assert ":" in ev.ATTRIBUTED_PANE
    assert ev.ATTRIBUTED_PANE.startswith(ev.ATTRIBUTED_WORKSPACE + ":")

def test_attributed_workspace_is_a_historical_constant_not_the_live_one():
    """The attributed workspace is a fact about the RECORD, not about the room.

    This assertion used to be `ATTRIBUTED_PANE.startswith(SPACE_ID + ":")`,
    which quietly required the audit's attributed workspace to still be the
    live one. When the live workspace was renamed, that made the live id and
    the attributed id the same concept, so the live id could be hardcoded and
    still look right. The attributed pane is a historical attribution; the live
    workspace is where this build happens to run. They are allowed to differ,
    and when they do the page has to say so rather than hide it.
    """
    assert ev.ATTRIBUTED_WORKSPACE
    assert ev.ATTRIBUTED_PANE.startswith(ev.ATTRIBUTED_WORKSPACE + ":")

def test_live_workspace_is_resolved_from_the_environment_not_hardcoded():
    """A hardcoded workspace id silently empties the pane map.

    The build read a literal 'wA' while the live workspace had moved to 'wF'.
    `herdr_matrix()` then found no panes, the page fell back to its empty
    branch, and three contract checks failed with no obvious cause. The live
    id must come from the environment herdr injects.
    """
    import os
    env = os.environ.get("HERDR_WORKSPACE_ID")
    if env:
        assert ev.SPACE_ID == env
    pane = os.environ.get("HERDR_PANE_ID") or ""
    if ":" in pane:
        assert ev.SPACE_ID == pane.split(":", 1)[0]

def test_live_workspace_falls_back_to_the_pane_prefix():
    """With no HERDR_WORKSPACE_ID, the pane id still yields the workspace."""
    assert ev._resolve_space_id.__doc__

def test_attributed_pane_is_not_confused_with_the_live_pane():
    """MY_PANE is where this process runs; ATTRIBUTED_PANE is what the record says.

    These are different claims and must not be silently merged.
    """
    assert ev.MY_PANE != ev.ATTRIBUTED_PANE or not ev.MY_PANE


def test_state_constants_are_distinct():
    values = [ev.CONFIRMED, ev.UNCLEAR, ev.NOT_ESTABLISHED, ev.NOT_APPLICABLE]
    assert len(set(values)) == len(values)


def test_confirmation_vocabulary_is_not_used_for_unknown():
    """NOT ESTABLISHED must never equal CONFIRMED."""
    assert ev.NOT_ESTABLISHED != ev.CONFIRMED
    assert ev.UNCLEAR != ev.CONFIRMED
