"""Lightweight disk backed cache base utilities.

This module centralises shared helpers (hashing, JSON utilities, lifecycle)
for the small cache classes in the project while delegating persistence and
locking concerns to `diskcache.Cache`.
"""
from __future__ import annotations

from abc import ABC
import hashlib
import json
import shutil
import tempfile
from pathlib import Path
from typing import Any, Dict, Tuple

from diskcache import Cache


class BaseCache(ABC):
    """Base helper for diskcache-backed caches."""

    def __init__(self, db_path: str = ".cache"):
        self.db_path = db_path
        self._directory, self._ephemeral = self._resolve_directory(db_path)
        self._cache = Cache(directory=self._directory)

    @staticmethod
    def _resolve_directory(db_path: str) -> Tuple[str, bool]:
        """Resolve provided path into a directory suitable for diskcache."""
        if db_path == ":memory:":
            tmp_dir = tempfile.mkdtemp(prefix="fwms_cache_")
            return tmp_dir, True

        path = Path(db_path)
        if path.suffix:  # file-like path, keep alongside with *_cache dir
            directory = path.with_suffix("").with_name(f"{path.stem}_cache")
        else:
            directory = path

        directory.mkdir(parents=True, exist_ok=True)
        return str(directory), False

    @staticmethod
    def hash_string(text: str) -> str:
        """Return SHA256 hex digest for a string."""
        return hashlib.sha256(text.encode("utf-8", errors="ignore")).hexdigest()

    @staticmethod
    def hash_string_short(text: str, length: int = 16) -> str:
        """Return the first `length` characters of the SHA256 digest."""
        return BaseCache.hash_string(text)[:length]

    @staticmethod
    def hash_thread(thread: Dict[str, Any]) -> str:
        """Hash thread content based on concatenated comment text."""
        comments = thread.get("comments", []) or []
        content = "|".join(str(c.get("text", "")) for c in comments)
        return BaseCache.hash_string_short(content, 16)

    @staticmethod
    def serialize_json(obj: Any) -> str:
        """Serialize an object to JSON."""
        return json.dumps(obj)

    @staticmethod
    def deserialize_json(text: str, default: Any = None) -> Any:
        """Deserialize JSON string, falling back to default on failure."""
        try:
            return json.loads(text) if text else default
        except Exception:
            return default

    def clear(self) -> None:
        """Clear underlying cache storage."""
        self._cache.clear()

    def close(self) -> None:
        """Tidy up cache resources."""
        self._cache.close()
        if self._ephemeral:
            shutil.rmtree(self._directory, ignore_errors=True)

