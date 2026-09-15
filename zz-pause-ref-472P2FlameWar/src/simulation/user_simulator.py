"""User simulator module for evaluating mediation effectiveness.

This module simulates how participants respond to mediation interventions,
allowing evaluation of different mediation strategies without real human subjects.
"""
from __future__ import annotations

from typing import Dict, Any, List, Optional
import logging
import json

from ..detection.heuristics import score_text
from ..llm.clients.factory import send_with_fallback
from ..utils.json_minify import extract_and_prettify_json

logger = logging.getLogger(__name__)

# Optional Detoxify support for continuous toxicity scoring
try:  # pragma: no cover - optional dependency
    from detoxify import Detoxify  # type: ignore
    _DETOXIFY_AVAILABLE = True
except Exception:  # pragma: no cover
    Detoxify = None  # type: ignore
    _DETOXIFY_AVAILABLE = False

_detox_model = None

def _score_text_continuous(text: str) -> float:
    """
    Prefer Detoxify 'toxicity' probability for nuanced scores when available,
    falling back to heuristic score_text otherwise.
    """
    if not text:
        return 0.0
    # Allow runtime override via env SIMULATION_TOXICITY_MODE=heuristic to force heuristic
    try:
        import os as _os
        mode = (_os.environ.get("SIMULATION_TOXICITY_MODE") or "").strip().lower()
        if mode == "heuristic":
            return float(score_text(text))
    except Exception:
        pass
    if _DETOXIFY_AVAILABLE:
        global _detox_model
        try:
            if _detox_model is None:
                _detox_model = Detoxify("unbiased")  # type: ignore[call-arg]
            scores = _detox_model.predict(text) or {}
            val = scores.get("toxicity")
            if isinstance(val, (float, int)):
                return float(max(0.0, min(1.0, val)))
        except Exception:
            # Fall through to heuristic
            pass
    # Heuristic fallback (coarser)
    try:
        return float(score_text(text))
    except Exception:
        return 0.0


def infer_persona(messages: List[str]) -> Dict[str, Any]:
    """Infer participant persona from their messages.

    Analyzes tone, patterns, and communication style to build a persona profile
    that can be used for realistic simulation.

    Args:
        messages: List of messages from a single participant

    Returns:
        Dictionary containing:
            - tone: aggressive, defensive, sarcastic, neutral
            - caps_usage: float (0-1, percentage of caps)
            - exclamation_frequency: int
            - avg_toxicity: float (0-1)
            - patterns: list of detected patterns
            - communication_style: brief description
    """
    if not messages:
        return {
            "tone": "neutral",
            "caps_usage": 0.0,
            "exclamation_frequency": 0,
            "avg_toxicity": 0.0,
            "patterns": [],
            "communication_style": "passive"
        }

    # Calculate toxicity statistics
    toxicity_scores = [score_text(msg) for msg in messages]
    avg_toxicity = sum(toxicity_scores) / len(toxicity_scores) if toxicity_scores else 0.0
    max_toxicity = max(toxicity_scores) if toxicity_scores else 0.0

    # Analyze writing patterns
    total_chars = sum(len(msg) for msg in messages)
    caps_chars = sum(sum(1 for c in msg if c.isupper()) for msg in messages)
    caps_usage = caps_chars / max(1, total_chars)

    exclamation_count = sum(msg.count('!') for msg in messages)
    exclamation_frequency = exclamation_count / len(messages)

    question_count = sum(msg.count('?') for msg in messages)

    # Detect patterns
    patterns = []
    if caps_usage > 0.15:
        patterns.append("excessive_caps")
    if exclamation_frequency > 1.5:
        patterns.append("high_exclamation")
    if avg_toxicity > 0.4:
        patterns.append("hostile_language")
    if max_toxicity > 0.7:
        patterns.append("personal_attacks")

    # Infer tone
    if avg_toxicity > 0.5 and exclamation_frequency > 1.0:
        tone = "aggressive"
    elif avg_toxicity > 0.3 and question_count < 1:
        tone = "defensive"
    elif any("?" in msg and avg_toxicity > 0.2 for msg in messages):
        tone = "sarcastic"
    else:
        tone = "neutral"

    # Communication style
    if caps_usage > 0.2 and exclamation_frequency > 2.0:
        style = "explosive"
    elif avg_toxicity > 0.4:
        style = "confrontational"
    elif len(messages) > 5 and avg_toxicity < 0.2:
        style = "engaged"
    else:
        style = "passive"

    return {
        "tone": tone,
        "caps_usage": round(caps_usage, 3),
        "exclamation_frequency": round(exclamation_frequency, 2),
        "avg_toxicity": round(avg_toxicity, 3),
        "max_toxicity": round(max_toxicity, 3),
        "patterns": patterns,
        "communication_style": style,
        "message_count": len(messages)
    }


