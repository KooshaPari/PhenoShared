"""Timing and metrics tracking for data generation pipeline."""

from __future__ import annotations

import threading
from typing import Dict


class MetricsTracker:
    """Thread-safe metrics tracking for pipeline stages."""

    def __init__(self):
        self._timings: Dict[str, float] = {
            "fetch_time": 0.0,
            "score_time": 0.0,
            "write_time": 0.0,
            "cache_time": 0.0,
        }
        self._lock = threading.Lock()

    def add_fetch_time(self, elapsed: float) -> None:
        """Add elapsed time to fetch stage."""
        with self._lock:
            self._timings["fetch_time"] += elapsed

    def add_score_time(self, elapsed: float) -> None:
        """Add elapsed time to score stage."""
        with self._lock:
            self._timings["score_time"] += elapsed

    def add_write_time(self, elapsed: float) -> None:
        """Add elapsed time to write stage."""
        with self._lock:
            self._timings["write_time"] += elapsed

    def add_cache_time(self, elapsed: float) -> None:
        """Add elapsed time to cache operations."""
        with self._lock:
            self._timings["cache_time"] += elapsed

    def set_fetch_time(self, elapsed: float) -> None:
        """Set fetch time (used by producer thread)."""
        with self._lock:
            self._timings["fetch_time"] = elapsed

    def get_timings(self) -> Dict[str, float]:
        """Get current timing snapshot."""
        with self._lock:
            return self._timings.copy()

    def get_total_time(self) -> float:
        """Get total time across all stages."""
        with self._lock:
            return sum(self._timings.values())

    def get_timing_percentages(self) -> Dict[str, float]:
        """Get timing breakdown as percentages."""
        total = self.get_total_time()
        if total == 0:
            return {k: 0.0 for k in self._timings.keys()}

        with self._lock:
            return {k: 100 * v / total for k, v in self._timings.items()}
