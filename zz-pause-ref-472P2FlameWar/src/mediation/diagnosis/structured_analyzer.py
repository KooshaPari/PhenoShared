"""Structured conflict diagnosis using LLM."""
from __future__ import annotations

from typing import Dict, Any
import json
import logging

from ...llm.clients.factory import send_with_fallback
from ..context.participant_analyzer import analyze_participants
from .conflict_patterns import detect_patterns, identify_escalation_points, identify_trigger_event

logger = logging.getLogger(__name__)


DIAGNOSIS_SYSTEM_PROMPT = """You are an expert conflict analyst specializing in online discourse.
Analyze conversations to identify conflict types, severity, root causes, and emotional dynamics.

Return strict JSON with this schema:
{
  "conflict_type": "technical_disagreement" | "personal_attack" | "ideology" | "misunderstanding" | "political" | "mixed",
  "severity": 0.0-1.0,
  "root_cause": {
    "primary_issue": "brief description",
    "secondary_issues": ["issue1", "issue2"]
  },
  "emotional_trajectory": {
    "start": {"anger": 0.0-1.0, "frustration": 0.0-1.0, "contempt": 0.0-1.0},
    "peak": {"anger": 0.0-1.0, "frustration": 0.0-1.0, "contempt": 0.0-1.0},
    "current": {"anger": 0.0-1.0, "frustration": 0.0-1.0, "contempt": 0.0-1.0}
  },
  "confidence": 0.0-1.0
}

Focus on:
1. Distinguishing substantive disagreements from personal attacks
2. Identifying whether conflict is escalating or de-escalating
3. Detecting underlying issues vs surface-level arguments
4. Assessing emotional intensity and trajectory
"""


def analyze_conflict(thread: Dict[str, Any]) -> Dict[str, Any]:
    """
    Perform structured conflict diagnosis.

    Args:
        thread: Thread data with comments

    Returns:
        Comprehensive conflict analysis with schema:
        {
            "conflict_type": str,
            "severity": float,
            "root_cause": {
                "trigger_event": str,
                "escalation_points": [int],
                "key_participants": [str],
                "primary_issue": str,
                "secondary_issues": [str]
            },
            "patterns": {
                "personal_attacks": int,
                "mutual_escalation": bool,
                "topic_drift": bool,
                "strawman_arguments": int,
                "ad_hominem": int,
                "false_dichotomy": bool
            },
            "emotional_trajectory": {
                "start": {"anger": float, "frustration": float, "contempt": float},
                "peak": {"anger": float, "frustration": float, "contempt": float},
                "current": {"anger": float, "frustration": float, "contempt": float}
            },
            "confidence": float
        }
    """
    comments = thread.get("comments", [])

    if not comments:
        return _empty_diagnosis()

    # Step 1: Analyze participants
    participant_analysis = analyze_participants(thread)

    # Step 2: Detect patterns using heuristics
    patterns = detect_patterns(thread, participant_analysis)

    # Step 3: Identify key events
    escalation_points = identify_escalation_points(comments)
    trigger_event = identify_trigger_event(comments)

    # Step 4: Use LLM for deep analysis
    llm_diagnosis = _llm_analyze(thread, patterns, participant_analysis)

    # Step 5: Combine heuristic and LLM analysis
    return {
        "conflict_type": llm_diagnosis.get("conflict_type", "mixed"),
        "severity": llm_diagnosis.get("severity", 0.5),
        "root_cause": {
            "trigger_event": trigger_event,
            "escalation_points": escalation_points,
            "key_participants": participant_analysis.get("main_actors", []),
            "primary_issue": llm_diagnosis.get("root_cause", {}).get("primary_issue", "Unknown"),
            "secondary_issues": llm_diagnosis.get("root_cause", {}).get("secondary_issues", []),
        },
        "patterns": patterns,
        "emotional_trajectory": llm_diagnosis.get("emotional_trajectory", {
            "start": {"anger": 0.3, "frustration": 0.4, "contempt": 0.2},
            "peak": {"anger": 0.7, "frustration": 0.8, "contempt": 0.6},
            "current": {"anger": 0.6, "frustration": 0.7, "contempt": 0.5},
        }),
        "confidence": llm_diagnosis.get("confidence", 0.6),
    }