def simulate_response(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    participant_role: str,
    persona: Optional[Dict] = None
) -> Dict[str, Any]:
    """Simulate participant response to mediation.

    Uses an LLM to generate a realistic response based on the participant's
    inferred persona and the mediation intervention.

    Args:
        thread: Thread context with comments
        mediation: Mediation intervention data
        participant_role: "aggressor", "victim", "bystander"
        persona: Pre-computed persona (if None, will infer from thread)

    Returns:
        Dictionary containing:
            - simulated_reply: generated response text
            - persona: persona used for simulation
            - emotional_state: predicted emotional state
            - receptiveness: 0-1 score of openness to mediation
    """
    comments = thread.get("comments", [])

    # Get participant's messages for persona inference
    if persona is None:
        # Find messages from the participant based on role
        # For simplicity, use last few comments if role is aggressor
        if participant_role == "aggressor":
            participant_msgs = [c.get("text", "") for c in comments[-3:]]
        else:
            participant_msgs = [c.get("text", "") for c in comments[:3]]

        persona = infer_persona(participant_msgs)

    # Extract mediation content
    mediation_messages = mediation.get("messages", [])
    if not mediation_messages:
        mediation_text = mediation.get("rationale", "Please try to be more civil.")
    else:
        mediation_text = "\n".join(m.get("text", "") for m in mediation_messages)

    # Build simulation prompt
    system_prompt = (
        "You are simulating a social media user's response to a mediation intervention. "
        "Generate a realistic reply that matches the user's communication style and emotional state. "
        "Return JSON with keys: reply (the actual response text), emotional_state (calm/frustrated/angry/defensive), "
        "receptiveness (0-1 float showing openness to mediation)."
    )

    # Build context about the conversation
    thread_context = "\n".join(
        f"- {c.get('text', '')[:200]}" for c in comments[-5:]
    )

    user_prompt = (
        f"Participant role: {participant_role}\n"
        f"Communication style: {persona.get('communication_style', 'neutral')}\n"
        f"Tone: {persona.get('tone', 'neutral')}\n"
        f"Patterns: {', '.join(persona.get('patterns', []))}\n"
        f"Recent toxicity: {persona.get('avg_toxicity', 0.0):.2f}\n\n"
        f"Recent conversation:\n{thread_context}\n\n"
        f"Mediation message:\n{mediation_text}\n\n"
        "Generate how this participant would realistically respond to this mediation. "
        "Consider their communication style, current emotional state, and the mediation approach. "
        "Return JSON only."
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt}
    ]

    try:
        resp, meta = send_with_fallback(
            messages=messages,
            json=True,
            temperature=0.7,  # Add some variability for realism
            allow_fallback=True
        )

        # Prefer parsed JSON if provided by client wrapper
        data: Dict[str, Any] = {}
        if isinstance(resp.get("parsed_json"), dict):
            data = resp.get("parsed_json")  # type: ignore[assignment]
            raw_content_preview = None
        else:
            # Derive content string from multiple possible shapes
            content_str: str = ""
            try:
                # 1) Direct 'content' (may be prettified JSON string)
                content_str = resp.get("content") or ""
                # 2) OpenAI-compatible chat shape
                if not content_str:
                    choices = resp.get("choices")
                    if isinstance(choices, list) and choices:
                        first = choices[0] or {}
                        msg = first.get("message") or {}
                        candidate = msg.get("content") or first.get("text") or ""
                        if isinstance(candidate, str):
                            content_str = candidate
            except Exception:
                content_str = ""
            raw_content_preview = (content_str[:160] if isinstance(content_str, str) else None)
            # Try parsing JSON robustly
            if isinstance(content_str, str) and content_str.strip():
                try:
                    # Direct parse
                    data = json.loads(content_str)
                except Exception:
                    # Extract JSON fragments if wrapped in text/code-fences
                    _, parsed = extract_and_prettify_json(content_str)
                    if isinstance(parsed, dict):
                        data = parsed
                    else:
                        data = {}
            else:
                data = {}

        # Extract reply with robust key fallbacks
        reply_text: str = ""
        if isinstance(data, dict):
            for key in ("reply", "simulated_reply", "response", "text", "message", "output"):
                val = data.get(key)
                if isinstance(val, str) and val.strip():
                    reply_text = val.strip()
                    break
        # As a last resort, if no JSON keys found but we have raw text content, use that
        if not reply_text and isinstance(raw_content_preview, str):
            # Use the full content_str (not just preview) if available
            try:
                # Rebuild full 'content_str' if we truncated above
                content_full = resp.get("content") or raw_content_preview
                if isinstance(content_full, str) and content_full.strip():
                    reply_text = content_full.strip()
            except Exception:
                pass

        # If still empty, synthesize a fallback based on persona
        if not reply_text:
            if persona.get("avg_toxicity", 0) > 0.5:
                reply_text = "Whatever. This is pointless."
                receptiveness = 0.2
                emotional_state = "angry"
            elif persona.get("tone") == "defensive":
                reply_text = "I'm just defending my point of view."
                receptiveness = 0.4
                emotional_state = "defensive"
            else:
                reply_text = "I understand. I'll try to be more constructive."
                receptiveness = 0.7
                emotional_state = "calm"
        else:
            # Use LLM-provided receptiveness if present, else heuristic default
            receptiveness = float(data.get("receptiveness", 0.5)) if isinstance(data, dict) else 0.5
            emotional_state = (data.get("emotional_state") if isinstance(data, dict) else None) or "neutral"

        return {
            "simulated_reply": reply_text,
            "persona": persona,
            "emotional_state": emotional_state,
            "receptiveness": receptiveness,
            "metadata": {
                "provider": meta.get("provider"),
                "model": meta.get("model"),
                "raw_content_preview": raw_content_preview,
            }
        }

    except Exception as e:
        logger.warning("Simulation failed, using fallback: %s", e)
        # Fallback response based on persona
        if persona.get("avg_toxicity", 0) > 0.5:
            fallback_reply = "Whatever. This is pointless."
            receptiveness = 0.2
        elif persona.get("tone") == "defensive":
            fallback_reply = "I'm just defending my point of view."
            receptiveness = 0.4
        else:
            fallback_reply = "I understand. I'll try to be more constructive."
            receptiveness = 0.7

        return {
            "simulated_reply": fallback_reply,
            "persona": persona,
            "emotional_state": "frustrated",
            "receptiveness": receptiveness,
            "metadata": {"fallback": True, "error": str(e)}
        }


