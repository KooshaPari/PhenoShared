#!/usr/bin/env python3
"""Tests for scripts/build_docket_cockpit.py.

Why these exist
---------------
`render_cockpit(dossier, base)` is the only function in the module and it does
three things at once: it validates every cell verdict against GLYPHS, it writes
`verdict-tree.json` and `VERDICT-TREE.md` into `base`, and it returns the
dossier sections that carry the owner tree. The failure modes that matter:

  * **Accepting an invented verdict.** GLYPHS is a closed set. If a cell
    verdict is outside it, the function must raise rather than silently render
    "?". A typo in a dossier would otherwise become a mislabelled cell.
  * **Accepting an unsourced verdict.** The cockpit's whole point is
    evidence-linked cells: a non-UNKNOWN cell with no `source` is a claim with
    no citation. The function must refuse it.
  * **Losing the citation.** Each cited cell must end up in the output with its
    source. A render that drops citations would be indistinguishable from a
    render that has none.
  * **Conflating rows.** Each row's id and intent must appear in the output.
    A render that reorders or drops rows would corrupt the owner tree silently.

The function writes files, so tests use a tmp_path `base` and never touch the
repo's reports directory. The dossier passed in is the real one, imported via
read_json so the tests exercise the actual data contract rather than a toy.
"""
import json
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import build_docket_cockpit as bdc  # noqa: E402


@pytest.fixture(scope="module")
def dossier():
    return json.loads((REPO / "reports/state-forward-v1/dossier.json").read_text())


@pytest.fixture()
def base(tmp_path):
    return tmp_path


# ------------------------------------------------------------------- GLYPHS

def test_glyphs_is_a_closed_set():
    assert set(bdc.GLYPHS) == {
        "PASS", "FAIL", "NOT_RUN", "UNKNOWN", "STALE", "BLOCKED",
        "NOT_APPLICABLE", "?"}


def test_glyphs_are_single_characters():
    for k, v in bdc.GLYPHS.items():
        assert len(v) == 1, (k, v)


def test_glyphs_map_unknown_and_question_mark_to_the_same_glyph():
    # The dossier uses both tokens for "no evidence"; they must render identically.
    assert bdc.GLYPHS["UNKNOWN"] == bdc.GLYPHS["?"] == "?"


# --------------------------------------------------------------- render_cockpit

def test_returns_a_list_of_sections(dossier, base):
    sections = bdc.render_cockpit(dossier, base)
    assert isinstance(sections, list)
    assert len(sections) >= 1


def test_writes_verdict_tree_json(dossier, base):
    bdc.render_cockpit(dossier, base)
    out = base / "verdict-tree.json"
    assert out.is_file()
    data = json.loads(out.read_text())
    assert data["dimensions"] == dossier["owner_cockpit"]["dimensions"]
    assert len(data["rows"]) == len(dossier["owner_cockpit"]["rows"])


def test_writes_verdict_tree_markdown(dossier, base):
    bdc.render_cockpit(dossier, base)
    out = base / "VERDICT-TREE.md"
    assert out.is_file()
    text = out.read_text()
    assert "Owner-held four-dimension verdict tree" in text
    assert "## Counts by dimension (never percentages)" in text


def test_records_verdict_counts_in_the_json(dossier, base):
    bdc.render_cockpit(dossier, base)
    data = json.loads((base / "verdict-tree.json").read_text())
    assert data["verdict_counts"] is not None
    assert set(data["verdict_counts"]) == set(dossier["owner_cockpit"]["dimensions"])


def test_does_not_mutate_the_callers_dossier(dossier, base):
    before = [r["id"] for r in dossier["owner_cockpit"]["rows"]]
    bdc.render_cockpit(dossier, base)
    after = [r["id"] for r in dossier["owner_cockpit"]["rows"]]
    assert before == after


def test_counts_match_the_rows(dossier, base):
    sections = bdc.render_cockpit(dossier, base)
    data = json.loads((base / "verdict-tree.json").read_text())
    for dim, counts in data["verdict_counts"].items():
        from collections import Counter
        expected = Counter(r["cells"][dim]["verdict"]
                          for r in dossier["owner_cockpit"]["rows"])
        assert counts == dict(expected), (dim, counts, dict(expected))


