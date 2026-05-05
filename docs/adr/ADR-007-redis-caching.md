# ADR-007: Redis for Caching

**Status:** Accepted
**Date:** 2026-02-23
**Updated:** 2026-05-05

## Context

PARPOUR needs caching for:
- Rate limiting counters
- Session storage
- API response caching
- Real-time state

## Decision

Use **Redis** as the centralized caching layer because it combines very low latency, flexible key expiration, and rich data structures in a single dependency already compatible with async Python clients. Redis was preferred over Memcached because TTL and richer payload semantics are required, over PostgreSQL for latency and hot-path overhead reasons, and over in-memory storage because single-instance state is insufficient for distributed workers.

```python
import redis.asyncio as redis

redis_client = redis.from_url("redis://localhost:6379")

# Rate limiting
await redis_client.incr(f"ratelimit:{ip}")
await redis_client.expire(f"ratelimit:{ip}", 60)

# Caching
await redis_client.setex(f"workflow:{id}", 300, json.dumps(workflow))
```

### Write-Through vs Write-Behind Strategy

**Decision:** Data-type-specific caching strategy.

| Data Type | Strategy | Rationale |
|-----------|----------|----------|
| **Session** | Write-through | Consistency critical; immediate visibility required |
| **Artifacts** | Write-behind | Write volume high; eventual consistency acceptable |
| **Rate Limits** | Write-through | Real-time accuracy required |
| **Workflow State** | Write-through | Consistency critical for orchestration |
| **Policy Cache** | Write-behind | Read-heavy; invalidate on publish |

**Write-through pattern:**
```python
async def set_session(session_id: str, data: dict) -> None:
    """Write to cache and database immediately."""
    key = f"session:{session_id}"

    # Write to Redis immediately
    await redis_client.setex(key, 86400, json.dumps(data))

    # Write to database
    await db.execute(
        update(sessions).where(sessions.c.id == session_id).values(**data)
    )
```

**Write-behind pattern:**
```python
import asyncio
from collections import deque

class ArtifactWriteBuffer:
    """Buffer artifact writes for batch processing."""

    def __init__(self, flush_interval: float = 5.0, batch_size: int = 100):
        self.buffer = deque()
        self.flush_interval = flush_interval
        self.batch_size = batch_size
        self._running = False

    async def write(self, artifact_id: str, data: dict) -> None:
        """Buffer artifact write."""
        self.buffer.append((artifact_id, data))
        if len(self.buffer) >= self.batch_size:
            await self.flush()

    async def flush(self) -> None:
        """Flush buffered writes to Redis and database."""
        if not self.buffer:
            return

        batch = [self.buffer.popleft() for _ in range(min(50, len(self.buffer)))]

        # Batch write to Redis
        pipe = redis_client.pipeline()
        for artifact_id, data in batch:
            key = f"artifact:{artifact_id}"
            pipe.setex(key, 300, json.dumps(data))
        await pipe.execute()

        # Batch write to database (async)
        await db.execute_many(
            insert(artifacts),
            [{"id": aid, **data} for aid, data in batch]
        )

    async def _background_flush(self) -> None:
        """Periodic flush task."""
        while self._running:
            await asyncio.sleep(self.flush_interval)
            await self.flush()
```

### Eviction Policy

**Decision:** `allkeys-lru` with explicit TTL management.

```python
# Redis configuration for eviction
redis_config = {
    "maxmemory": "512mb",
    "maxmemory_samples": 5,  # LRU sampling
    "lazyfree_lazy_eviction": "yes",
}

# Key patterns with TTLs
TTL = {
    "session": 86400,        # 24 hours
    "artifact": 300,         # 5 minutes
    "ratelimit": 60,         # 1 minute
    "workflow": 300,         # 5 minutes
    "policy": 3600,         # 1 hour
}

# Cache-aside pattern with TTL
async def get_artifact(artifact_id: str) -> dict | None:
    key = f"artifact:{artifact_id}"

    # Try cache first
    cached = await redis_client.get(key)
    if cached:
        return json.loads(cached)

    # Fallback to database
    row = await db.fetchone("SELECT * FROM artifacts WHERE id = $1", artifact_id)
    if row:
        # Populate cache with TTL
        await redis_client.setex(key, TTL["artifact"], json.dumps(dict(row)))
        return dict(row)

    return None
```

**Eviction rules:**
- `allkeys-lru`: Evict least recently used keys when memory limit reached
- Explicit TTL on all keys (no permanent keys except deny-lists)
- Cache warming on startup for hot data (sessions, policies)
- Monitor `evicted_keys` and `eviction_expired_keys` metrics

### Connection Pool Configuration

**Decision:** Minimum 5, maximum 20 connections per instance.

