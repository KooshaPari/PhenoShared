"""Visited thread cache management for HuggingFace data adapters."""

from __future__ import annotations

from typing import Any, Optional

def get_visited_cache(db_path: str = ".visited_threads.db"):
    """Get or create the visited thread cache."""
    global _visited_cache

    class MemoryCache:
        def __init__(self):
            self._cache = set()

        def is_visited(self, tid):
            return tid in self._cache

        def mark_visited(self, tid, persist=True):
            self._cache.add(tid)

        def mark_batch(self, tids):
            self._cache.update(tids)

        def flush(self):
            pass

        def get_count(self):
            return len(self._cache)

        def clear(self):
            self._cache.clear()

    if _visited_cache is not None:
        return _visited_cache

    try:
        from ...utils.visited_cache import VisitedThreadCache

        _visited_cache = VisitedThreadCache(db_path)
    except Exception:
        _visited_cache = MemoryCache()
    return _visited_cache
_visited_cache: Optional[Any] = None
