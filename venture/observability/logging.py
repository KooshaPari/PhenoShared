"""Venture Platform - Structured Logging

JSON structured logging using structlog for all venture endpoints.
"""

import logging
import os
import sys
from typing import Any, Sequence

import structlog
from structlog.types import Processor

# Environment-aware log level
_LOG_LEVEL = os.environ.get("LOG_LEVEL", "INFO").upper()


def _add_service_info(logger: Any, method_name: str, event_dict: Any) -> Any:
    """Add service context to every log event."""
    event_dict["service"] = "venture-control-plane"
    event_dict["version"] = "0.1.0"
    return event_dict


def _add_environment(logger: Any, method_name: str, event_dict: Any) -> Any:
    """Add deployment environment to every log event."""
    event_dict["environment"] = os.environ.get("ENVIRONMENT", "development")
    return event_dict


def setup_logging(level: str = _LOG_LEVEL) -> None:
    """Configure structlog for structured JSON output.

    Args:
        level: Log level (DEBUG, INFO, WARNING, ERROR, CRITICAL). Defaults to $LOG_LEVEL or INFO.

    Sets up:
    - JSON output to stdout (container/stdout-friendly)
    - Timestamps in ISO 8601 format
    - Service and environment context on every log event
    - log level in output
    - Proper exception handling (stack traces when present)
    """
    # Build processor chain — each processor transforms the event dict
    processors: Sequence[Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_log_level,
        structlog.stdlib.add_logger_name,
        _add_service_info,
        _add_environment,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.UnicodeDecoder(),
        structlog.processors.CallsiteParameterAdder(
            {
                structlog.processors.CallsiteParameter.FILENAME,
                structlog.processors.CallsiteParameter.FUNC_NAME,
                structlog.processors.CallsiteParameter.LINENO,
            }
        ),
    ]

    # In production, use JSON renderer; in development, use a colored console renderer
    if os.environ.get("ENVIRONMENT") == "production":
        # Cloud-native / container log collection
        processors = [*processors, structlog.processors.JSONRenderer()]
    else:
        # Human-readable dev output
        processors = [*processors, structlog.dev.ConsoleRenderer(colors=True)]

    structlog.configure(
        processors=processors,
        wrapper_class=structlog.stdlib.BoundLogger,
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Configure standard library root logger
    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(getattr(logging, level, logging.INFO))

    # Use a minimal format — structlog handles the formatting
    handler.setFormatter(logging.Formatter("%(message)s"))

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(getattr(logging, level, logging.INFO))

    # Reduce noise from third-party libraries
    for noisy_logger in ("uvicorn.access", "httpx", "httpcore", "nats"):
        logging.getLogger(noisy_logger).setLevel(logging.WARNING)

    logging.getLogger("venture").info("Structured logging initialized")


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    """Get a bound structlog logger with the given name.

    Args:
        name: Logger name (typically __name__)

    Returns:
        Configured structlog logger

    Usage:
        log = get_logger(__name__)
        log.info("operation_complete", duration_ms=42, workflow_id="abc")
    """
    return structlog.get_logger(name)  # type: ignore[no-any-return]
