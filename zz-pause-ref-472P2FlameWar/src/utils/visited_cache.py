"""Persistent visited thread cache built on diskcache."""
from __future__ import annotations

from typing import List, Set

from .cache import BaseCache


class VisitedThreadCache(BaseCache):
    """Maintain a visited-thread set with in-memory fast path."""

    def __init__(self, db_path: str = ".visited_threads") -> None:
        self._memory_cache: Set[str] = set()
        super().__init__(db_path)

    def is_visited(self, thread_id: str) -> bool:
        return thread_id in self._memory_cache

    def mark_visited(self, thread_id: str, persist: bool = True) -> None:
        self._memory_cache.add(thread_id)
        if persist:
            self._cache.set(thread_id, True)

    def mark_batch(self, thread_ids: List[str]) -> None:
        if not thread_ids:
            return
        self._memory_cache.update(thread_ids)
        with self._cache.transact():
            for tid in thread_ids:
                self._cache.set(tid, True)

    def flush(self) -> None:
        """Reset the cache (test-friendly)."""
        self._memory_cache.clear()
        try:
            super().clear()
        except Exception:
            pass

    def get_count(self) -> int:
        return len(self._memory_cache)

    def clear(self) -> None:
        self._memory_cache.clear()
        super().clear()
