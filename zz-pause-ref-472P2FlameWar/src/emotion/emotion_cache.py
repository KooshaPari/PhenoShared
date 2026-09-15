"""Diskcache-backed emotion inference cache."""
from __future__ import annotations

import os
from typing import Any, Dict, Optional

from ..utils.cache import BaseCache


class EmotionCache(BaseCache):
    """Persist per-text emotion inference results."""

    def __init__(self, db_path: str = ".emotion_cache") -> None:
        os.makedirs(os.path.dirname(os.path.abspath(db_path)) or ".", exist_ok=True)
        super().__init__(db_path)

    def _key_for_text(self, text: str) -> str:
        return self.hash_string(text or "")

    def get(self, text: str) -> Optional[Dict[str, Any]]:
        entry = self._cache.get(self._key_for_text(text))
        if entry is None:
            return None

        return {
            "label": entry["label"],
            "confidence": entry["confidence"],
            "valence": entry["valence"],
            "arousal": entry["arousal"],
            "distribution": entry["distribution"],
        }

    def put(
        self,
        text: str,
        label: str,
        confidence: float,
        valence: float,
        arousal: float,
        distribution: Dict[str, float],
    ) -> None:
        entry = {
            "label": label,
            "confidence": float(confidence),
            "valence": float(valence),
            "arousal": float(arousal),
            "distribution": dict(distribution),
        }
        self._cache.set(self._key_for_text(text), entry)
