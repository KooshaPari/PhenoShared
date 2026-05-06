"""Venture Platform - Redis Caching Layer

Redis caching utilities for performance optimization.
"""

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import timedelta
from functools import wraps
from typing import Any, Callable, ParamSpec, TypeVar

import redis.asyncio as redis

logger = logging.getLogger(__name__)

P = ParamSpec("P")
T = TypeVar("T")

# Global cache instance
_cache: "RedisCache | None" = None


class RedisCache:
    """Redis-based caching layer.

    Provides typed caching with automatic serialization and expiration.

    Usage:
        cache = RedisCache()
        await cache.connect()

        # Set a value
        await cache.set("key", {"data": "value"}, ttl=3600)

        # Get a value
        data = await cache.get("key")

        # Use as decorator
        @cache.memoize(ttl=300)
        async def expensive_function():
            return await do_work()
    """

    def __init__(
        self,
        redis_url: str | None = None,
        default_ttl: int = 3600,
        key_prefix: str = "venture:",
    ):
        self.redis_url = redis_url or os.environ.get(
            "REDIS_URL", "redis://localhost:6379/0"
        )
        self.default_ttl = default_ttl
        self.key_prefix = key_prefix
        self._client: redis.Redis | None = None
        self._connected = False

    async def connect(self) -> None:
        """Connect to Redis."""
        if self._connected:
            return

        logger.info(f"Connecting to Redis at {self.redis_url}")
        self._client = redis.from_url(
            self.redis_url,
            encoding="utf-8",
            decode_responses=True,
        )

        # Test connection
        try:
            await self._client.ping()
            self._connected = True
            logger.info("Connected to Redis")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            raise

    async def disconnect(self) -> None:
        """Disconnect from Redis."""
        if self._client:
            await self._client.close()
            self._client = None
            self._connected = False
            logger.info("Disconnected from Redis")

    async def health_check(self) -> bool:
        """Check Redis connectivity."""
        if not self._client:
            return False
        try:
            await self._client.ping()
            return True
        except Exception:
            return False

    def _make_key(self, key: str) -> str:
        """Prefix a key with the namespace."""
        return f"{self.key_prefix}{key}"

    async def get(self, key: str) -> Any | None:
        """Get a value from cache.

        Args:
            key: Cache key

        Returns:
            Cached value or None if not found
        """
        if not self._client:
            return None

        try:
            value = await self._client.get(self._make_key(key))
            if value is None:
                return None
            return json.loads(value)
        except Exception as e:
            logger.warning(f"Cache get error: {e}")
            return None

    async def set(
        self,
        key: str,
        value: Any,
        ttl: int | None = None,
    ) -> bool:
        """Set a value in cache.

        Args:
            key: Cache key
            value: Value to cache (must be JSON serializable)
            ttl: Time to live in seconds

        Returns:
            True if set successfully
        """
        if not self._client:
            return False

        try:
            ttl = ttl or self.default_ttl
            serialized = json.dumps(value)
            await self._client.setex(
                self._make_key(key),
                timedelta(seconds=ttl),
                serialized
            )
            return True
        except Exception as e:
            logger.warning(f"Cache set error: {e}")
            return False

    async def delete(self, key: str) -> bool:
        """Delete a value from cache."""
        if not self._client:
            return False

        try:
            await self._client.delete(self._make_key(key))
            return True
        except Exception as e:
            logger.warning(f"Cache delete error: {e}")
            return False

    async def exists(self, key: str) -> bool:
        """Check if a key exists in cache."""
        if not self._client:
            return False

        try:
            return await self._client.exists(self._make_key(key)) > 0
        except Exception as e:
            logger.warning(f"Cache exists error: {e}")
            return False

    async def get_or_set(
        self,
        key: str,
        factory: Callable[[], Any],
        ttl: int | None = None,
    ) -> Any:
        """Get from cache or compute and cache.

        Args:
            key: Cache key
            factory: Async function to compute value if not cached
            ttl: Time to live in seconds

        Returns:
            Cached or computed value
        """
        value = await self.get(key)
        if value is not None:
            return value

        computed = await factory()
        await self.set(key, computed, ttl)
        return computed

    def memoize(
        self,
        key_func: Callable[..., str] | None = None,
        ttl: int | None = None,
    ) -> Callable:
        """Decorator to memoize async function results.

        Args:
            key_func: Function to generate cache key from args
            ttl: Time to live in seconds

        Usage:
            @cache.memoize(ttl=300)
            async def expensive_function(param):
                return await do_work(param)

            # Or with custom key
            @cache.memoize(key_func=lambda a, b: f"func:{a}:{b}", ttl=300)
            async def function(a, b):
                ...
        """
        def decorator(func: Callable[P, Awaitable[T]]) -> Callable[P, Awaitable[T]]:
            @wraps(func)
            async def wrapper(*args: P.args, **kwargs: P.kwargs) -> T:
                # Generate cache key
                if key_func:
                    cache_key = key_func(*args, **kwargs)
                else:
                    # Use function name and args as key
                    key_parts = [func.__name__]
                    key_parts.extend(str(a) for a in args)
                    key_parts.extend(f"{k}={v}" for k, v in sorted(kwargs.items()))
                    cache_key = ":".join(key_parts)

                # Try cache
                cached = await self.get(cache_key)
                if cached is not None:
                    return cached

                # Compute and cache
                result = await func(*args, **kwargs)
                await self.set(cache_key, result, ttl)
                return result

            return wrapper
        return decorator

    async def clear_pattern(self, pattern: str) -> int:
        """Clear all keys matching a pattern.

        Args:
            pattern: Key pattern (e.g., "workflow:*")

        Returns:
            Number of keys deleted
        """
        if not self._client:
            return 0

        try:
            full_pattern = self._make_key(pattern)
            keys = []
            async for key in self._client.scan_iter(match=full_pattern):
                keys.append(key)

            if keys:
                return await self._client.delete(*keys)
            return 0
        except Exception as e:
            logger.warning(f"Cache clear pattern error: {e}")
            return 0

    async def incr(self, key: str, amount: int = 1) -> int | None:
        """Increment a counter in cache."""
        if not self._client:
            return None

        try:
            full_key = self._make_key(key)
            if not await self._client.exists(full_key):
                await self._client.set(full_key, amount)
            else:
                await self._client.incrby(full_key, amount)
            return await self._client.get(full_key)
        except Exception as e:
            logger.warning(f"Cache incr error: {e}")
            return None

    def rate_limit_key(self, identifier: str, window: int) -> str:
        """Generate a rate limit key.

        Args:
            identifier: User/IP identifier
            window: Time window in seconds

        Returns:
            Rate limit key
        """
        import time
        bucket = int(time.time() // window)
        return f"ratelimit:{identifier}:{window}:{bucket}"


async def get_cache() -> RedisCache:
    """Get or create the global cache instance."""
    global _cache
    if _cache is None:
        _cache = RedisCache()
        await _cache.connect()
    return _cache


async def close_cache() -> None:
    """Close the global cache instance."""
    global _cache
    if _cache is not None:
        await _cache.disconnect()
        _cache = None
