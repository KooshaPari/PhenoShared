"""Integration tests for the pyrate-limiter wrapper."""
from __future__ import annotations

import math
import time

import pytest

from src.pipeline.rate_limiter import NoopRateLimiter, TokenBucketRateLimiter


def test_invalid_parameters():
    with pytest.raises(ValueError):
        TokenBucketRateLimiter(rate_per_sec=0, capacity=1)
    with pytest.raises(ValueError):
        TokenBucketRateLimiter(rate_per_sec=1, capacity=0)


def test_acquire_allows_burst():
    limiter = TokenBucketRateLimiter(rate_per_sec=5, capacity=10)
    start = time.monotonic()
    limiter.acquire(10)
    elapsed = time.monotonic() - start
    assert elapsed < 0.5  # burst should pass immediately


def test_acquire_blocks_when_needed(monkeypatch):
    limiter = TokenBucketRateLimiter(rate_per_sec=2, capacity=2)
    limiter.acquire(2)

    sleeps: list[float] = []

    def fake_sleep(interval: float) -> None:
        sleeps.append(interval)

    monkeypatch.setattr("src.pipeline.rate_limiter.time.sleep", fake_sleep)
    limiter.acquire(2)
    assert sleeps  # waited at least once


def test_available_tokens_returns_number():
    limiter = TokenBucketRateLimiter(rate_per_sec=5, capacity=10)
    tokens = limiter.available_tokens()
    assert isinstance(tokens, float)
    assert tokens <= 10


def test_noop_rate_limiter():
    limiter = NoopRateLimiter()
    start = time.monotonic()
    limiter.acquire(1_000_000)
    assert time.monotonic() - start < 0.01
    assert math.isinf(limiter.available_tokens())