def _llm_analyze(
    thread: Dict[str, Any],
    patterns: Dict[str, Any],
    participant_analysis: Dict[str, Any]
) -> Dict[str, Any]:
    """Use LLM to analyze conflict with deep understanding."""
    comments = thread.get("comments", [])

    # Build context
    thread_text = "\n".join(
        f"[{i+1}] {c.get('author', 'Unknown')}: {c.get('text', '')}"
        for i, c in enumerate(comments)
    )

    # Build analysis context
    context_parts = [
        f"Thread length: {len(comments)} comments",
        f"Participants: {participant_analysis.get('total_participants', 0)}",
        f"Main actors: {', '.join(participant_analysis.get('main_actors', [])[:3])}",
    ]

    if patterns.get("personal_attacks", 0) > 0:
        context_parts.append(f"Personal attacks detected: {patterns['personal_attacks']}")

    if patterns.get("mutual_escalation"):
        context_parts.append("Mutual escalation: Yes")

    if patterns.get("strawman_arguments", 0) > 0:
        context_parts.append(f"Strawman arguments: {patterns['strawman_arguments']}")

    context = "\n".join(context_parts)

    user_prompt = f"""Analyze this conversation for conflict diagnosis.

Context:
{context}

Conversation:
{thread_text}

Provide a structured diagnosis following the JSON schema specified in the system prompt.
Focus on:
1. What type of conflict is this?
2. How severe is it (0.0 = minor disagreement, 1.0 = severe flame war)?
3. What's the root cause (primary issue and any secondary issues)?
4. What's the emotional trajectory (how did emotions evolve)?

Return JSON only."""

    try:
        # Use send_with_fallback for provider fallback
        response, meta = send_with_fallback(
            messages=[
                {"role": "system", "content": DIAGNOSIS_SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.3,  # Lower temperature for more consistent analysis
            json=True,
            allow_fallback=True
        )

        content = response.get("content", "{}")
        data = json.loads(content) if isinstance(content, str) else content

        logger.info(
            "LLM diagnosis completed (provider=%s, model=%s)",
            meta.get("provider", "unknown"),
            meta.get("model", "unknown")
        )

        return data

    except Exception as e:
        logger.warning("LLM diagnosis failed, using heuristic: %s", e)
        # Fallback to heuristic-based diagnosis
        return _heuristic_diagnosis(patterns, participant_analysis, len(comments))


def _heuristic_diagnosis(
    patterns: Dict[str, Any],
    participant_analysis: Dict[str, Any],
    comment_count: int
) -> Dict[str, Any]:
    """Fallback heuristic-based diagnosis when LLM unavailable."""
    # Determine conflict type based on patterns
    if patterns.get("personal_attacks", 0) > 3:
        conflict_type = "personal_attack"
    elif patterns.get("strawman_arguments", 0) > 2:
        conflict_type = "misunderstanding"
    else:
        conflict_type = "technical_disagreement"

    # Calculate severity
    severity = min(1.0, (
        patterns.get("personal_attacks", 0) * 0.15 +
        (1.0 if patterns.get("mutual_escalation") else 0.0) * 0.3 +
        patterns.get("ad_hominem", 0) * 0.1 +
        min(0.3, comment_count / 30.0)  # Length contributes to severity
    ))

    # Determine primary issue
    if patterns.get("topic_drift"):
        primary_issue = "Discussion has drifted from original topic"
    elif patterns.get("mutual_escalation"):
        primary_issue = "Mutual escalation and personal attacks"
    else:
        primary_issue = "Disagreement on technical/substantive points"

    return {
        "conflict_type": conflict_type,
        "severity": round(severity, 2),
        "root_cause": {
            "primary_issue": primary_issue,
            "secondary_issues": ["Tone and communication style"] if severity > 0.5 else [],
        },
        "emotional_trajectory": {
            "start": {"anger": 0.2, "frustration": 0.3, "contempt": 0.1},
            "peak": {"anger": severity * 0.9, "frustration": severity, "contempt": severity * 0.7},
            "current": {"anger": severity * 0.8, "frustration": severity * 0.9, "contempt": severity * 0.6},
        },
        "confidence": 0.5,  # Lower confidence for heuristic
    }


def _empty_diagnosis() -> Dict[str, Any]:
    """Return empty diagnosis for threads with no comments."""
    return {
        "conflict_type": "none",
        "severity": 0.0,
        "root_cause": {
            "trigger_event": "No comments",
            "escalation_points": [],
            "key_participants": [],
            "primary_issue": "No conflict detected",
            "secondary_issues": [],
        },
        "patterns": {
            "personal_attacks": 0,
            "mutual_escalation": False,
            "topic_drift": False,
            "strawman_arguments": 0,
            "ad_hominem": 0,
            "false_dichotomy": False,
        },
        "emotional_trajectory": {
            "start": {"anger": 0.0, "frustration": 0.0, "contempt": 0.0},
            "peak": {"anger": 0.0, "frustration": 0.0, "contempt": 0.0},
            "current": {"anger": 0.0, "frustration": 0.0, "contempt": 0.0},
        },
        "confidence": 1.0,
    }
