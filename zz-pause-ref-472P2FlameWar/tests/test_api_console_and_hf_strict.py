import json
import sys
import types

from fastapi.testclient import TestClient

from src.api.main import app


def test_detect_console_include_debug_llm_only(monkeypatch):
    client = TestClient(app)


    class DummyClient:
        def __init__(self, api_key):
            pass
        def available(self):
            return True
        def send(self, messages, model, **params):
            return {"content": json.dumps({"is_flame_war": True, "score": 0.9, "signals": {}}), "finish_reason": "stop"}

    # Patch the factory to use our dummy client
    from src.llm.clients import factory
    monkeypatch.setattr(factory, "get_llm_client", lambda *args, **kwargs: DummyClient(None))

    payload = {
        "mode": "llm",
        "include_debug": True,
        "lines": [
            "A: hello",
            "B: you're an idiot",
        ],
    }
    r = client.post("/detect/console", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert "llm_only" in body
    assert body["llm_only"]["debug"]["finish_reason"] == "stop"


def test_pipeline_run_hf_strict_min_comments_400(monkeypatch):
    client = TestClient(app)

    # Make datasets present but return empty stream to trigger strict failure
    class _DummyDataset:
        def __iter__(self):
            return iter([])

    def fake_load_dataset(name, split, streaming):
        assert streaming is True
        if split == "train":
            return _DummyDataset()
        raise RuntimeError("no split")

    monkeypatch.setitem(sys.modules, "datasets", types.SimpleNamespace(load_dataset=fake_load_dataset))

    # Request strict HF run; should return 400 if no threads >=3 comments
    r = client.post("/pipeline/run", json={
        "mode": "hf",
        "limit": 1,
        "hf_strict_min_comments": True,
        "hf_attempts": 1,
        "hf_scan_cap": 10,
    })
    assert r.status_code == 400
    assert "HF data error" in r.json().get("detail", "")

