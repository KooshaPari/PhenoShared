"""Diskcache-backed caching for LLM scoring runs."""
from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Tuple

from .cache import BaseCache


class ScoringCache(BaseCache):
    """Cache scoring outputs with resume support and batch helpers."""

    def _thread_hash(self, thread: Dict[str, Any]) -> str:
        return self.hash_thread(thread)

    def get(self, thread: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        thread_hash = self._thread_hash(thread)
        entry = self._cache.get(thread_hash)
        if entry is None:
            return None

        return {
            "score": entry["score"],
            "label": entry["label"],
            "provider": entry["provider"],
            "model": entry["model"],
            "cached": True,
        }

    def put(
        self,
        thread: Dict[str, Any],
        score: float,
        label: int,
        provider: str = "unknown",
        model: str = "unknown",
    ) -> None:
        thread_hash = self._thread_hash(thread)
        snapshot = {
            "id": thread.get("id", "unknown"),
            "comments": thread.get("comments", []),
        }
        entry = {
            "thread": snapshot,
            "thread_id": snapshot["id"],
            "score": float(score),
            "label": int(label),
            "provider": provider,
            "model": model,
            "timestamp": float(time.time()),
        }
        self._cache.set(thread_hash, entry)

    def put_batch(self, items: List[Tuple[Dict[str, Any], float, int, str, str]]) -> None:
        if not items:
            return
        with self._cache.transact():
            for thread, score, label, provider, model in items:
                self.put(thread, score, label, provider, model)

    def get_stats(self) -> Dict[str, int]:
        total = len(self._cache)
        positive = 0
        negative = 0
        for key in self._cache.iterkeys():
            entry = self._cache.get(key)
            if not entry:
                continue
            label = entry.get("label")
            if label == 1:
                positive += 1
            elif label == 0:
                negative += 1
        return {
            "total_cached": total,
            "positive_cached": positive,
            "negative_cached": negative,
        }

    def get_labeled_examples(
        self,
        pos_limit: Optional[int] = None,
        neg_limit: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        pos_remaining = pos_limit if pos_limit is not None else float("inf")
        neg_remaining = neg_limit if neg_limit is not None else float("inf")
        results: List[Dict[str, Any]] = []

        for key in self._cache.iterkeys():
            entry = self._cache.get(key)
            if not entry:
                continue
            label = entry.get("label")
            if label == 1 and pos_remaining > 0:
                item = dict(entry["thread"])
                item["label"] = 1
                results.append(item)
                pos_remaining = pos_remaining - 1 if pos_remaining != float("inf") else pos_remaining
            elif label == 0 and neg_remaining > 0:
                item = dict(entry["thread"])
                item["label"] = 0
                results.append(item)
                neg_remaining = neg_remaining - 1 if neg_remaining != float("inf") else neg_remaining

            if pos_remaining == 0 and neg_remaining == 0:
                break

        return results


# Global cache instance
_cache: Optional[ScoringCache] = None


def get_cache(db_path: str = ".scoring_cache") -> ScoringCache:
    """Return a singleton scoring cache for the project."""
    global _cache
    if _cache is None or _cache.db_path != db_path:
        _cache = ScoringCache(db_path)
    return _cache
