"""Venture Ledger - Joule-to-USD Conversion Utilities

Wraps: none (lightweight utility)

Provides conversion between joules (CIV-0100 internal unit) and USD (user-facing display).
ADR-003 Phase 1: schema alignment & UI conversion layer.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    pass


# ---------------------------------------------------------------------
# Rate model configuration
# ---------------------------------------------------------------------

# Default conversion rate: 1 joule = $0.01 USD (100 cents).
# Adjust via environment VENTURE_JOULES_PER_CENT or fully custom rate_model.
DEFAULT_JOULES_PER_CENT = Decimal("100")  # 100 joules == 1 cent
DEFAULT_CENTS_PER_JOULES = Decimal("1") / Decimal("100")  # 1 joule == $0.01


@dataclass(frozen=True, slots=True)
class JouleRateModel:
    """Immutable rate model for joule <-> USD conversion.

    Supports flat rate (default) or tiered rate by spend category.
    The tiered model enables per-category pricing without exposing
    internal joule accounting to end users.
    """

    base_joules_per_cent: Decimal = DEFAULT_JOULES_PER_CENT
    # Optional per-category multipliers (category -> multiplier applied to base rate).
    # A multiplier of 1.5 means API calls cost 50% more in joules than base.
    category_multipliers: dict[str, Decimal] | None = None
    # Optional time-of-day multipliers (hour -> multiplier).
    time_multipliers: dict[int, Decimal] | None = None
    # Metadata for audit.
    rate_version: str = "v1"
    effective_from: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    def __post_init__(self) -> None:
        if self.category_multipliers is None:
            object.__setattr__(self, "category_multipliers", {})
        if self.time_multipliers is None:
            object.__setattr__(self, "time_multipliers", {})

    def joules_per_cent(self, category: str | None = None) -> Decimal:
        """Return joules-per-cent rate, optionally adjusted by category multiplier."""
        base = self.base_joules_per_cent
        if category and category in (self.category_multipliers or {}):
            base = base * self.category_multipliers[category]
        return base

    def cents_from_joules(self, joules: int | Decimal) -> Decimal:
        """Convert joules -> cents (user-facing USD)."""
        j = Decimal(str(joules))
        return (j / self.base_joules_per_cent).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    def joules_from_cents(self, cents: int | Decimal) -> Decimal:
        """Convert cents (user-facing USD) -> joules (internal ledger)."""
        c = Decimal(str(cents))
        return c * self.base_joules_per_cent


# Global singleton — override via configure_joule_rates()
_rate_model: JouleRateModel = JouleRateModel()


def configure_joule_rates(
    *,
    base_joules_per_cent: str | Decimal | None = None,
    category_multipliers: dict[str, Decimal] | None = None,
    time_multipliers: dict[int, Decimal] | None = None,
    rate_version: str | None = None,
) -> JouleRateModel:
    """Configure the global rate model. Call once at startup from settings."""
    global _rate_model
    kw: dict[str, object] = {}
    if base_joules_per_cent is not None:
        kw["base_joules_per_cent"] = Decimal(str(base_joules_per_cent))
    if category_multipliers is not None:
        kw["category_multipliers"] = category_multipliers
    if time_multipliers is not None:
        kw["time_multipliers"] = time_multipliers
    if rate_version is not None:
        kw["rate_version"] = rate_version
    _rate_model = JouleRateModel(**kw)  # type: ignore[arg-type]
    return _rate_model


def current_rate_model() -> JouleRateModel:
    """Return the current global rate model."""
    return _rate_model


# ---------------------------------------------------------------------
# Public conversion API
# ---------------------------------------------------------------------


def joules_to_usd(joules: int | Decimal, *, category: str | None = None) -> Decimal:
    """Convert joules to USD cents for UI display.

    Args:
        joules: Amount in joules (integer or Decimal).
        category: Optional spend category for tiered-rate pricing.

    Returns:
        Decimal cents (e.g. Decimal("5.25") for $5.25).

    Example:
        >>> joules_to_usd(500)
        Decimal('5.00')
        >>> joules_to_usd(500, category="api_calls")
        Decimal('5.00')
    """
    model = _rate_model
    effective_joules_per_cent = (
        model.joules_per_cent(category) if category else model.base_joules_per_cent
    )
    j = Decimal(str(joules))
    return (j / effective_joules_per_cent).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def usd_to_joules(cents: int | Decimal, *, category: str | None = None) -> Decimal:
    """Convert USD cents to joules for ledger recording.

    Args:
        cents: Amount in cents (e.g. 525 for $5.25).
        category: Optional spend category for tiered-rate pricing.

    Returns:
        Decimal joules (internal ledger unit).

    Example:
        >>> usd_to_joules(525)
        Decimal('52500')
    """
    model = _rate_model
    effective_joules_per_cent = (
        model.joules_per_cent(category) if category else model.base_joules_per_cent
    )
    c = Decimal(str(cents))
    return (c * effective_joules_per_cent).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def format_joules_for_display(joules: int | Decimal) -> str:
    """Format joules as a human-readable string (e.g. '1,234.56 J')."""
    j = Decimal(str(joules))
    return f"{j:,.2f} J"


def format_usd_for_display(cents: int | Decimal) -> str:
    """Format cents as a USD string (e.g. '$12.34')."""
    c = Decimal(str(cents)) / Decimal("100")
    return f"${c:,.2f}"


# ---------------------------------------------------------------------
# Exports
# ---------------------------------------------------------------------
__all__ = [
    "JouleRateModel",
    "configure_joule_rates",
    "current_rate_model",
    "joules_to_usd",
    "usd_to_joules",
    "format_joules_for_display",
    "format_usd_for_display",
]
