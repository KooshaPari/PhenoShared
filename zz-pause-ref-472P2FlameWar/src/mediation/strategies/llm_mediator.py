from __future__ import annotations
from typing import Dict, Any, List
import json

from ...llm.clients.factory import send_with_fallback
from ...config.settings import settings

SYS = (
    "You are a neutral, empathetic community mediator specializing in de-escalating online conflicts.\n"
    "Your goal: Help participants cool down and refocus on constructive dialogue.\n\n"
    "Return strict JSON with keys:\n"
    "- messages: array of {text, style, target_party?, reasoning}\n"
    "- rationale: brief explanation of approach\n"
    "- confidence: float 0-1 (how likely this will help)\n\n"
    "Principles:\n"
    "1. Stay neutral - never take sides\n"
    "2. Be specific - reference actual statements/behaviors\n"
    "3. Focus forward - what can participants do next\n"
    "4. Acknowledge emotions - validate feelings without judgment\n"
    "5. Suggest process - how to have better dialogue"
)

# Few-shot examples of good mediation
FEW_SHOTS: List[Dict[str, str]] = [
    {
        "role": "user",
        "content": (
            "Thread:\n"
            "- A: Your code is terrible\n"
            "- B: You're an idiot\n"
            "- A: This project is a disaster\n"
            "Signals: high_toxicity=True, personal_attacks=2, escalating=True"
        )
    },
    {
        "role": "assistant",
        "content": json.dumps({
            "messages": [
                {
                    "text": "I see frustration on both sides about the code quality. Let's pause and focus on specific technical concerns. A, can you point to 2-3 concrete issues? B, are there particular areas you'd like feedback on?",
                    "style": "neutral",
                    "reasoning": "Redirect from personal attacks to technical specifics"
                }
            ],
            "rationale": "Acknowledge frustration, redirect to constructive technical discussion",
            "confidence": 0.75
        })
    }
]


def build_messages(thread: Dict[str, Any], detection: Dict[str, Any]) -> List[Dict[str, str]]:
    comments = thread.get("comments", [])

    # Analyze participants for targeted mediation
    from ..context.participant_analyzer import analyze_participants
    participant_analysis = analyze_participants(thread)

    # Use full thread context (not just last 6)
    full_thread = "\n".join(f"- {c.get('text','')}" for c in comments)

    # Extract key signals from detection
    signals = detection.get("signals", {})
    score = detection.get("score", 0.0)
    is_flame = detection.get("is_flame_war", False)

    # Build rich context
    context_parts = [
        f"Flame war detected: {is_flame}",
        f"Severity score: {score:.2f}",
        f"Thread length: {len(comments)} comments",
        f"Participants: {participant_analysis['total_participants']}"
    ]

    # Add participant insights
    if participant_analysis.get("main_actors"):
        context_parts.append(f"Main participants: {', '.join(participant_analysis['main_actors'][:3])}")

    if participant_analysis.get("aggressors"):
        context_parts.append(f"Participants with toxic messages: {', '.join(participant_analysis['aggressors'])}")

    # Add specific signals if available
    if signals:
        if signals.get("personal_attacks"):
            context_parts.append(f"Personal attacks: {signals['personal_attacks']}")
        if signals.get("mutual_escalation"):
            context_parts.append("Pattern: Mutual escalation detected")
        if signals.get("hostility_trend"):
            context_parts.append("Pattern: Increasing hostility over time")

    context = "\n".join(context_parts)

    user = (
        "Analyze this conversation and craft 1-2 de-escalation messages.\n\n"
        "Context:\n"
        f"{context}\n\n"
        "Full conversation:\n"
        f"{full_thread}\n\n"
        "Requirements:\n"
        "- Reference specific statements (ground your suggestions)\n"
        "- Identify the core disagreement (separate from attacks)\n"
        "- Suggest concrete next steps\n"
        "- Be empathetic but firm if needed\n"
        "- Avoid taking sides or moralizing\n\n"
        "Return JSON only."
    )

    # Include few-shot examples for better quality
    msgs = [{"role": "system", "content": SYS}, {"role": "user", "content": user}]
    # Add few-shots before final user message for better grounding
    return [msgs[0]] + FEW_SHOTS + [msgs[1]]


def mediate_llm(thread: Dict[str, Any], detection: Dict[str, Any]) -> Dict[str, Any]:
    # Stage-specific model override for mediation when using Ollama locally
    import os
    prev_ollama = getattr(settings, "OLLAMA_MODEL", None)
    override = os.environ.get("OLLAMA_MEDIATION_MODEL", "").strip()
    if override:
        try:
            setattr(settings, "OLLAMA_MODEL", override)
        except Exception:
            pass
    try:
        resp, meta = send_with_fallback(messages=build_messages(thread, detection), json=True, allow_fallback=True)
    finally:
        # Restore previous model to avoid leaking config across stages
        if override:
            try:
                setattr(settings, "OLLAMA_MODEL", prev_ollama)
            except Exception:
                pass
    content = resp.get("content") or "{}"
    try:
        data = json.loads(content)
        messages = data.get("messages", [])
        rationale = data.get("rationale", "")
        if not isinstance(messages, list):
            messages = []
        return {"messages": messages, "rationale": rationale}
    except Exception:
        return {"messages": [], "rationale": content}

