"""Compatibility wrapper exposing ConfigSettings instance."""
from __future__ import annotations

from .config_settings import ConfigSettings

settings = ConfigSettings()

__all__ = ["settings", "ConfigSettings"]
