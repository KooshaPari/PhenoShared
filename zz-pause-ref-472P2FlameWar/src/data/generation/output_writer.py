"""Output writer for JSONL and SQLite formats with deduplication."""

from __future__ import annotations

import json
import os
from typing import Any, Dict

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


class OutputWriter:
    """Unified writer for both JSONL and SQLite output with deduplication."""

    def __init__(self, path: str, mode: str = "w", use_dedup: bool = True):
        self.path = path
        self.mode = mode
        self.is_db = path.endswith(".db")
        self.file_handle = None
        self.db = None
        self.use_dedup = use_dedup
        self.written_ids = set()  # Track IDs written this session
        self.skipped_dupes = 0

        # Load visited cache for persistent deduplication
        self.visited_cache = None
        if use_dedup:
            try:
                from src.utils.visited_cache import VisitedThreadCache
                cache_path = path.replace(".jsonl", "_visited.db").replace(".db", "_visited.db")
                self.visited_cache = VisitedThreadCache(cache_path)
                logger.info("Deduplication enabled: %d previously written threads in cache",
                           self.visited_cache.get_count())
            except Exception as e:
                logger.debug("Visited cache not available: %s", e)

        if self.is_db:
            from src.utils.dataset_db import DatasetDB
            self.db = DatasetDB(path)
        else:
            os.makedirs(os.path.dirname(os.path.abspath(path)) or ".", exist_ok=True)
            self.file_handle = open(path, mode, encoding="utf-8")

    def write(self, example: Dict[str, Any]) -> bool:
        """
        Write an example (to JSONL or DB) with deduplication.

        Returns:
            True if written, False if skipped (duplicate)
        """
        thread_id = example.get("id", "")

        # Check for duplicates
        if self.use_dedup and thread_id:
            # Check in-memory (this session)
            if thread_id in self.written_ids:
                self.skipped_dupes += 1
                return False

            # Check persistent cache (across sessions/rounds)
            if self.visited_cache and self.visited_cache.is_visited(thread_id):
                self.skipped_dupes += 1
                return False

            # Mark as written
            self.written_ids.add(thread_id)
            if self.visited_cache:
                self.visited_cache.mark_visited(thread_id, persist=True)

        # Write
        if self.is_db and self.db is not None:
            self.db.add_example(example, skip_duplicates=True)
        else:
            # JSONL format
            if self.file_handle is not None:
                self.file_handle.write(json.dumps({
                    "id": example.get("id"),
                    "community": example.get("community"),
                    "label": example["label"],
                    "comments": example["comments"],
                }, ensure_ascii=False) + "\n")
                self.file_handle.flush()

        return True

    def get_dedup_stats(self) -> Dict[str, int]:
        """Get deduplication statistics."""
        return {
            "written_this_session": len(self.written_ids),
            "skipped_duplicates": self.skipped_dupes,
            "visited_total": self.visited_cache.get_count() if self.visited_cache else 0
        }

    def close(self):
        """Close writer and flush caches."""
        if self.file_handle:
            self.file_handle.close()
        if self.db:
            self.db.close()
        if self.visited_cache:
            self.visited_cache.flush()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()