def test_every_row_id_survives_in_the_json(dossier, base):
    bdc.render_cockpit(dossier, base)
    data = json.loads((base / "verdict-tree.json").read_text())
    got = {r["id"] for r in data["rows"]}
    want = {r["id"] for r in dossier["owner_cockpit"]["rows"]}
    assert got == want


def test_every_row_intent_survives_in_the_json(dossier, base):
    bdc.render_cockpit(dossier, base)
    data = json.loads((base / "verdict-tree.json").read_text())
    for row in data["rows"]:
        assert row["intent"], row["id"]


def test_cited_sources_appear_in_the_markdown(dossier, base):
    bdc.render_cockpit(dossier, base)
    text = (base / "VERDICT-TREE.md").read_text()
    cited = {cell["source"] for row in dossier["owner_cockpit"]["rows"]
             for cell in row["cells"].values() if cell.get("source")}
    # At least one cited source must appear verbatim in the markdown.
    assert any(src in text for src in cited), "no cited source reached the markdown"


def test_section_ids_are_strings(dossier, base):
    sections = bdc.render_cockpit(dossier, base)
    for s in sections:
        assert isinstance(s["id"], str)
        assert s["id"].isdigit()


def test_section_diagrams_carry_row_ids(dossier, base):
    sections = bdc.render_cockpit(dossier, base)
    diagrams = [s.get("diagram", "") for s in sections if "diagram" in s]
    combined = "\n".join(diagrams)
    for row in dossier["owner_cockpit"]["rows"]:
        assert row["id"] in combined, row["id"]


def test_section_tables_include_the_dimension_counts(dossier, base):
    sections = bdc.render_cockpit(dossier, base)
    tables = [t for s in sections for t in s.get("tables", [])]
    # One table should have a "Dimension" column.
    assert any("Dimension" in t.get("columns", []) for t in tables)


def test_citation_union_dedupes_overlapping_sources(dossier, base):
    """A source cited by several cells of one row must appear once in the
    citation list, not N times."""
    sections = bdc.render_cockpit(dossier, base)
    tables = [t for s in sections for t in s.get("tables", [])]
    cite_table = next(t for t in tables if "Cell keys" in t.get("columns", []))
    # No citation cell may contain a duplicated semicolon-separated token.
    for row in cite_table["rows"]:
        tokens = [t.strip() for t in row[1].split(";")]
        assert len(tokens) == len(set(tokens)), (row[0], tokens)


# --------------------------------------------------------------- failure modes

def test_rejects_an_unknown_verdict(dossier, base, monkeypatch):
    """A verdict outside GLYPHS must raise, not be rendered as '?'."""
    bad = json.loads(json.dumps(dossier))  # deep copy
    bad["owner_cockpit"]["rows"][0]["cells"]["Implementation"]["verdict"] = "DONE"
    with pytest.raises(AssertionError):
        bdc.render_cockpit(bad, base)


def test_rejects_a_non_unknown_cell_without_a_source(dossier, base):
    bad = json.loads(json.dumps(dossier))
    # Pick a cell that is currently UNKNOWN and make it PASS with no source.
    cell = bad["owner_cockpit"]["rows"][0]["cells"]["Implementation"]
    cell["verdict"] = "PASS"
    cell["source"] = ""
    with pytest.raises(AssertionError):
        bdc.render_cockpit(bad, base)


def test_rejects_a_missing_glyph_key(dossier, base):
    bad = json.loads(json.dumps(dossier))
    del bdc.GLYPHS["PASS"]
    try:
        with pytest.raises(AssertionError):
            bdc.render_cockpit(bad, base)
    finally:
        bdc.GLYPHS["PASS"] = "P"


def test_does_not_write_files_when_it_raises(dossier, base):
    bad = json.loads(json.dumps(dossier))
    bad["owner_cockpit"]["rows"][0]["cells"]["Implementation"]["verdict"] = "DONE"
    try:
        bdc.render_cockpit(bad, base)
    except AssertionError:
        pass
    # verdict-tree.json must not have been written by a failed render.
    assert not (base / "verdict-tree.json").exists()
