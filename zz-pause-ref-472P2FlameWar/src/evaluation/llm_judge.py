from __future__ import annotations
from typing import Dict, Any, List
import json

from ..llm.clients.factory import send_with_fallback
from ..config.settings import settings

SYS = (
    "You are an impartial evaluator. Return JSON with keys: "
    "scores (object with floats 0..1), explanation (string)."
)


def build_messages(thread: Dict[str, Any], mediation: Dict[str, Any]) -> List[Dict[str, str]]:
    comments = thread.get("comments", [])
    sample = "\n".join(f"- {c.get('text','')}" for c in comments[-6:])
    msgs = mediation.get("messages", [])
    preview = "\n".join(f"* {m.get('text','')}" for m in msgs)
    user = (
        "Evaluate if these mediation messages likely de-escalate the thread.\n"
        "Return JSON only.\n"
        "Provide scores with keys: usefulness, civility, clarity (0..1).\n"
        f"Conversation sample:\n{sample}\n"
        f"Mediation messages:\n{preview}"
    )
    return [{"role": "system", "content": SYS}, {"role": "user", "content": user}]


def evaluate_llm(thread: Dict[str, Any], mediation: Dict[str, Any]) -> Dict[str, Any]:
    # Stage-specific model override for evaluation (judge) when using Ollama locally
    import os
    prev_ollama = getattr(settings, "OLLAMA_MODEL", None)
    override = os.environ.get("OLLAMA_JUDGE_MODEL", "").strip()
    if override:
        try:
            setattr(settings, "OLLAMA_MODEL", override)
        except Exception:
            pass
    try:
        resp, meta = send_with_fallback(messages=build_messages(thread, mediation), json=True, allow_fallback=True)
    finally:
        if override:
            try:
                setattr(settings, "OLLAMA_MODEL", prev_ollama)
            except Exception:
                pass
    content = resp.get("content") or "{}"
    try:
        data = json.loads(content)
        scores = data.get("scores", {})
        explanation = data.get("explanation", "")
        # coerce floats 0..1
        clean = {}
        for k in ("usefulness", "civility", "clarity"):
            try:
                v = float(scores.get(k, 0.0))
            except Exception:
                v = 0.0
            clean[k] = max(0.0, min(1.0, v))
        return {"scores": clean, "explanation": explanation}
    except Exception:
        return {"scores": {}, "explanation": content}

