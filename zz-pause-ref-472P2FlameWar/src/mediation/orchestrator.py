"""Mediation orchestrator with structured diagnosis and multi-strategy intervention."""
from __future__ import annotations

from typing import Dict, Any
import logging

from .diagnosis.structured_analyzer import analyze_conflict
from .intervention.strategy_selector import select_strategy
from .context.context_builder import build_context
from ..config.settings import settings

logger = logging.getLogger(__name__)


def mediate_with_diagnosis(
    thread: Dict[str, Any],
    detection: Dict[str, Any],
    use_structured: bool = True
) -> Dict[str, Any]:
    """
    Perform mediation with structured diagnosis and multi-strategy intervention.

    This is the main entry point for the enhanced mediation system.

    Args:
        thread: Thread data
        detection: Flame war detection results
        use_structured: Whether to use structured diagnosis (default True)

    Returns:
        {
            "diagnosis": {...},  # Comprehensive conflict diagnosis
            "context": {...},  # Aggregated context
            "intervention_plan": {...},  # Strategy selection
            "messages": [...],  # Mediation messages
            "confidence": float,
            "metadata": {...}  # Additional metadata
        }
    """
    # Check if structured mediation is enabled
    mediation_mode = getattr(settings, "MEDIATION_MODE", "auto")

    if mediation_mode == "simple" or not use_structured:
        # Fall back to simple mediation
        from .strategies.llm_mediator import mediate_llm
        return mediate_llm(thread, detection)

    try:
        # Step 1: Build context
        logger.debug("Building context for thread %s", thread.get("id", "unknown"))
        context = build_context(thread, include_history=True)

        # Step 2: Perform structured diagnosis
        logger.debug("Performing structured diagnosis")
        diagnosis = analyze_conflict(thread)

        # Step 3: Select and execute intervention strategy
        logger.debug("Selecting intervention strategy")
        intervention = select_strategy(thread, diagnosis, context)

        # Step 4: Format final response
        return {
            "diagnosis": diagnosis,
            "context": {
                "participants": context.get("participants", {}),
                "community_norms": context.get("community_norms", {}),
                "metadata": context.get("metadata", {}),
            },
            "intervention_plan": intervention.get("intervention_plan", {}),
            "messages": intervention.get("messages", []),
            "confidence": intervention.get("confidence", 0.5),
            "metadata": {
                "mediation_mode": "structured",
                "primary_strategy": intervention.get("intervention_plan", {}).get("primary_strategy"),
                "secondary_strategy": intervention.get("intervention_plan", {}).get("secondary_strategy"),
            }
        }

    except Exception as e:
        logger.error("Structured mediation failed, falling back to simple: %s", e)

        # Fall back to simple mediation
        from .strategies.llm_mediator import mediate_llm
        result = mediate_llm(thread, detection)

        # Add metadata to indicate fallback
        if isinstance(result, dict):
            result["metadata"] = {
                "mediation_mode": "simple_fallback",
                "error": str(e)
            }

        return result


def quick_mediate(thread: Dict[str, Any], detection: Dict[str, Any]) -> Dict[str, Any]:
    """
    Quick mediation without full diagnosis (for backwards compatibility).

    Args:
        thread: Thread data
        detection: Detection results

    Returns:
        Simple mediation response
    """
    from .strategies.llm_mediator import mediate_llm
    return mediate_llm(thread, detection)
