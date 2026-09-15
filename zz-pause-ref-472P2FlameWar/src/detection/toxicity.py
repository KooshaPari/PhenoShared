from __future__ import annotations
from typing import Dict, Any, List

# Lightweight toxicity scorer. Reuses heuristic token scoring for consistency.
from .heuristics import score_text


def score_thread_toxicity(thread: Dict[str, Any]) -> Dict[str, Any]:
    comments: List[Dict[str, Any]] = thread.get("comments", []) or []
    if not comments:
        return {"score": 0.0, "signals": {"per_comment_scores": []}}
    per_scores = [score_text(str(c.get("text", ""))) for c in comments]
    # Aggregate toxicity emphasizes tail risk: 0.7 * max + 0.3 * mean
    if per_scores:
        max_c = max(per_scores)
        avg_c = sum(per_scores) / len(per_scores)
        tox = min(1.0, 0.7 * max_c + 0.3 * avg_c)
    else:
        tox = 0.0
    return {
        "score": round(tox, 3),
        "signals": {"per_comment_scores": [round(x, 3) for x in per_scores]},
    }

