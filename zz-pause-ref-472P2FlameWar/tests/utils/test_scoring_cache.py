"""Tests for the diskcache-backed scoring cache."""
from __future__ import annotations

import tempfile
import threading

import pytest

from src.utils.scoring_cache import ScoringCache, get_cache


@pytest.fixture
def temp_cache_dir():
    with tempfile.TemporaryDirectory(prefix="scoring-cache-") as tmp_dir:
        yield tmp_dir


@pytest.fixture
def cache(temp_cache_dir):
    return ScoringCache(temp_cache_dir)


@pytest.fixture
def memory_cache():
    return ScoringCache(":memory:")


def _sample_thread(idx: int = 0) -> dict:
    return {
        "id": f"thread-{idx}",
        "comments": [
            {"text": f"Comment {idx}-1"},
            {"text": f"Comment {idx}-2"},
        ],
    }


def test_thread_hash_stable(memory_cache):
    thread = _sample_thread(1)
    hash1 = memory_cache._thread_hash(thread)
    hash2 = memory_cache._thread_hash(thread)
    assert hash1 == hash2
    thread["comments"][0]["text"] = "mutated"
    assert hash1 != memory_cache._thread_hash(thread)


def test_basic_operations(cache):
    thread = _sample_thread()
    assert cache.get(thread) is None
    cache.put(thread, score=0.8, label=1, provider="p", model="m")
    result = cache.get(thread)
    assert result == {
        "score": 0.8,
        "label": 1,
        "provider": "p",
        "model": "m",
        "cached": True,
    }


def test_batch_operations(cache):
    threads = [_sample_thread(i) for i in range(3)]
    payloads = [(t, 0.5 + i, i % 2, "p", "m") for i, t in enumerate(threads)]
    cache.put_batch([])
    cache.put_batch(payloads)
    for i, thread in enumerate(threads):
        result = cache.get(thread)
        assert result is not None
        assert result["score"] == 0.5 + i
        assert result["label"] == i % 2


def test_stats(cache):
    assert cache.get_stats() == {
        "total_cached": 0,
        "positive_cached": 0,
        "negative_cached": 0,
    }
    cache.put(_sample_thread(1), 0.8, 1, "p", "m")
    cache.put(_sample_thread(2), 0.9, 1, "p", "m")
    cache.put(_sample_thread(3), 0.1, 0, "p", "m")
    stats = cache.get_stats()
    assert stats["total_cached"] == 3
    assert stats["positive_cached"] == 2
    assert stats["negative_cached"] == 1


def test_get_labeled_examples(cache):
    for i in range(4):
        cache.put(_sample_thread(i), 0.5, 1 if i < 2 else 0, "p", "m")

    examples = cache.get_labeled_examples(pos_limit=10, neg_limit=10)
    assert len(examples) == 4
    examples = cache.get_labeled_examples(pos_limit=1, neg_limit=1)
    assert len(examples) == 2
    assert sum(e["label"] for e in examples) == 1


def test_clear(cache):
    cache.put(_sample_thread(), 0.5, 1, "p", "m")
    assert cache.get_stats()["total_cached"] == 1
    cache.clear()
    assert cache.get_stats()["total_cached"] == 0


def test_concurrent_access():
    cache = ScoringCache(":memory:")
    threads = []
    count = 5
    ops = 50

    def worker(idx: int) -> None:
        for n in range(ops):
            thread = _sample_thread(idx * ops + n)
            if n % 2 == 0:
                cache.put(thread, 0.5, n % 2, "p", "m")
            else:
                cache.get(thread)

    for i in range(count):
        t = threading.Thread(target=worker, args=(i,))
        threads.append(t)
        t.start()

    for t in threads:
        t.join()

    assert cache.get_stats()["total_cached"] > 0


def test_global_cache(temp_cache_dir):
    cache1 = get_cache(temp_cache_dir)
    cache2 = get_cache(temp_cache_dir)
    assert cache1 is cache2
    other = get_cache("other-path")
    assert other is not cache1
