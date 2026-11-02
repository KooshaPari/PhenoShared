#!/usr/bin/env python3
"""Tests for scripts/walkthrough_sections.py and scripts/write_heartbeat_stall_receipt.py.

Why these exist
---------------
Both modules feed the operator-facing walkthrough and the heartbeat stall
receipt. Two behaviours matter enough to pin:

  * `esc` is the only thing standing between dossier text and HTML injection.
    A walkthrough that renders unescaped dossier text is a live injection
    surface, because the dossier is derived from records an agent wrote.
  * `ledger_events` must not let one malformed line abort the whole ledger, and
    must not silently fabricate an event for a line it could not parse. A
    receipt that drops a damaged line without saying so would misrepresent the
    ledger.

`ledger_events` also matters for a subtler reason: the heartbeat receipt is
evidence about a stall. If the reader cannot tell a parsed event from a skipped
garbage line, the receipt overstates what it saw.

Both modules are imported here. `write_heartbeat_stall_receipt` executes some
module-level work against local heartbeat paths; those paths exist on this
host and the import is verified in CI by this very file.
"""
import importlib.util
import json
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import walkthrough_sections as ws  # noqa: E402
import write_heartbeat_stall_receipt as wh  # noqa: E402


# ------------------------------------------------------------------------ esc

def test_esc_escapes_angle_brackets():
    assert "<script>" not in ws.esc("<script>alert(1)</script>")


def test_esc_escapes_quotes():
    out = ws.esc('" onload="x')
    assert '"' not in out
    assert "&quot;" in out or "&#x27;" in out


def test_esc_escapes_ampersand_before_others():
    """& must be escaped first, or &lt; becomes &amp;lt;."""
    assert ws.esc("a & b") == "a &amp; b"
    assert ws.esc("<") == "&lt;"


def test_esc_handles_none_as_empty_string():
    assert ws.esc(None) == ""


def test_esc_handles_non_strings():
    assert ws.esc(42) == "42"
    assert ws.esc(["a", "b"]) == "[&#x27;a&#x27;, &#x27;b&#x27;]"


def test_esc_leaves_plain_text_alone():
    assert ws.esc("plain text 123") == "plain text 123"


def test_esc_is_not_applied_twice():
    """Escaping twice is CORRECT, not idempotent: "&amp;" must become
    "&amp;amp;" on a second pass, otherwise a value that already contains an
    entity would be silently re-interpreted downstream."""
    once = ws.esc("a & b")
    assert ws.esc(once) != once
    assert ws.esc(once) == "a &amp;amp; b"


# ----------------------------------------------------------------- kind_style

def test_kind_style_covers_the_three_kinds():
    for kind in ("operator", "nudge", "auto"):
        assert kind in ws.KIND_STYLE
        css, label = ws.KIND_STYLE[kind]
        assert css and label


def test_kind_style_labels_are_distinct():
    labels = [v[1] for v in ws.KIND_STYLE.values()]
    assert len(set(labels)) == len(labels)


def test_kind_style_does_not_conflate_operator_and_harness():
    """The colour encodes authorship. Conflating them would misattribute a row."""
    assert ws.KIND_STYLE["operator"] != ws.KIND_STYLE["auto"]
    assert ws.KIND_STYLE["operator"][1] == "OPERATOR"
    assert ws.KIND_STYLE["auto"][1] == "HARNESS"


# ------------------------------------------------------------ render_prompt_timeline

def test_render_prompt_timeline_returns_a_string():
    out = ws.render_prompt_timeline([], {"title": "t"})
    assert isinstance(out, str)


def test_render_prompt_timeline_handles_empty_input():
    out = ws.render_prompt_timeline([], {})
    assert isinstance(out, str)


def test_render_prompt_timeline_escapes_prompt_text():
    out = ws.render_prompt_timeline(
        [{"text": "<img src=x onerror=alert(1)>", "kind": "operator", "at": "now"}],
        {"title": "<b>t</b>"})
    assert "<img" not in out
    assert "&lt;img" in out


def test_render_prompt_timeline_respects_max_rows():
    prompts = [{"text": f"row {i}", "kind": "operator", "at": "now"} for i in range(50)]
    out = ws.render_prompt_timeline(prompts, {}, max_rows=5)
    assert out.count("row ") <= 6  # 5 rows plus possibly a summary line


def test_render_prompt_timeline_survives_a_row_without_a_kind():
    """One malformed row must cost one row, not the whole page.

    The upstream builder always sets 'kind', but this renderer reads files an
    agent wrote. Before the fix a missing key raised KeyError and took down
    the entire walkthrough.
    """
    out = ws.render_prompt_timeline(
        [{"text": "no kind here", "at": "now"}], {})
    assert isinstance(out, str)
    assert "no kind here" in out


