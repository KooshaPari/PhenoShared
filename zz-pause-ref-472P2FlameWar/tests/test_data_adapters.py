import sys
import types
from datetime import datetime

from src.data.adapters import hf_reddit


def test_get_sample_threads_respects_limit():
    threads = hf_reddit.get_sample_threads(limit=2)
    assert len(threads) == 2
    assert all(t["id"].startswith("hf-thread-") for t in threads)
    assert all("comments" in t and t["comments"] for t in threads)


def test_get_threads_hf_falls_back_on_loader_error(monkeypatch):
    def fake_load_dataset(*args, **kwargs):
        raise RuntimeError("boom")

    monkeypatch.setitem(sys.modules, "datasets", types.SimpleNamespace(load_dataset=fake_load_dataset))

    threads = hf_reddit.get_threads_hf(limit=2)

    assert len(threads) == 2
    assert all(t["id"].startswith("hf-thread-") for t in threads)


class _DummyDataset:
    def __init__(self, rows):
        self._rows = rows

    def __iter__(self):
        return iter(self._rows)


def test_get_threads_hf_streaming_success(monkeypatch):
    rows = [
        {
            "text": "First flame spark",
            "communityName": "r/testing",
            "url_encoded": "abc123",
        },
        {
            "text": "Second row",
            "community": "r/alt",
        },
    ]

    def fake_load_dataset(name, split, streaming):
        assert name == "fddemarco/pushshift-reddit-comments"
        assert streaming is True
        if split == "train":
            return _DummyDataset(rows)
        raise RuntimeError("unexpected split")

    monkeypatch.setitem(sys.modules, "datasets", types.SimpleNamespace(load_dataset=fake_load_dataset))

    threads = hf_reddit.get_threads_hf(limit=1)

    assert len(threads) == 1
    thread = threads[0]
    assert thread["id"] == "hf-abc123"
    assert thread["community"] == "r/testing"
    assert thread["comments"][0]["text"] == "First flame spark"
    datetime.fromisoformat(thread["comments"][0]["created_at"].replace("Z", "+00:00"))
