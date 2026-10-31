#!/usr/bin/env python3
"""Tests for scripts/dag_graph_model.py.

Why these exist
---------------
This module builds the walkthrough's graph from the dossier. Two of its functions
are the only thing standing between "the dossier records X" and "the picture
claims X", and the failure mode is inventing a verdict the dossier never
recorded. That is the exact overstatement this audit exists to prevent, so it
gets tests rather than trust.

The load-bearing assertions here are negative:

  * `stage_state` must return UNKNOWN for every input except the one wording the
    dossier itself uses ('OBSERVED PASS'). It must never synthesise GATED,
    ACTIVE, DONE or BLOCKED out of a stage description.
  * `parse_horizons` must not add a state key. The dossier's forecast_components
    carry no per-horizon state, so no state may be presented as if derived.

Additionally several tests pin behaviour that a careless edit would silently
change: separator-line filtering, whitespace normalisation, string coercion and
the NOT_RECORDED default for estimate class.
"""
import importlib.util
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import dag_graph_model as m  # noqa: E402  (import-safe: verified, no side effects)


# ------------------------------------------------------------------ stage_state

def test_observed_pass_is_reported():
    assert m.stage_state("stage 3: OBSERVED PASS on the form task") == "PASS (observed)"


def test_observed_pass_is_case_sensitive_on_the_dossier_wording():
    """The dossier writes it upper-case; lower-case is not the dossier speaking."""
    assert m.stage_state("observed pass") == "UNKNOWN"


def test_plain_text_is_unknown():
    assert m.stage_state("Package first allowed task candidate") == "UNKNOWN"


def test_empty_text_is_unknown():
    assert m.stage_state("") == "UNKNOWN"


@pytest.mark.parametrize("invented", [
    "GATED", "ACTIVE", "DONE", "BLOCKED", "IN PROGRESS", "READY",
    "stage is complete", "stage is blocked on the host",
])
def test_stage_state_never_invents_a_verdict(invented):
    """The whole point: a description is not a state."""
    got = m.stage_state(invented)
    assert got == "UNKNOWN", f"{invented!r} produced {got!r} - the parser invented a verdict"


def test_partial_phrase_does_not_trigger_pass():
    assert m.stage_state("OBSERVED") == "UNKNOWN"
    assert m.stage_state("PASS") == "UNKNOWN"


# ------------------------------------------------------------- parse_forward_dag

def test_dag_skips_separator_lines():
    dossier = {"sections": [{"id": "12", "diagram": "alpha\n |\nv\nbeta\n"}]}
    assert m.parse_forward_dag(dossier) == ["alpha", "beta"]


def test_dag_skips_lines_made_only_of_pipes_and_v():
    dossier = {"sections": [{"id": "12", "diagram": "a\n| | v v\nb\n"}]}
    assert m.parse_forward_dag(dossier) == ["a", "b"]


def test_dag_normalises_internal_whitespace():
    dossier = {"sections": [{"id": "12", "diagram": "a    b\t\tc\n"}]}
    assert m.parse_forward_dag(dossier) == ["a b c"]


def test_dag_skips_blank_lines():
    dossier = {"sections": [{"id": "12", "diagram": "\n\na\n\n\nb\n\n"}]}
    assert m.parse_forward_dag(dossier) == ["a", "b"]


def test_dag_returns_empty_when_section_12_absent():
    dossier = {"sections": [{"id": "11", "diagram": "a\n"}]}
    assert m.parse_forward_dag(dossier) == []


def test_dag_returns_empty_when_diagram_missing():
    dossier = {"sections": [{"id": "12"}]}
    assert m.parse_forward_dag(dossier) == []


def test_dag_first_matching_section_wins():
    dossier = {"sections": [
        {"id": "12", "diagram": "first\n"},
        {"id": "12", "diagram": "second\n"},
    ]}
    assert m.parse_forward_dag(dossier) == ["first"]


# ---------------------------------------------------------------- parse_horizons

def test_horizons_read_the_horizon_name():
    dossier = {"forecast_components": [{"horizon": "4hours", "outcome": "x"}]}
    h = m.parse_horizons(dossier)
    assert len(h) == 1
    assert h[0]["key"] == "4hours"
    assert h[0]["label"] == "4hours"


def test_horizons_skip_entries_without_a_horizon():
    dossier = {"forecast_components": [
        {"outcome": "orphan"},
        {"horizon": "  "},
        {"horizon": "CVP", "outcome": "real"},
    ]}
    assert [x["key"] for x in m.parse_horizons(dossier)] == ["CVP"]


def test_horizons_do_not_invent_a_state_field():
    """forecast_components record no state. Presenting one would be fabricated."""
    dossier = {"forecast_components": [{"horizon": "4hours", "outcome": "x"}]}
    h = m.parse_horizons(dossier)[0]
    for forbidden in ("state", "status", "verdict", "gated", "active"):
        assert forbidden not in h, f"parser invented a {forbidden!r} field"


def test_horizons_default_estimate_class_when_absent():
    dossier = {"forecast_components": [{"horizon": "CVP"}]}
    assert m.parse_horizons(dossier)[0]["eclass"] == "NOT_RECORDED"


def test_horizons_preserve_a_recorded_estimate_class():
    dossier = {"forecast_components": [{"horizon": "CVP", "estimate_class": "P75"}]}
    assert m.parse_horizons(dossier)[0]["eclass"] == "P75"


def test_horizons_coerce_non_strings_to_string():
    dossier = {"forecast_components": [
        {"horizon": "CVP", "elapsed_critical_path": 3, "human_review": None}]}
    h = m.parse_horizons(dossier)[0]
    assert h["elapsed"] == "3"
    # None must become the empty string, not the text "None".
    assert h["review"] == ""


def test_horizons_tolerate_missing_list():
    assert m.parse_horizons({}) == []
    assert m.parse_horizons({"forecast_components": None}) == []


# -------------------------------------------------------------------------- wrap

def test_wrap_respects_width():
    text = "the quick brown fox jumps over the lazy dog"
    for line in m.wrap(text, 12):
        assert len(line) <= 12, line


def test_wrap_preserves_all_words_in_order():
    text = "alpha beta gamma delta"
    assert " ".join(m.wrap(text, 8)).split() == text.split()


def test_wrap_keeps_an_overlong_single_word_intact():
    """A word longer than the width must not be silently dropped."""
    out = m.wrap("supercalifragilistic", 5)
    assert out == ["supercalifragilistic"]


def test_wrap_empty_returns_empty_list():
    assert m.wrap("", 10) == []


def test_wrap_whitespace_only_returns_empty_list():
    assert m.wrap("   \n\t ", 10) == []


# ------------------------------------------------------------------- real dossier

def test_real_dossier_parses_to_seven_horizons():
    """Guard the integration contract, not just the unit behaviour."""
    dossier = m.read_json("reports/state-forward-v1/dossier.json")
    assert len(m.parse_horizons(dossier)) == 7
    assert len(m.parse_forward_dag(dossier)) == 7


def test_real_dossier_horizons_carry_no_state():
    dossier = m.read_json("reports/state-forward-v1/dossier.json")
    for h in m.parse_horizons(dossier):
        assert "state" not in h and "status" not in h
