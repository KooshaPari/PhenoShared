"""Venture Platform - Graceful Shutdown Handler

Handles graceful shutdown of all system components.
"""

import asyncio
import logging
import signal
import sys
from contextlib import asynccontextmanager
from typing import Callable, Awaitable

logger = logging.getLogger(__name__)

# Shutdown hooks
_shutdown_hooks: list[Callable[[], Awaitable[None]]] = []
_shutdown_timeout = 30.0  # seconds


def register_shutdown_hook(hook: Callable[[], Awaitable[None]]) -> None:
    """Register a shutdown hook to be called during shutdown.

    Args:
        hook: Async function to call during shutdown
    """
    _shutdown_hooks.append(hook)


async def run_shutdown_hooks() -> None:
    """Run all registered shutdown hooks."""
    logger.info(f"Running {len(_shutdown_hooks)} shutdown hooks...")

    for i, hook in enumerate(_shutdown_hooks, 1):
        try:
            logger.info(f"Running shutdown hook {i}/{len(_shutdown_hooks)}")
            await asyncio.wait_for(hook(), timeout=10.0)
        except asyncio.TimeoutError:
            logger.error(f"Shutdown hook {i} timed out")
        except Exception as e:
            logger.exception(f"Shutdown hook {i} failed: {e}")


class GracefulShutdown:
    """Context manager for graceful shutdown handling.

    Usage:
        shutdown = GracefulShutdown()

        async with shutdown:
            # Run your application
            await server.serve()

        # Cleanup happens automatically
    """

    def __init__(self, timeout: float = 30.0):
        self.timeout = timeout
        self.shutdown_event = asyncio.Event()
        self._task: asyncio.Task | None = None

    async def __aenter__(self):
        """Enter the context manager."""
        # Set up signal handlers
        loop = asyncio.get_running_loop()

        for sig in (signal.SIGTERM, signal.SIGINT):
            try:
                loop.add_signal_handler(
                    sig,
                    lambda s=sig: asyncio.create_task(self._handle_signal(s))
                )
            except NotImplementedError:
                # Windows doesn't support add_signal_handler
                pass

        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Exit the context manager and run shutdown."""
        await self.shutdown()

    async def _handle_signal(self, sig: signal.Signals) -> None:
        """Handle shutdown signal."""
        sig_name = sig.name
        logger.info(f"Received {sig_name}, initiating graceful shutdown...")
        await self.shutdown()

    async def shutdown(self) -> None:
        """Initiate graceful shutdown."""
        if self.shutdown_event.is_set():
            return

        self.shutdown_event.set()

        try:
            # Run shutdown hooks with timeout
            await asyncio.wait_for(
                run_shutdown_hooks(),
                timeout=self.timeout
            )
            logger.info("Graceful shutdown complete")
        except asyncio.TimeoutError:
            logger.warning(f"Graceful shutdown timed out after {self.timeout}s")

    async def wait(self) -> None:
        """Wait for shutdown signal."""
        await self.shutdown_event.wait()


@asynccontextmanager
async def lifespan_context(
    on_startup: list[Callable[[], Awaitable[None]]] | None = None,
    on_shutdown: list[Callable[[], Awaitable[None]]] | None = None,
):
    """Async context manager for application lifespan.

    Usage:
        async with lifespan_context(
            on_startup=[init_db, connect_nats],
            on_shutdown=[close_db, disconnect_nats],
        ):
            await server.serve()
    """
    if on_startup:
        for hook in on_startup:
            try:
                await hook()
            except Exception as e:
                logger.exception(f"Startup hook failed: {e}")
                raise

    try:
        yield
    finally:
        if on_shutdown:
            for hook in on_shutdown:
                try:
                    await hook()
                except Exception as e:
                    logger.exception(f"Shutdown hook failed: {e}")


class ShutdownManager:
    """Manager for coordinating shutdown across multiple components.

    Usage:
        manager = ShutdownManager()

        # Register components
        manager.register("database", db.close)
        manager.register("nats", nats.close)
        manager.register("redis", redis.close)

        # Trigger shutdown
        await manager.shutdown()
    """

    def __init__(self, timeout: float = 30.0):
        self.timeout = timeout
        self._components: dict[str, Callable[[], Awaitable[None]]] = {}

    def register(
        self,
        name: str,
        shutdown_fn: Callable[[], Awaitable[None]]
    ) -> None:
        """Register a component for shutdown.

        Args:
            name: Component name
            shutdown_fn: Async function to call during shutdown
        """
        self._components[name] = shutdown_fn

    async def shutdown(self) -> None:
        """Shutdown all registered components."""
        logger.info(f"Shutting down {len(self._components)} components...")

        tasks = []
        for name, fn in self._components.items():
            logger.info(f"Shutting down {name}...")
            task = asyncio.create_task(self._shutdown_component(name, fn))
            tasks.append(task)

        if tasks:
            done, pending = await asyncio.wait(
                tasks,
                timeout=self.timeout
            )

            # Cancel any remaining tasks
            for task in pending:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass

    async def _shutdown_component(
        self,
        name: str,
        shutdown_fn: Callable[[], Awaitable[None]]
    ) -> None:
        """Shutdown a single component with timeout."""
        try:
            await asyncio.wait_for(shutdown_fn(), timeout=10.0)
            logger.info(f"Shutdown {name} complete")
        except asyncio.TimeoutError:
            logger.error(f"Shutdown {name} timed out")
        except Exception as e:
            logger.exception(f"Shutdown {name} failed: {e}")
