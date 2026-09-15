"""Rate limiting helpers built on top of `pyrate-limiter`."""
from __future__ import annotations

import math
import time

from pyrate_limiter import BucketFullException, Duration, Limiter, Rate


class TokenBucketRateLimiter:
    """Wrapper around `pyrate-limiter` providing blocking acquire semantics."""

    def __init__(self, rate_per_sec: float, capacity: int, *, identity: str = "pipeline") -> None:
        if rate_per_sec <= 0:
            raise ValueError("rate_per_sec must be positive")
        if capacity <= 0:
            raise ValueError("capacity must be positive")

        self._rate_per_sec = float(rate_per_sec)
        self._capacity = int(capacity)
        self._identity: str = identity

        per_minute = max(1, math.ceil(self._rate_per_sec * 60))
        refill_window_seconds = max(1, math.ceil(self._capacity / self._rate_per_sec))

        self._limiter = Limiter(
            [
                Rate(per_minute, Duration.MINUTE),
                Rate(self._capacity, refill_window_seconds * Duration.SECOND),
            ]
        )

    def acquire(self, tokens: float = 1.0) -> None:
        if tokens <= 0:
            return

        weight = max(1, int(math.ceil(tokens)))

        while True:
            try:
                self._limiter.try_acquire(self._identity, weight)
                return
            except BucketFullException as exc:  # pragma: no cover - timing dependent
                delay = float(exc.meta_info.get("remaining_time", 0.01))
                time.sleep(max(delay, 0.01))

    def available_tokens(self) -> float:
        """Return current approximate token capacity."""
        try:
            if not hasattr(self._limiter, 'get_state'):
                return float(self._capacity)
            state = self._limiter.get_state()  # type: ignore[attr-defined]
            if isinstance(state, dict):
                # Try to get the bucket for this identity
                bucket = state.get(self._identity)
                if bucket and hasattr(bucket, 'count'):
                    return float(max(0, self._capacity - bucket.count))
            return float(self._capacity)
        except Exception:
            # Any failure in state retrieval returns full capacity
            return float(self._capacity)


class NoopRateLimiter:
    """Fallback limiter that performs no throttling."""

    def acquire(self, tokens: float = 1.0) -> None:  # pragma: no cover - trivial
        return

    def available_tokens(self) -> float:  # pragma: no cover - trivial
        return float("inf")