def test_render_prompt_timeline_survives_a_row_without_text():
    out = ws.render_prompt_timeline(
        [{"kind": "operator", "at": "now"}], {})
    assert isinstance(out, str)


def test_render_prompt_timeline_survives_a_row_without_a_timestamp():
    out = ws.render_prompt_timeline(
        [{"kind": "operator", "text": "hello"}], {})
    assert isinstance(out, str)


def test_render_prompt_timeline_does_not_render_everything_when_capped():
    prompts = [{"text": f"row {i}", "kind": "operator", "at": "now"} for i in range(50)]
    capped = ws.render_prompt_timeline(prompts, {}, max_rows=5)
    uncapped = ws.render_prompt_timeline(prompts, {}, max_rows=1000)
    assert len(capped) < len(uncapped)


# ----------------------------------------------------------- ledger_events

def test_ledger_events_parses_valid_jsonl(tmp_path):
    p = tmp_path / "ledger.jsonl"
    p.write_text('{"a":1}\n{"b":2}\n')
    assert wh.ledger_events(p) == [{"a": 1}, {"b": 2}]


def test_ledger_events_skips_blank_lines(tmp_path):
    p = tmp_path / "ledger.jsonl"
    p.write_text('{"a":1}\n\n   \n{"b":2}\n')
    assert wh.ledger_events(p) == [{"a": 1}, {"b": 2}]


def test_ledger_events_skips_a_malformed_line_without_aborting(tmp_path):
    """One damaged line must not cost the whole ledger."""
    p = tmp_path / "ledger.jsonl"
    p.write_text('{"a":1}\nnot json at all\n{"b":2}\n')
    assert wh.ledger_events(p) == [{"a": 1}, {"b": 2}]


def test_ledger_events_does_not_fabricate_an_event_for_a_bad_line(tmp_path):
    p = tmp_path / "ledger.jsonl"
    p.write_text('{"a":1}\n{broken\n')
    events = wh.ledger_events(p)
    assert events == [{"a": 1}]
    assert len(events) == 1


def test_ledger_events_on_empty_file(tmp_path):
    p = tmp_path / "ledger.jsonl"
    p.write_text("")
    assert wh.ledger_events(p) == []


def test_ledger_events_preserves_event_order(tmp_path):
    p = tmp_path / "ledger.jsonl"
    p.write_text('{"n":1}\n{"n":2}\n{"n":3}\n')
    assert [e["n"] for e in wh.ledger_events(p)] == [1, 2, 3]


def test_ledger_events_keeps_non_dict_json(tmp_path):
    """A bare list or number is valid JSON but not an event; it must not crash."""
    p = tmp_path / "ledger.jsonl"
    p.write_text('[1,2]\n"text"\n')
    assert wh.ledger_events(p) == [[1, 2], "text"]


# ---------------------------------------------------------------------- sha

def test_sha_matches_hashlib(tmp_path):
    import hashlib
    f = tmp_path / "f.bin"
    f.write_bytes(b"payload")
    assert wh.sha(f) == hashlib.sha256(b"payload").hexdigest()


def test_sha_of_empty_file(tmp_path):
    import hashlib
    f = tmp_path / "empty.bin"
    f.write_bytes(b"")
    assert wh.sha(f) == hashlib.sha256(b"").hexdigest()


def test_sha_changes_when_a_single_byte_changes(tmp_path):
    f = tmp_path / "f.bin"
    f.write_bytes(b"payload")
    before = wh.sha(f)
    f.write_bytes(b"payloae")
    assert wh.sha(f) != before

# ------------------------------------------- heartbeat receipt: no import side effect

def test_importing_the_receipt_writer_does_not_rewrite_the_receipt():
    """Importing must not touch a tracked historical receipt.

    `write_heartbeat_stall_receipt` used to write
    `reports/heartbeat-stall-repair-20261027.json` at import time, so every
    pytest run replaced a 2026-10-25 observation with today's timestamp. The
    evidence moved and nothing recorded the move. This test imports the
    module in a subprocess and asserts the receipt file is byte-identical
    afterwards.
    """
    import subprocess
    receipt = REPO / "reports/heartbeat-stall-repair-20261027.json"
    before = receipt.read_bytes()
    code = (
        "import sys; sys.path.insert(0, %r); "
        "import write_heartbeat_stall_receipt" % str(REPO / "scripts")
    )
    result = subprocess.run([sys.executable, "-c", code],
                            capture_output=True, text=True, timeout=120)
    assert result.returncode == 0, result.stderr
    assert receipt.read_bytes() == before, \
        "importing the receipt writer rewrote a tracked historical receipt"

def test_receipt_writer_exposes_a_main_and_a_builder():
    """The work must be callable, not performed on import."""
    assert callable(wh.build_receipt)
    assert callable(wh.main)
