"""Venture Platform - Database Configuration

PostgreSQL async connection using SQLAlchemy 2.0 with asyncpg.
"""

import os
import re
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import AsyncAdaptedQueuePool

from venture.ledger.schema import Base

# Strict allowlist for tenant IDs — prevents SQL injection in SET LOCAL commands
# that do not support parameterized queries.
_TENANT_ID_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9_-]{0,63}$")


def _validate_tenant_id(tenant_id: str) -> None:
    """Validate tenant_id against strict allowlist. Raises ValueError on failure."""
    if not _TENANT_ID_RE.match(tenant_id):
        raise ValueError(
            f"Invalid tenant_id: {tenant_id!r}. "
            "Must match ^[a-zA-Z][a-zA-Z0-9_-]{0,63}$"
        )


def get_database_url() -> str:
    """Get database URL from environment variable. Raises if not set."""
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError(
            "DATABASE_URL environment variable is required. "
            "Example: postgresql+asyncpg://user:password@localhost:5432/db"
        )
    return db_url


# Database URL - configure via DATABASE_URL env var
DATABASE_URL = get_database_url()


class DatabaseConfig:
    """Database configuration and session management with connection pooling.

    Uses asyncpg for high-performance async PostgreSQL access.
    Connection pool settings can be tuned via environment variables.
    """

    def __init__(
        self,
        database_url: str | None = None,
        pool_size: int | None = None,
        max_overflow: int | None = None,
        pool_timeout: int | None = None,
        pool_recycle: int | None = None,
        echo: bool = False,
    ):
        self.database_url = database_url or get_database_url()
        self.pool_size = pool_size or int(os.environ.get("DB_POOL_SIZE", "10"))
        self.max_overflow = max_overflow or int(os.environ.get("DB_MAX_OVERFLOW", "20"))
        self.pool_timeout = pool_timeout or int(os.environ.get("DB_POOL_TIMEOUT", "30"))
        self.pool_recycle = pool_recycle or int(
            os.environ.get("DB_POOL_RECYCLE", "3600")
        )

        # Create async engine with connection pooling
        self.engine = create_async_engine(
            self.database_url,
            echo=echo,
            poolclass=AsyncAdaptedQueuePool,
            pool_size=self.pool_size,
            max_overflow=self.max_overflow,
            pool_timeout=self.pool_timeout,
            pool_recycle=self.pool_recycle,
            # asyncpg-specific options
            connect_args={
                "server_settings": {
                    "jit": os.environ.get("DB_JIT", "off"),
                    "timezone": "UTC",
                },
                "command_timeout": int(os.environ.get("DB_COMMAND_TIMEOUT", "60")),
            },
        )

        self.session_factory = async_sessionmaker(
            self.engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )

    async def init_db(self) -> None:
        """Initialize database tables."""
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    async def close(self) -> None:
        """Close database connections gracefully."""
        await self.engine.dispose()

    async def health_check(self) -> bool:
        """Check database connectivity."""
        try:
            async with self.session() as session:
                await session.execute("SELECT 1")
                return True
        except Exception:
            return False

    @asynccontextmanager
    async def session(self) -> AsyncGenerator[AsyncSession, None]:
        """Get a database session with automatic commit/rollback.

        Usage:
            async with db_config.session() as session:
                result = await session.execute(...)
        """
        async with self.session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    @asynccontextmanager
    async def transaction(self) -> AsyncGenerator[AsyncSession, None]:
        """Get a session within an explicit transaction.

        Usage:
            async with db_config.transaction() as session:
                await session.execute(...)
                # Commit on exit
        """
        async with self.session_factory() as session:
            async with session.begin():
                yield session

    @asynccontextmanager
    async def tenant_context(
        self,
        tenant_id: str,
        set_search_path: bool = True,
    ) -> AsyncGenerator[AsyncSession, None]:
        """Multi-tenant context manager using asyncpg connection.

        Sets the tenant_id on the connection and optionally updates
        the PostgreSQL search_path for row-level security.

        Usage:
            async with db_config.tenant_context("tenant-abc") as session:
                result = await session.execute(...)
                # All queries run in tenant context
        """
        _validate_tenant_id(tenant_id)

        async with self.session_factory() as session:
            conn = await session.connection()

            # NOTE: PostgreSQL SET LOCAL does not support $1 parameter placeholders,
            # so we must interpolate validated values. The tenant_id is validated
            # against _TENANT_ID_RE above, ensuring it contains only safe characters.
            # The schema is derived deterministically from tenant_id (replace "-" with "_").
            # This is safe because: (1) strict allowlist regex prevents injection,
            # (2) no user-supplied data enters these commands after validation.
            await conn.execute(f"SET LOCAL venture.tenant_id = '{tenant_id}'")

            if set_search_path:
                # Schema name derived from validated tenant_id - safe from injection
                schema = tenant_id.replace("-", "_")
                await conn.execute(f"SET LOCAL search_path TO tenant_{schema}, public")

            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    def get_pool_status(self) -> dict:
        """Get connection pool status."""
        pool = self.engine.pool
        return {
            "pool_size": self.pool_size,
            "max_overflow": self.max_overflow,
            "checked_in": pool.checkedin(),
            "checked_out": pool.checkedout(),
            "overflow": pool.overflow(),
            "invalid": pool.invalidatedcount()
            if hasattr(pool, "invalidatedcount")
            else 0,
        }


# Global database config instance
db_config: DatabaseConfig | None = None


def get_db_config() -> DatabaseConfig:
    """Get the global database config (singleton pattern)."""
    global db_config
    if db_config is None:
        db_config = DatabaseConfig()
    return db_config


async def init_database() -> None:
    """Initialize the global database config and tables."""
    config = get_db_config()
    await config.init_db()


async def close_database() -> None:
    """Close the global database connections."""
    global db_config
    if db_config is not None:
        await db_config.close()
        db_config = None