def calculate_toxicity_reduction(
    simulated_reply: str,
    original_reply: str
) -> Dict[str, Any]:
    """Calculate toxicity metrics before/after mediation.

    Args:
        simulated_reply: Reply after mediation intervention
        original_reply: Original reply that would have been posted

    Returns:
        Dictionary containing:
            - original_toxicity: toxicity score before (0-1)
            - simulated_toxicity: toxicity score after (0-1)
            - absolute_reduction: difference in scores
            - relative_reduction: percentage reduction
            - effective: bool (reduction > 10%)
    """
    original_toxicity = _score_text_continuous(original_reply)
    simulated_toxicity = _score_text_continuous(simulated_reply)

    absolute_reduction = original_toxicity - simulated_toxicity

    # Calculate relative reduction (avoid division by zero)
    if original_toxicity > 0:
        relative_reduction = absolute_reduction / original_toxicity
    else:
        relative_reduction = 0.0

    # Effective if >10% reduction
    effective = relative_reduction > 0.10

    return {
        "original_toxicity": round(original_toxicity, 3),
        "simulated_toxicity": round(simulated_toxicity, 3),
        "absolute_reduction": round(absolute_reduction, 3),
        "relative_reduction": round(relative_reduction, 3),
        "effective": effective
    }


def batch_simulate_responses(
    threads: List[Dict],
    mediations: List[Dict]
) -> List[Dict]:
    """Simulate responses for multiple threads.

    Processes multiple thread/mediation pairs and generates simulated responses
    for each, useful for batch evaluation.

    Args:
        threads: List of thread dictionaries
        mediations: List of mediation dictionaries (must match threads)

    Returns:
        List of simulation results, one per thread
    """
    if len(threads) != len(mediations):
        raise ValueError(
            f"Mismatch: {len(threads)} threads but {len(mediations)} mediations"
        )

    results = []

    for idx, (thread, mediation) in enumerate(zip(threads, mediations)):
        logger.debug("Simulating response %d/%d", idx + 1, len(threads))

        try:
            # Get last comment as "original reply"
            comments = thread.get("comments", [])
            if not comments:
                logger.warning("Thread %s has no comments, skipping", thread.get("id"))
                continue

            # Assume last commenter is the one we're mediating with
            last_comment = comments[-1]
            original_reply = last_comment.get("text", "")

            # Infer persona from their messages
            author = last_comment.get("author")
            author_messages = [
                c.get("text", "") for c in comments
                if c.get("author") == author
            ]
            persona = infer_persona(author_messages)

            # Determine role (simple heuristic)
            if persona.get("avg_toxicity", 0) > 0.4:
                role = "aggressor"
            else:
                role = "participant"

            # Simulate response
            simulation = simulate_response(thread, mediation, role, persona)

            # Calculate toxicity reduction
            toxicity_metrics = calculate_toxicity_reduction(
                simulation.get("simulated_reply", ""),
                original_reply
            )

            # Combine results
            result = {
                "post_id": thread.get("id"),
                "participant_role": role,
                "mediation_mode": mediation.get("metadata", {}).get("primary_strategy", "unknown"),
                "simulated_reply": simulation.get("simulated_reply", ""),
                "original_next_message": original_reply,
                "toxicity_reduction": toxicity_metrics.get("relative_reduction", 0.0),
                "effective": toxicity_metrics.get("effective", False),
                "persona": persona,
                "emotional_state": simulation.get("emotional_state"),
                "receptiveness": simulation.get("receptiveness"),
                "metrics": toxicity_metrics
            }

            results.append(result)

        except Exception as e:
            logger.error("Failed to simulate thread %s: %s", thread.get("id"), e)
            continue

    return results


