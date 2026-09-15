"""Conflict diagnosis module for mediation engine."""
from __future__ import annotations

from .structured_analyzer import analyze_conflict
from .conflict_patterns import detect_patterns

__all__ = ["analyze_conflict", "detect_patterns"]
