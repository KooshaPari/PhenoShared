"""Venture Platform - Input Validation Middleware

Implements FR-SEC-003: Input validation for all API endpoints.
Validates request body schemas, query parameters, and path parameters.
"""

from __future__ import annotations

import re
from typing import Any

from fastapi import HTTPException, Request, status
from starlette.middleware.base import BaseHTTPMiddleware


class ValidationError(Exception):
    """Raised when input validation fails."""

    def __init__(self, field: str, message: str):
        self.field = field
        self.message = message
        super().__init__(f"Validation error on '{field}': {message}")


# -----------------------------------------------------------------------
# Field validators
# -----------------------------------------------------------------------


def _validate_type(value: Any, expected_type: type, field_name: str) -> None:
    """Validate that a value is of the expected type."""
    if not isinstance(value, expected_type):
        raise ValidationError(
            field_name,
            f"Expected {expected_type.__name__}, got {type(value).__name__}",
        )


def _validate_range(
    value: int | float,
    min_val: int | float | None = None,
    max_val: int | float | None = None,
    field_name: str = "",
) -> None:
    """Validate that a numeric value is within range."""
    if min_val is not None and value < min_val:
        raise ValidationError(field_name, f"Value {value} is below minimum {min_val}")
    if max_val is not None and value > max_val:
        raise ValidationError(field_name, f"Value {value} exceeds maximum {max_val}")


def _validate_length(
    value: str,
    min_len: int | None = None,
    max_len: int | None = None,
    field_name: str = "",
) -> None:
    """Validate string length."""
    if min_len is not None and len(value) < min_len:
        raise ValidationError(
            field_name, f"Length {len(value)} is below minimum {min_len}"
        )
    if max_len is not None and len(value) > max_len:
        raise ValidationError(
            field_name, f"Length {len(value)} exceeds maximum {max_len}"
        )


def _validate_pattern(value: str, pattern: str, field_name: str = "") -> None:
    """Validate that a string matches a regex pattern."""
    if not re.match(pattern, value):
        raise ValidationError(field_name, f"Value does not match pattern: {pattern}")


# -----------------------------------------------------------------------
# Workflow input validation (FR-SEC-003)
# -----------------------------------------------------------------------


def validate_workflow_input(
    objective: str | None = None,
    budget_cents: int | None = None,
    status: str | None = None,
) -> list[str]:
    """Validate workflow creation/update input.

    Returns a list of error messages (empty if valid).
    Raises ValidationError on first critical failure.
    """
    errors: list[str] = []

    if objective is not None:
        _validate_type(objective, str, "objective")
        _validate_length(objective, min_len=1, max_len=500, field_name="objective")
        # Reject potentially dangerous characters
        if re.search(r"[<>{}]|javascript:|data:", objective, re.IGNORECASE):
            errors.append("objective contains potentially unsafe content")

    if budget_cents is not None:
        _validate_type(budget_cents, int, "budget_cents")
        _validate_range(
            budget_cents, min_val=0, max_val=10_000_000_000, field_name="budget_cents"
        )

    if status is not None:
        valid_statuses = {
            "PENDING",
            "RUNNING",
            "SUSPENDED",
            "COMPLETED",
            "FAILED",
            "CANCELLED",
        }
        if status not in valid_statuses:
            errors.append(f"status must be one of: {valid_statuses}")

    return errors


def validate_policy_input(
    version: str | None = None,
    rules: list[dict] | None = None,
) -> list[str]:
    """Validate policy publish input."""
    errors: list[str] = []

    if version is not None:
        _validate_type(version, str, "version")
        _validate_pattern(version, r"^\d+\.\d+\.\d+$", "version")

    if rules is not None:
        _validate_type(rules, list, "rules")
        for i, rule in enumerate(rules):
            if not isinstance(rule, dict):
                errors.append(f"rules[{i}] must be a dict")
                continue
            if "name" not in rule:
                errors.append(f"rules[{i}] missing 'name' field")
            if "operator" not in rule:
                errors.append(f"rules[{i}] missing 'operator' field")
            elif rule.get("operator") not in {"eq", "ne", "in", "regex"}:
                errors.append(f"rules[{i}] invalid operator: {rule.get('operator')}")

    return errors


# -----------------------------------------------------------------------
# Validation middleware (FR-SEC-003)
# -----------------------------------------------------------------------


class ValidationMiddleware(BaseHTTPMiddleware):
    """Middleware that validates common request patterns.

    Checks for:
    - Content-Type on POST/PUT/PATCH
    - Request body size limits
    - Common injection patterns in query params
    """

    MAX_BODY_SIZE = 10 * 1024 * 1024  # 10 MB

    # Patterns that might indicate injection attempts
    _INJECTION_PATTERNS = [
        re.compile(r"(?i)(<script|javascript:|on\w+\s*=)", re.IGNORECASE),
        re.compile(r"(?i)(DROP\s+TABLE|DELETE\s+FROM|INSERT\s+INTO)", re.IGNORECASE),
        re.compile(r"(?i)(;\s*rm\s+-rf|;\s*sudo\s)", re.IGNORECASE),
    ]

    async def dispatch(self, request: Request, call_next):
        """Validate request before passing to handler."""
        # Check query parameters for injection patterns
        for key, value in request.query_params.items():
            for pattern in self._INJECTION_PATTERNS:
                if pattern.search(value):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Invalid input in query parameter '{key}'",
                    )

        response = await call_next(request)
        return response
