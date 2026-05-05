# ADR-004: Async SQLAlchemy for Database Layer

**Status:** Accepted
**Date:** 2026-02-23
**Updated:** 2026-05-05

## Context

PARPOUR needs database persistence for workflows, policies, and ledger entries. The current implementation uses in-memory storage which is not suitable for production.

## Decision

Choose **SQLAlchemy 2.0 with asyncpg** as the database stack because it is the only option that simultaneously gives us: 1) native async I/O for FastAPI endpoints, 2) a mature ORM/migration story with Alembic, and 3) a low-friction transition from current SQLAlchemy-style query patterns. Synchronous SQLAlchemy was rejected because it blocks the event loop under concurrent load; raw asyncpg was rejected because it would add significant low-level query/session boilerplate and reduce maintainability compared to an ORM-based approach.

```python
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

engine = create_async_engine("postgresql+asyncpg://...")
session_factory = async_sessionmaker(engine, class_=AsyncSession)
```

### AsyncSession Lifecycle in FastAPI Dependency Injection

**Pattern:** Request-scoped sessions with explicit lifecycle management.

```python
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

async def get_db_session() -> AsyncSession:
    """Dependency that provides a request-scoped AsyncSession."""
    async with session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

# Usage in route handlers
@router.post("/workflows")
async def create_workflow(
    workflow: WorkflowCreate,
    session: AsyncSession = Depends(get_db_session)
):
    result = await session.execute(insert(workflows).values(**workflow.model_dump()))
    return {"id": result.inserted_primary_key[0]}
```

**Key rules:**
- Always use `async with session_factory() as session` for request-scoped sessions
- Explicit `commit()` after successful operations; `rollback()` on exceptions
- Never share sessions across requests or tasks
- Use `session.refresh()` for post-commit reads if needed

### Alembic Migration Authoring

**Setup:** `alembic.ini` and `alembic/` directory created.

```bash
# Create a new migration
alembic revision --autogenerate -m "add workflows table"

# Apply migrations
alembic upgrade head

# Check current version
alembic current

# Rollback one revision
alembic downgrade -1
```

**Migration authoring rules:**
- All schema changes require a migration (no direct table alterations)
- Include `upgrade()` and `downgrade()` functions
- Use `op.create_table()` / `op.drop_table()` for schema changes
- Include data migrations in separate revision files
- Test migrations in both directions before merging

### Async Test Database Setup

**Decision:** Use **testcontainers** for integration tests.

**Rationale:**
- Local postgres (brew/macOS) requires manual setup and differs from production environment
- testcontainers provides isolated, reproducible postgres instances per test
- No port conflicts or state pollution between test runs
- Faster CI startup with cached container images

```python
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

@pytest_asyncio.fixture
async def test_db():
    """Create a test database container for each test."""
    container = await start_postgres_container()
    engine = create_async_engine(container.get_url())
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()
    await stop_container(container)

@pytest_asyncio.fixture
async def db_session(test_db):
    """Provide a clean session per test."""
    session_factory = async_sessionmaker(test_db, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        yield session
        await session.rollback()
```

**Test conventions:**
- Each test gets a fresh schema (created via `Base.metadata.create_all`)
- Use `rollback()` after each test for cleanup
- Tests can run in parallel with unique database names per worker

## Decisions

The following open questions were resolved during ADR acceptance:

| Open Question | Decision | Rationale |
|---------------|----------|-----------|
| AsyncSession lifecycle management | Request-scoped with explicit `commit()` on success and `rollback()` on exception, using `async with` context manager | Guarantees session cleanup; explicit commit boundary prevents silent data loss; rollback isolates failures |
| Test database provisioning | testcontainers (isolated Postgres container per test) | Reproducible, no manual setup, no port conflicts, matches production environment; session-scoped containers reduce startup overhead in parallel workers |
| Migration authoring discipline | Alembic revisions for all schema changes; `upgrade()`/`downgrade()` required; no direct table alterations | Enforces versioned, reversible schema evolution; enables safe rollback across all environments |
| Connection string driver | `postgresql+asyncpg://` (SQLAlchemy async engine with asyncpg driver) | asyncpg is the fastest async PostgreSQL driver for Python; raw asyncpg rejected for ORM ergonomics and query boilerplate |

## Consequences

- Requires end-to-end `async`/`await` database access patterns across repository/service layers, including dependency-injected async sessions in request handlers.
- Enforces a Postgres-oriented connection configuration (`postgresql+asyncpg://`) and migration lifecycle managed through Alembic revision scripts.
- Improves concurrent throughput for API operations compared to sync SQL access, but requires a proper async test database setup to keep transaction scope and cleanup deterministic.
- testcontainers adds ~2-5s startup per test suite; use session-scoped containers for parallel test optimization.

## Alternatives Considered

| Alternative | Pros | Cons |
|------------|------|------|
| Synchronous SQLAlchemy | Simpler | Blocks event loop |
| Raw asyncpg | More control | More boilerplate |
| Prisma (via edge) | Type-safe | Not Python-native |
| Drizzle | Type-safe | New, less mature |
| Local postgres | Simple setup | Environment drift |