```python
from redis.asyncio import ConnectionPool

# Connection pool configuration
pool_config = {
    "host": "localhost",
    "port": 6379,
    "db": 0,
    "min_connections": 5,
    "max_connections": 20,
    "socket_timeout": 5.0,
    "socket_connect_timeout": 5.0,
    "socket_keepalive": True,
    "retry_on_timeout": True,
    "health_check_interval": 30,
}

pool = ConnectionPool(**pool_config)
redis_client = redis.Redis(connection_pool=pool)

# Connection pool monitoring
async def get_pool_stats() -> dict:
    return {
        "total": pool.max_connections,
        "in_use": len(pool._in_use_connections),
        "available": len(pool._available_connections),
    }
```

**Pool sizing guidelines:**
- `min_connections`: 5 (maintain warm connections for baseline load)
- `max_connections`: 20 (cap for memory protection; tune based on load testing)
- Scale horizontally: multiple Redis instances for >5000 ops/sec
- Monitor `connected_clients` and `blocked_clients` metrics
- Connection timeout: 5 seconds (fail fast on Redis unavailable)

### Caching Strategy

| Data | TTL | Invalidation | Strategy |
|------|-----|--------------|----------|
| Rate limit | 60s | Automatic | Write-through |
| Workflow | 5min | On update | Write-through |
| Policy | 1hr | On publish | Write-behind |
| Session | 24hr | On logout | Write-through |
| Artifact | 5min | On build | Write-behind |

## Decisions

The following open questions were resolved during ADR acceptance:

| Open Question | Decision | Rationale |
|---------------|----------|-----------|
| Write strategy for session data | Write-through (Redis + DB in same request) | Sessions require immediate consistency; a stale session read could grant unauthorized access or return stale state; write-through is mandatory for correctness |
| Write strategy for rate limits | Write-through (immediate `INCR` + `EXPIRE`) | Rate limit counters must reflect reality immediately; a delayed write could allow a burst to exceed limits before the counter updates |
| Write strategy for workflow state | Write-through | Workflow orchestration depends on accurate state; a delayed write-behind update could cause a subsequent task to operate on stale workflow data |
| Write strategy for policy cache | Write-behind with invalidate-on-publish | Policies are read-heavy and change infrequently; write-behind reduces DB pressure; explicit invalidation on publish ensures no stale policy is ever served |
| Write strategy for artifacts | Write-behind via `ArtifactWriteBuffer` (5s flush interval, batch size 100) | Artifact write volume is high; eventual consistency is acceptable for build artifacts; batching reduces DB round-trips and Redis pipelining overhead |
| Eviction policy | `allkeys-lru` with `maxmemory: 512mb` and `lazyfree_lazy_eviction: yes` | `allkeys-lru` handles both TTL-expired and TTL-present keys under memory pressure; explicit TTL on all keys means eviction is a safety net, not the primary expiry mechanism; lazy eviction avoids blocking the event loop |
| Connection pool sizing | `min_connections: 5`, `max_connections: 20` | 5 minimum maintains warm connections for baseline load without thrashing; 20 maximum caps memory consumption per instance; pool exhaustion triggers fast failure with `socket_timeout: 5s` |
| Key TTLs | session: 24h, artifact: 5min, ratelimit: 1min, workflow: 5min, policy: 1h | Session TTL matches typical auth token expiry; artifact TTL is short because builds are ephemeral and frequently overwritten; rate limit TTL is minimal; workflow TTL balances freshness against DB load; policy TTL is longest due to infrequent updates |
| Cache-aside pattern for misses | Populate cache on miss with TTL; return `None` if DB also misses | Avoids cache stampede with explicit TTL; database is source of truth; no negative caching to prevent stale negative results from masking deleted records |

## Consequences

- Adds shared distributed state and infra dependency for rate limiting, cache, and session-like ephemeral data used by multiple process instances.
- Requires TTL and invalidation discipline (for workflow/session/policy keys) to prevent stale reads and uncontrolled memory growth.
- Introduces in-memory capacity planning and operational monitoring for memory, eviction policy, and persistence settings aligned to workload characteristics.
- Write-behind for artifacts reduces write load but adds eventual consistency window.
- Connection pooling requires monitoring for connection exhaustion.
- `allkeys-lru` may evict data before TTL if memory pressure high.

## Alternatives Considered

| Alternative | Pros | Cons |
|------------|------|------|
| Memcached | Simple, fast | No persistence, no TTL |
| In-memory dict | No deps | No persistence, single instance |
| PostgreSQL | Single DB | Slower |
| DynamoDB | Managed | Cost, complexity |
| Write-through only | Consistency | Higher write latency |
| Write-behind only | Performance | Stale data risk |
