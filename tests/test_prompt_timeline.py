import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
SCRIPT = ROOT / "scripts" / "prompt_timeline.py"
if str(SCRIPT.parent) not in sys.path:
    sys.path.insert(0, str(SCRIPT.parent))
_spec = importlib.util.spec_from_file_location("prompt_timeline", SCRIPT)
pt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pt)


def test_blocks_text_plain_string():
    text, all_text = pt._blocks_text("hello world")
    assert text == "hello world"
    assert all_text is True


def test_blocks_text_text_blocks_join():
    content = [{"type": "text", "text": "a"}, {"type": "text", "text": "b"}]
    text, all_text = pt._blocks_text(content)
    assert all_text is True
    assert "a" in text and "b" in text


def test_blocks_text_non_text_block():
    content = [{"type": "text", "text": "a"}, {"type": "tool_result", "content": "x"}]
    text, all_text = pt._blocks_text(content)
    assert all_text is False


def test_classify():
    assert pt.classify("please fix the bug") == "operator"
    assert pt.classify(".") == "nudge"
    assert pt.classify("go") == "nudge"
    assert pt.classify("[auto] something") == "auto"
    assert pt.classify("You have 3 incomplete todos") == "auto"
    assert pt.classify("🐝 Swarm await foo") == "auto"
    assert pt.classify("DM from x") == "auto"


def test_counts():
    prompts = [
        {"kind": "operator"}, {"kind": "operator"}, {"kind": "nudge"},
    ]
    c = pt.counts(prompts)
    assert c["operator"] == 2
    assert c["nudge"] == 1
    assert c["auto"] == 0
    assert c["relayed"] == 0
    # missing kinds default to 0
    assert pt.counts([]) == {"operator": 0, "nudge": 0, "auto": 0, "relayed": 0}


def test_resolve_list(tmp_path, monkeypatch):
    pt.SESSIONS = tmp_path
    (tmp_path / "a.json").write_text("{}")
    (tmp_path / "b.json").write_text("{}")
    files, err = pt.resolve(["a", "b", "missing"])
    assert [sid for _, sid in files] == ["a", "b"]
    assert err is not None and "missing" in err


def test_resolve_comma_string(tmp_path, monkeypatch):
    pt.SESSIONS = tmp_path
    (tmp_path / "a.json").write_text("{}")
    files, err = pt.resolve("a")
    assert len(files) == 1
    assert err is None


def test_resolve_no_input(monkeypatch):
    monkeypatch.delenv("WALKTHROUGH_PROMPT_SESSION", raising=False)
    monkeypatch.delenv("JCODE_SESSION_ID", raising=False)
    files, err = pt.resolve()
    assert files == []
    assert isinstance(err, str) and err


def _make_session(path, sid, messages):
    doc = {"id": sid, "updated_at": "2025-01-01T00:00:00", "messages": messages}
    path.write_text(json.dumps(doc))


def test_operator_prompts(tmp_path, monkeypatch):
    pt.SESSIONS = tmp_path
    monkeypatch.delenv("WALKTHROUGH_PROMPT_SESSION", raising=False)
    monkeypatch.delenv("JCODE_SESSION_ID", raising=False)

    msgs = [
        {"role": "user", "content": "hello op", "timestamp": "2025-01-01T10:00:00"},
        {"role": "user", "content": [{"type": "text", "text": "hi"}], "timestamp": "2025-01-01T10:01:00"},
        {"role": "user", "content": [{"type": "tool_result", "content": "x"}], "timestamp": "2025-01-01T10:02:00"},
        {"role": "assistant", "content": "reply", "timestamp": "2025-01-01T10:03:00"},
        # duplicate
        {"role": "user", "content": "hello op", "timestamp": "2025-01-01T10:00:00"},
    ]
    _make_session(tmp_path / "s1.json", "s1", msgs)
    out, meta = pt.operator_prompts(explicit=["s1"])
    texts = [p["text"] for p in out]
    assert "hello op" in texts
    assert "hi" in texts
    # tool result excluded
    assert not any("x" == t for t in texts)
    # duplicate collapsed
    assert texts.count("hello op") == 1
    # sorted by timestamp
    ats = [p["at"] for p in out]
    assert ats == sorted(ats)
    # limit keeps last n
    out2, _ = pt.operator_prompts(explicit=["s1"], limit=1)
    assert len(out2) == 1
    assert out2[0]["at"] == ats[-1]

    # full_sessions whole vs keyword-filtered
    msgs2 = [
        {"role": "user", "content": "alpha keyword here", "timestamp": "2025-01-01T11:00:00"},
        {"role": "user", "content": "unrelated stuff", "timestamp": "2025-01-01T11:01:00"},
    ]
    _make_session(tmp_path / "s2.json", "s2", msgs2)
    out3, meta3 = pt.operator_prompts(
        explicit=["s1", "s2"], full_sessions=["s1"], filter_keywords=["keyword"],
    )
    by_session = {}
    for p in out3:
        by_session.setdefault(p["session"], []).append(p)
    # s1 is whole: all its prompts kept, filtered False
    assert all(p["filtered"] is False for p in by_session.get("s1", []))
    # s2 filtered: kept rows filtered True
    assert all(p["filtered"] is True for p in by_session.get("s2", []))
    # s2 unrelated dropped
    assert not any("unrelated" in p["text"] for p in by_session.get("s2", []))
    assert any("keyword" in p["text"] for p in by_session.get("s2", []))
    # s1 kept all prompts (including non-keyword)
    assert len(by_session.get("s1", [])) >= 2
