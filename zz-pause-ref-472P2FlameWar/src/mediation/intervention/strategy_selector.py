"""Strategy selector: Choose best intervention strategy based on diagnosis."""
from __future__ import annotations

from typing import Dict, Any
import logging

from .reframe_strategy import ReframeStrategy
from .common_ground import CommonGroundStrategy
from .perspective_taking import PerspectiveTakingStrategy
from .process_strategy import ProcessStrategy
from .de_escalation import DeEscalationStrategy

logger = logging.getLogger(__name__)


def select_strategy(
    thread: Dict[str, Any],
    diagnosis: Dict[str, Any],
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Select best intervention strategy based on conflict diagnosis.

    Args:
        thread: Thread data
        diagnosis: Comprehensive conflict diagnosis
        context: Additional context (participant history, norms, etc.)

    Returns:
        {
            "diagnosis": {...},  # Original diagnosis
            "intervention_plan": {
                "primary_strategy": str,
                "secondary_strategy": str or None,
                "reasoning": str
            },
            "messages": [
                {
                    "strategy": str,
                    "text": str,
                    "target": str,
                    "timing": str,
                    "reasoning": str
                }
            ],
            "confidence": float
        }
    """
    # Extract key diagnosis features
    conflict_type = diagnosis.get("conflict_type", "mixed")
    severity = diagnosis.get("severity", 0.5)
    patterns = diagnosis.get("patterns", {})
    emotions = diagnosis.get("emotional_trajectory", {})
    current_emotions = emotions.get("current", {})

    # Determine strategy priorities based on conflict characteristics
    strategy_scores = _score_strategies(conflict_type, severity, patterns, current_emotions)

    # Sort strategies by score
    ranked_strategies = sorted(strategy_scores.items(), key=lambda x: x[1], reverse=True)

    # Select primary and secondary strategies
    primary_strategy = ranked_strategies[0][0]
    secondary_strategy = ranked_strategies[1][0] if len(ranked_strategies) > 1 and ranked_strategies[1][1] > 0.3 else None

    logger.info(
        "Strategy selection: primary=%s (%.2f), secondary=%s (%.2f)",
        primary_strategy,
        ranked_strategies[0][1],
        secondary_strategy,
        ranked_strategies[1][1] if secondary_strategy else 0.0
    )

    # Generate interventions
    messages = []
    overall_confidence = 0.0

    # Primary strategy
    primary_result = _execute_strategy(primary_strategy, thread, diagnosis, context)
    primary_messages = primary_result.get("messages", [])
    primary_confidence = primary_result.get("confidence", 0.5)

    for msg in primary_messages:
        messages.append({
            "strategy": primary_strategy,
            **msg
        })

    overall_confidence = primary_confidence

    # Secondary strategy (if applicable and confidence not too low)
    if secondary_strategy and primary_confidence < 0.9:
        secondary_result = _execute_strategy(secondary_strategy, thread, diagnosis, context)
        secondary_messages = secondary_result.get("messages", [])
        secondary_confidence = secondary_result.get("confidence", 0.5)

        # Add secondary messages (limit to 1-2 to avoid overwhelming)
        for msg in secondary_messages[:2]:
            messages.append({
                "strategy": secondary_strategy,
                **msg
            })

        # Combine confidences
        overall_confidence = (primary_confidence * 0.7 + secondary_confidence * 0.3)

    # Build reasoning
    reasoning = _build_reasoning(
        conflict_type,
        severity,
        patterns,
        primary_strategy,
        secondary_strategy,
        strategy_scores
    )

    return {
        "diagnosis": diagnosis,
        "intervention_plan": {
            "primary_strategy": primary_strategy,
            "secondary_strategy": secondary_strategy,
            "reasoning": reasoning,
            "strategy_scores": dict(ranked_strategies[:3])  # Top 3 for transparency
        },
        "messages": messages,
        "confidence": round(overall_confidence, 2)
    }


def _score_strategies(
    conflict_type: str,
    severity: float,
    patterns: Dict[str, Any],
    current_emotions: Dict[str, float]
) -> Dict[str, float]:
    """
    Score each strategy based on conflict characteristics.

    Returns:
        Dict mapping strategy name to score (0.0-1.0)
    """
    scores = {
        "de_escalation": 0.0,
        "reframe": 0.0,
        "common_ground": 0.0,
        "perspective_taking": 0.0,
        "process": 0.0,
    }

    # De-escalation scoring
    # High priority for high severity, high emotions, many attacks
    anger = current_emotions.get("anger", 0.0)
    current_emotions.get("frustration", 0.0)
    personal_attacks = patterns.get("personal_attacks", 0)

    if severity > 0.7 or anger > 0.7 or personal_attacks > 3:
        scores["de_escalation"] = 0.9
    elif severity > 0.5 or anger > 0.5 or personal_attacks > 1:
        scores["de_escalation"] = 0.6
    else:
        scores["de_escalation"] = 0.3

    # Reframe scoring
    # High priority for misunderstandings, strawman arguments, topic drift
    if conflict_type == "misunderstanding":
        scores["reframe"] = 0.8
    elif patterns.get("strawman_arguments", 0) > 1 or patterns.get("topic_drift"):
        scores["reframe"] = 0.75
    elif conflict_type in ("technical_disagreement", "mixed"):
        scores["reframe"] = 0.6
    else:
        scores["reframe"] = 0.4

    # Common ground scoring
    # High priority for ideological conflicts, polarization, us-vs-them
    if conflict_type in ("ideology", "political"):
        scores["common_ground"] = 0.85
    elif patterns.get("mutual_escalation"):
        scores["common_ground"] = 0.7
    elif severity < 0.6:  # Works better for moderate conflicts
        scores["common_ground"] = 0.65
    else:
        scores["common_ground"] = 0.5

    # Perspective-taking scoring
    # High priority for personal attacks, dehumanization, lack of empathy
    if conflict_type == "personal_attack":
        scores["perspective_taking"] = 0.8
    elif patterns.get("ad_hominem", 0) > 2:
        scores["perspective_taking"] = 0.75
    elif patterns.get("mutual_escalation") and severity < 0.8:
        scores["perspective_taking"] = 0.7
    else:
        scores["perspective_taking"] = 0.5

    # Process scoring
    # High priority for chaotic discussions, topic drift, many participants
    if patterns.get("topic_drift"):
        scores["process"] = 0.7
    elif patterns.get("mutual_escalation") and severity > 0.6:
        scores["process"] = 0.75
    elif conflict_type == "mixed":
        scores["process"] = 0.65
    else:
        scores["process"] = 0.4

    return scores


def _execute_strategy(
    strategy_name: str,
    thread: Dict[str, Any],
    diagnosis: Dict[str, Any],
    context: Dict[str, Any]
) -> Dict[str, Any]:
    """Execute a specific strategy."""
    strategies = {
        "de_escalation": DeEscalationStrategy(),
        "reframe": ReframeStrategy(),
        "common_ground": CommonGroundStrategy(),
        "perspective_taking": PerspectiveTakingStrategy(),
        "process": ProcessStrategy(),
    }

    strategy_obj = strategies.get(strategy_name)
    if not strategy_obj:
        logger.warning("Unknown strategy: %s", strategy_name)
        return {"messages": [], "confidence": 0.0}

    try:
        return strategy_obj.generate_intervention(thread, diagnosis, context)
    except Exception as e:
        logger.error("Strategy %s failed: %s", strategy_name, e)
        return {"messages": [], "confidence": 0.0}


def _build_reasoning(
    conflict_type: str,
    severity: float,
    patterns: Dict[str, Any],
    primary: str,
    secondary: str | None,
    scores: Dict[str, float]
) -> str:
    """Build human-readable reasoning for strategy selection."""
    parts = []

    # Describe conflict
    if severity > 0.7:
        parts.append(f"High-severity {conflict_type} conflict detected (severity={severity:.2f}).")
    elif severity > 0.5:
        parts.append(f"Moderate {conflict_type} conflict detected (severity={severity:.2f}).")
    else:
        parts.append(f"Low-severity {conflict_type} disagreement detected (severity={severity:.2f}).")

    # Describe key patterns
    if patterns.get("personal_attacks", 0) > 2:
        parts.append(f"Multiple personal attacks present ({patterns['personal_attacks']}).")

    if patterns.get("mutual_escalation"):
        parts.append("Mutual escalation detected between parties.")

    if patterns.get("topic_drift"):
        parts.append("Discussion has drifted from original topic.")

    # Explain primary strategy
    primary_score = scores.get(primary, 0.0)
    parts.append(f"Primary strategy: {primary} (score={primary_score:.2f}).")

    # Explain secondary if present
    if secondary:
        secondary_score = scores.get(secondary, 0.0)
        parts.append(f"Secondary strategy: {secondary} (score={secondary_score:.2f}).")

    return " ".join(parts)
