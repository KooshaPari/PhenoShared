"""Venture Platform - Database Query Optimization

Query utilities, helpers, and optimization patterns.
"""

import asyncio
import logging
import time
from contextlib import asynccontextmanager
from functools import wraps
from typing import Any, Callable, TypeVar

from sqlalchemy import select, func, and_, or_, text
from sqlalchemy.ext.asyncio import AsyncSession

from venture.cache import get_cache
from venture.observability.metrics import record_db_query

logger = logging.getLogger(__name__)

T = TypeVar("T")


class QueryMetrics:
    """Track and optimize query performance."""

    def __init__(self):
        self._queries: list[dict[str, Any]] = []

    def record(
        self,
        query: str,
        table: str,
        duration_ms: float,
        rows: int | None = None,
    ) -> None:
        """Record a query execution."""
        self._queries.append({
            "query": query,
            "table": table,
            "duration_ms": duration_ms,
            "rows": rows,
            "timestamp": time.time(),
        })

        # Record metric
        record_db_query(
            operation="select",  # Simplified
            table=table,
            duration_seconds=duration_ms / 1000,
        )

    def get_slow_queries(self, threshold_ms: float = 100) -> list[dict[str, Any]]:
        """Get queries that exceeded the threshold."""
        return [
            q for q in self._queries
            if q["duration_ms"] > threshold_ms
        ]

    def get_stats(self) -> dict[str, Any]:
        """Get query statistics."""
        if not self._queries:
            return {
                "total": 0,
                "avg_duration_ms": 0,
                "max_duration_ms": 0,
                "min_duration_ms": 0,
            }

        durations = [q["duration_ms"] for q in self._queries]
        return {
            "total": len(self._queries),
            "avg_duration_ms": sum(durations) / len(durations),
            "max_duration_ms": max(durations),
            "min_duration_ms": min(durations),
        }


# Global query metrics
query_metrics = QueryMetrics()


async def paginate_query(
    session: AsyncSession,
    statement,
    page: int = 1,
    page_size: int = 50,
) -> tuple[list[Any], int]:
    """Execute a paginated query.

    Args:
        session: Database session
        statement: SQLAlchemy select statement
        page: Page number (1-indexed)
        page_size: Items per page

    Returns:
        Tuple of (results, total_count)
    """
    # Get total count
    count_stmt = select(func.count()).select_from(statement.subquery())
    total = await session.scalar(count_stmt) or 0

    # Add pagination
    offset = (page - 1) * page_size
    paginated_stmt = statement.offset(offset).limit(page_size)

    # Execute
    result = await session.execute(paginated_stmt)
    items = result.scalars().all()

    return list(items), total


async def batch_query(
    session: AsyncSession,
    query_func: Callable[[], Any],
    batch_size: int = 1000,
) -> list[Any]:
    """Execute a query in batches.

    Args:
        session: Database session
        query_func: Function that returns query
        batch_size: Batch size

    Returns:
        All results combined
    """
    results = []
    offset = 0

    while True:
        batch = await session.execute(
            query_func().offset(offset).limit(batch_size)
        )
        items = batch.scalars().all()
        results.extend(items)

        if len(items) < batch_size:
            break

        offset += batch_size

    return results


class QueryBuilder:
    """Helper for building optimized queries."""

    def __init__(self, table):
        self.table = table
        self._filters = []
        self._order_by = []
        self._limit = None
        self._offset = None

    def filter(self, *conditions) -> "QueryBuilder":
        """Add filter conditions."""
        self._filters.extend(conditions)
        return self

    def filter_by(self, **kwargs) -> "QueryBuilder":
        """Add filter by keyword arguments."""
        for key, value in kwargs.items():
            self._filters.append(getattr(self.table.c, key) == value)
        return self

    def order_by(self, column, desc: bool = False) -> "QueryBuilder":
        """Add ordering."""
        col = getattr(self.table.c, column)
        if desc:
            col = col.desc()
        self._order_by.append(col)
        return self

    def limit(self, n: int) -> "QueryBuilder":
        """Set limit."""
        self._limit = n
        return self

    def offset(self, n: int) -> "QueryBuilder":
        """Set offset."""
        self._offset = n
        return self

    def build(self):
        """Build the select statement."""
        stmt = select(self.table)

        if self._filters:
            stmt = stmt.where(and_(*self._filters))

        if self._order_by:
            stmt = stmt.order_by(*self._order_by)

        if self._limit is not None:
            stmt = stmt.limit(self._limit)

        if self._offset is not None:
            stmt = stmt.offset(self._offset)

        return stmt


@asynccontextmanager
async def query_timer(table: str):
    """Context manager to time query execution."""
    start = time.perf_counter()
    rows = None
    try:
        yield lambda r: setattr(locals(), 'rows', r)
    finally:
        duration_ms = (time.perf_counter() - start) * 1000
        query_metrics.record(
            query="<inline>",
            table=table,
            duration_ms=duration_ms,
            rows=rows,
        )


async def cached_query(
    cache_key: str,
    query_func: Callable[[], Any],
    session: AsyncSession,
    ttl: int = 300,
) -> Any:
    """Execute a query with caching.

    Args:
        cache_key: Cache key
        query_func: Function that returns the query
        session: Database session
        ttl: Cache TTL in seconds

    Returns:
        Query results
    """
    cache = await get_cache()

    # Try cache first
    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    # Execute query
    start = time.perf_counter()
    result = await session.execute(query_func())
    duration_ms = (time.perf_counter() - start) * 1000

    # Extract results
    items = result.scalars().all()
    data = [dict(row) if hasattr(row, '__dict__') else row for row in items]

    # Cache results
    await cache.set(cache_key, data, ttl)

    # Record metrics
    record_db_query("select", cache_key, duration_ms / 1000)

    return data


async def upsert(
    session: AsyncSession,
    table,
    data: dict[str, Any],
    unique_columns: list[str],
) -> Any:
    """Perform an upsert (INSERT ON CONFLICT UPDATE).

    Args:
        session: Database session
        table: SQLAlchemy table
        data: Data to upsert
        unique_columns: Columns that define uniqueness

    Returns:
        The inserted or updated row
    """
    # Build WHERE clause for conflict detection
    where_clause = and_(*[
        getattr(table.c, col) == data[col]
        for col in unique_columns
    ])

    # Check if exists
    existing = await session.execute(
        select(table).where(where_clause)
    )
    row = existing.scalar_one_or_none()

    if row:
        # Update
        for key, value in data.items():
            setattr(row, key, value)
        await session.flush()
        return row
    else:
        # Insert
        new_row = table.insert().values(**data)
        await session.execute(new_row)
        await session.flush()
        return new_row


async def bulk_upsert(
    session: AsyncSession,
    table,
    items: list[dict[str, Any]],
    unique_columns: list[str],
    batch_size: int = 100,
) -> int:
    """Perform bulk upsert operations.

    Args:
        session: Database session
        table: SQLAlchemy table
        items: List of items to upsert
        unique_columns: Columns that define uniqueness
        batch_size: Batch size for processing

    Returns:
        Number of items processed
    """
    processed = 0

    for i in range(0, len(items), batch_size):
        batch = items[i:i + batch_size]

        for item in batch:
            await upsert(session, table, item, unique_columns)

        processed += len(batch)

    return processed
