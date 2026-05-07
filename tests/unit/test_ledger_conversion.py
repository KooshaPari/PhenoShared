"""Tests for venture.ledger.conversion module.

ADR-003 Phase 1: joules_to_usd() conversion function for UI.
"""

from decimal import Decimal

import pytest

from venture.ledger.conversion import (
    JouleRateModel,
    configure_joule_rates,
    current_rate_model,
    format_joules_for_display,
    format_usd_for_display,
    joules_to_usd,
    usd_to_joules,
)


class TestBasicConversion:
    """Basic joule <-> USD conversion tests."""

    def setup_method(self) -> None:
        """Reset global rate model before each test."""
        configure_joule_rates()

    def test_joules_to_usd_exact(self):
        """100 joules -> $1.00 (default rate: 100 joules = 1 cent)."""
        result = joules_to_usd(100)
        assert result == Decimal("1.00")

    def test_joules_to_usd_half_cent(self):
        """50 joules -> $0.50."""
        result = joules_to_usd(50)
        assert result == Decimal("0.50")

    def test_joules_to_usd_zero(self):
        """0 joules -> $0.00."""
        result = joules_to_usd(0)
        assert result == Decimal("0.00")

    def test_usd_to_joules_exact(self):
        """$1.00 -> 100 joules."""
        result = usd_to_joules(100)
        assert result == Decimal("10000")

    def test_usd_to_joules_fractional(self):
        """$0.50 -> 50 joules."""
        result = usd_to_joules(50)
        assert result == Decimal("5000")

    def test_roundtrip(self):
        """Convert joules -> cents -> joules is lossless at default rate."""
        original_joules = Decimal("12345")
        cents = joules_to_usd(original_joules)
        roundtripped = usd_to_joules(cents)
        assert roundtripped == original_joules


class TestTieredRateConversion:
    """Tests for tiered rate conversion by spend category."""

    def setup_method(self) -> None:
        configure_joule_rates()

    def test_joules_to_usd_with_category_multiplier(self):
        """Category multiplier adjusts the conversion rate.

        Multiplier is a factor on base_joules_per_cent.
        Base: 100 joules/cent. api_calls multiplier=2.0 -> 200 joules/cent.
        So 100 joules -> 100/200 = $0.50.
        """
        configure_joule_rates(
            category_multipliers={
                "api_calls": Decimal("2.0")
            }  # 2x base rate (200 J/cent)
        )
        # Base rate: 100 J/cent -> 100 J = $1.00
        # api_calls rate: 200 J/cent -> 100 J = $0.50
        result = joules_to_usd(100, category="api_calls")
        assert result == Decimal("0.50")

    def test_usd_to_joules_with_category_multiplier(self):
        """$1.00 -> more joules at 2x rate for api_calls."""
        configure_joule_rates(
            category_multipliers={"api_calls": Decimal("2.0")}  # 2x base rate
        )
        result = usd_to_joules(100, category="api_calls")  # $1.00
        assert result == Decimal("20000")  # 200 J/cent * 100 cents = 20,000 J

    def test_unknown_category_uses_base_rate(self):
        """Unknown category falls back to base rate."""
        configure_joule_rates()
        result = joules_to_usd(100, category="unknown_category")
        assert result == Decimal("1.00")


class TestDisplayFormatting:
    """Display formatting tests."""

    def test_format_joules_for_display(self):
        """Joules formatted with suffix and thousands separator."""
        assert format_joules_for_display(1234) == "1,234.00 J"
        assert format_joules_for_display(0) == "0.00 J"

    def test_format_usd_for_display(self):
        """USD formatted with dollar sign."""
        assert format_usd_for_display(525) == "$5.25"
        assert format_usd_for_display(0) == "$0.00"


class TestJouleRateModel:
    """Tests for JouleRateModel dataclass."""

    def test_default_rate_model(self):
        """Default rate model uses correct constants."""
        model = JouleRateModel()
        assert model.base_joules_per_cent == Decimal("100")
        assert model.joules_per_cent() == Decimal("100")

    def test_cents_from_joules(self):
        """JouleRateModel.cents_from_joules() converts correctly."""
        model = JouleRateModel()
        assert model.cents_from_joules(500) == Decimal("5.00")

    def test_joules_from_cents(self):
        """JouleRateModel.joules_from_cents() converts correctly."""
        model = JouleRateModel()
        assert model.joules_from_cents(500) == Decimal("50000")

    def test_rate_model_immutable(self):
        """Rate model is frozen (immutable)."""
        model = JouleRateModel()
        with pytest.raises(AttributeError):
            model.base_joules_per_cent = Decimal("200")


class TestGlobalRateConfiguration:
    """Tests for global rate model configuration."""

    def setup_method(self) -> None:
        configure_joule_rates()

    def test_configure_joule_rates(self):
        """configure_joule_rates() updates global model."""
        configure_joule_rates(base_joules_per_cent=Decimal("50"))
        assert current_rate_model().base_joules_per_cent == Decimal("50")
        # Verify conversion changed
        assert joules_to_usd(100) == Decimal("2.00")  # 100 / 50 = 2.00

    def test_current_rate_model_returns_singleton(self):
        """current_rate_model() returns the same object."""
        model1 = current_rate_model()
        model2 = current_rate_model()
        assert model1 is model2
