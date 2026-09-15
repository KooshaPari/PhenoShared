"""Structured logging helper powered by structlog."""
from __future__ import annotations

import logging
import os
import sys
from typing import Optional, Union

import structlog

_CONFIGURED = False


def _resolve_level(level: Optional[Union[int, str]]) -> int:
    if isinstance(level, int):
        return level
    if isinstance(level, str):
        candidate = getattr(logging, level.upper(), None)
        if isinstance(candidate, int):
            return candidate
        if level.isdigit():
            return int(level)
    return logging.INFO


def _configure_logging(level: int) -> None:
    global _CONFIGURED
    if _CONFIGURED:
        logging.getLogger().setLevel(level)
        return

    logging.basicConfig(
        level=level,
        stream=sys.stdout,
        format="%(message)s",
    )

    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.stdlib.add_log_level,
            structlog.stdlib.PositionalArgumentsFormatter(),
            structlog.processors.StackInfoRenderer(),
            structlog.processors.format_exc_info,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.stdlib.BoundLogger,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    _CONFIGURED = True


def setup_logger(name: str = "fwms", level: Optional[Union[int, str]] = None) -> structlog.stdlib.BoundLogger:
    """Return a structlog-backed logger configured once for the process."""
    env_level = os.getenv("FWMS_LOG_LEVEL")
    numeric_level = _resolve_level(level or env_level)
    _configure_logging(numeric_level)
    return structlog.get_logger(name).bind()