def evaluate_simulation_effectiveness(
    simulations: List[Dict]
) -> Dict[str, Any]:
    """Aggregate effectiveness statistics across simulations.

    Args:
        simulations: List of simulation results from batch_simulate_responses

    Returns:
        Dictionary with aggregate statistics:
            - total_simulations: count
            - effective_count: number with >10% reduction
            - effectiveness_rate: percentage effective
            - avg_toxicity_reduction: mean reduction
            - avg_receptiveness: mean receptiveness score
            - by_strategy: breakdown by mediation strategy
            - by_role: breakdown by participant role
    """
    if not simulations:
        return {
            "total_simulations": 0,
            "effective_count": 0,
            "effectiveness_rate": 0.0,
            "error": "No simulations provided"
        }

    total = len(simulations)
    effective = sum(1 for s in simulations if s.get("effective", False))
    effectiveness_rate = effective / total if total > 0 else 0.0

    # Calculate averages
    toxicity_reductions = [
        s.get("toxicity_reduction", 0.0) for s in simulations
    ]
    avg_reduction = sum(toxicity_reductions) / len(toxicity_reductions)

    receptiveness_scores = [
        s.get("receptiveness", 0.5) for s in simulations
        if s.get("receptiveness") is not None
    ]
    avg_receptiveness = (
        sum(receptiveness_scores) / len(receptiveness_scores)
        if receptiveness_scores else 0.5
    )

    # Breakdown by strategy
    by_strategy: Dict[str, Dict[str, Any]] = {}
    for sim in simulations:
        strategy = sim.get("mediation_mode", "unknown")
        if strategy not in by_strategy:
            by_strategy[strategy] = {
                "count": 0,
                "effective": 0,
                "total_reduction": 0.0
            }

        by_strategy[strategy]["count"] += 1
        if sim.get("effective", False):
            by_strategy[strategy]["effective"] += 1
        by_strategy[strategy]["total_reduction"] += sim.get("toxicity_reduction", 0.0)

    # Calculate rates for each strategy
    for strategy, stats in by_strategy.items():
        count = stats["count"]
        stats["effectiveness_rate"] = stats["effective"] / count if count > 0 else 0.0
        stats["avg_reduction"] = stats["total_reduction"] / count if count > 0 else 0.0

    # Breakdown by role
    by_role: Dict[str, Dict[str, Any]] = {}
    for sim in simulations:
        role = sim.get("participant_role", "unknown")
        if role not in by_role:
            by_role[role] = {
                "count": 0,
                "effective": 0,
                "total_reduction": 0.0
            }

        by_role[role]["count"] += 1
        if sim.get("effective", False):
            by_role[role]["effective"] += 1
        by_role[role]["total_reduction"] += sim.get("toxicity_reduction", 0.0)

    # Calculate rates for each role
    for role, stats in by_role.items():
        count = stats["count"]
        stats["effectiveness_rate"] = stats["effective"] / count if count > 0 else 0.0
        stats["avg_reduction"] = stats["total_reduction"] / count if count > 0 else 0.0

    return {
        "total_simulations": total,
        "effective_count": effective,
        "effectiveness_rate": round(effectiveness_rate, 3),
        "avg_toxicity_reduction": round(avg_reduction, 3),
        "avg_receptiveness": round(avg_receptiveness, 3),
        "by_strategy": by_strategy,
        "by_role": by_role,
        "summary": {
            "overall_success": effectiveness_rate > 0.5,
            "best_strategy": max(
                by_strategy.items(),
                key=lambda x: x[1]["effectiveness_rate"],
                default=("unknown", {})
            )[0] if by_strategy else "unknown",
            "most_receptive_role": max(
                by_role.items(),
                key=lambda x: x[1]["effectiveness_rate"],
                default=("unknown", {})
            )[0] if by_role else "unknown"
        }
    }
