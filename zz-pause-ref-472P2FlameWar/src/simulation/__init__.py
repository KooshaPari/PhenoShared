"""User simulation module for mediation evaluation.

This module provides tools for simulating user responses to mediation interventions,
enabling automated evaluation of mediation effectiveness without requiring real users.
"""
from __future__ import annotations

from .user_simulator import (
    infer_persona,
    simulate_response,
    calculate_toxicity_reduction,
    batch_simulate_responses,
    evaluate_simulation_effectiveness,
)

__all__ = [
    "infer_persona",
    "simulate_response",
    "calculate_toxicity_reduction",
    "batch_simulate_responses",
    "evaluate_simulation_effectiveness",
]
