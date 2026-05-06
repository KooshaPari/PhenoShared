"""Venture Platform - OpenTelemetry Tracing

Distributed tracing setup and utilities.
"""

import logging
import os
from contextlib import contextmanager
from functools import wraps
from typing import Any, Callable

from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter
from opentelemetry.sdk.resources import Resource, SERVICE_NAME, SERVICE_VERSION
from opentelemetry.trace import Span, Status, StatusCode
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

logger = logging.getLogger(__name__)

# Global tracer instance
_tracer: trace.Tracer | None = None
_propagator = TraceContextTextMapPropagator()


def init_tracing(
    service_name: str = "venture-control-plane",
    service_version: str = "0.1.0",
    otlp_endpoint: str | None = None,
    enable_console: bool = True,
) -> trace.Tracer:
    """Initialize OpenTelemetry tracing.

    Args:
        service_name: Name of the service
        service_version: Version of the service
        otlp_endpoint: Optional OTLP collector endpoint
        enable_console: Whether to enable console exporter for debugging

    Returns:
        Configured tracer instance
    """
    global _tracer

    # Create resource
    resource = Resource.create(
        {
            SERVICE_NAME: service_name,
            SERVICE_VERSION: service_version,
            "deployment.environment": os.environ.get("ENVIRONMENT", "development"),
        }
    )

    # Create provider
    provider = TracerProvider(resource=resource)

    # Add console exporter for development
    if enable_console:
        console_processor = BatchSpanProcessor(ConsoleSpanExporter())
        provider.add_span_processor(console_processor)

    # Add OTLP exporter if endpoint provided
    if otlp_endpoint:
        try:
            from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import (
                OTLPSpanExporter,
            )

            otlp_exporter = OTLPSpanExporter(endpoint=otlp_endpoint)
            otlp_processor = BatchSpanProcessor(otlp_exporter)
            provider.add_span_processor(otlp_processor)
            logger.info(f"OTLP tracing enabled, endpoint: {otlp_endpoint}")
        except ImportError:
            logger.warning(
                "OTLP exporter not available, install opentelemetry-exporter-otlp"
            )

    # Set global provider
    trace.set_tracer_provider(provider)

    # Get tracer
    _tracer = trace.get_tracer(service_name)
    logger.info(f"Tracing initialized for {service_name}")

    return _tracer


def get_tracer() -> trace.Tracer:
    """Get the global tracer instance."""
    global _tracer
    if _tracer is None:
        _tracer = init_tracing()
    return _tracer


@contextmanager
def create_span(
    name: str,
    kind: trace.SpanKind = trace.SpanKind.INTERNAL,
    attributes: dict[str, Any] | None = None,
):
    """Create a tracing span.

    Usage:
        with create_span("operation") as span:
            span.set_attribute("key", "value")
            # do work
    """
    tracer = get_tracer()
    with tracer.start_as_current_span(name, kind=kind) as span:
        if attributes:
            for key, value in attributes.items():
                span.set_attribute(key, value)
        yield span


def traced(
    name: str | None = None,
    kind: trace.SpanKind = trace.SpanKind.INTERNAL,
    attributes: dict[str, Any] | None = None,
) -> Callable:
    """Decorator to trace a function.

    Usage:
        @traced("my_operation")
        async def my_function():
            ...
    """

    def decorator(func: Callable) -> Callable:
        span_name = name or func.__name__

        @wraps(func)
        async def async_wrapper(*args, **kwargs):
            tracer = get_tracer()
            with tracer.start_as_current_span(span_name, kind=kind) as span:
                if attributes:
                    for key, value in attributes.items():
                        span.set_attribute(key, value)
                try:
                    result = await func(*args, **kwargs)
                    span.set_status(Status(StatusCode.OK))
                    return result
                except Exception as e:
                    span.set_status(Status(StatusCode.ERROR, str(e)))
                    span.record_exception(e)
                    raise

        @wraps(func)
        def sync_wrapper(*args, **kwargs):
            tracer = get_tracer()
            with tracer.start_as_current_span(span_name, kind=kind) as span:
                if attributes:
                    for key, value in attributes.items():
                        span.set_attribute(key, value)
                try:
                    result = func(*args, **kwargs)
                    span.set_status(Status(StatusCode.OK))
                    return result
                except Exception as e:
                    span.set_status(Status(StatusCode.ERROR, str(e)))
                    span.record_exception(e)
                    raise

        import asyncio

        if asyncio.iscoroutinefunction(func):
            return async_wrapper
        return sync_wrapper

    return decorator


def inject_context(carrier: dict[str, str]) -> dict[str, str]:
    """Inject current trace context into a carrier dict.

    Usage:
        headers = inject_context({})
        # Use headers for outgoing request
    """
    return _propagator.inject(carrier)


def extract_context(carrier: dict[str, str]):
    """Extract trace context from a carrier dict.

    Usage:
        context = extract_context(request.headers)
        with tracer.start_as_current_span(..., context=context):
            ...
    """
    return _propagator.extract(carrier)


def get_current_span() -> Span:
    """Get the current active span."""
    return trace.get_current_span()


def set_span_attribute(key: str, value: Any) -> None:
    """Set an attribute on the current span."""
    span = trace.get_current_span()
    span.set_attribute(key, value)


def add_event(name: str, attributes: dict[str, Any] | None = None) -> None:
    """Add an event to the current span."""
    span = trace.get_current_span()
    span.add_event(name, attributes=attributes)


def record_exception(exception: Exception) -> None:
    """Record an exception on the current span."""
    span = trace.get_current_span()
    span.record_exception(exception)
    span.set_status(Status(StatusCode.ERROR, str(exception)))
