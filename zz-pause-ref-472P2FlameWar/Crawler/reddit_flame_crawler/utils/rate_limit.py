import asyncio
import time
from typing import Optional


async def sleep_with_jitter(base_seconds: float, jitter_fraction: float = 0.2) -> None:
    jitter = base_seconds * jitter_fraction
    delay = max(0.0, base_seconds + random.uniform(-jitter, jitter))
    await asyncio.sleep(delay)


class TokenBucket:
    def __init__(self, rate_per_sec: float, capacity: Optional[int] = None) -> None:
        self.rate = max(0.0, rate_per_sec)
        self.capacity = int(capacity if capacity is not None else max(1, int(rate_per_sec * 2)))
        self.tokens = float(self.capacity)
        self.last = time.perf_counter()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        async with self._lock:
            now = time.perf_counter()
            elapsed = now - self.last
            self.last = now
            self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
            if self.tokens >= 1.0:
                self.tokens -= 1.0
                return
            need = 1.0 - self.tokens
            wait_time = need / self.rate if self.rate > 0 else 0.1
        await asyncio.sleep(wait_time)
        # recurse once to avoid starvation under contention
        await self.acquire()
