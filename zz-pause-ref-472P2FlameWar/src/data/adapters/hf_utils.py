"""Utility functions for HuggingFace data adapters."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List



def get_sample_threads(limit: int = 3) -> List[Dict[str, Any]]:
    """Generate sample threads for testing/fallback purposes."""
    threads: List[Dict[str, Any]] = []
    for i in range(max(1, limit)):
        tid = f"hf-thread-{i+1}"
        threads.append({
            "id": tid,
            "community": "r/synthetic",
            "comments": [
                {
                    "id": f"{tid}-c1",
                    "text": "This is kindling?",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                },
                {
                    "id": f"{tid}-c2",
                    "text": "No, it's a spark!",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                },
                {
                    "id": f"{tid}-c3",
                    "text": "Let's cool it and compare notes before escalating.",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                },
            ],
        })
    return threads


def _to_iso(ts: Any) -> str:
    """Convert timestamp to ISO format string."""
    try:
        ts_int = int(float(ts))
        return datetime.fromtimestamp(ts_int, tz=timezone.utc).isoformat()
    except Exception:
        return datetime.now(timezone.utc).isoformat()
