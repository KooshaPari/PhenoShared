from __future__ import annotations
from typing import Dict, Any, List
import re

POS = {"great", "good", "nice", "helpful", "thanks", "thank", "agree"}
NEG = {"bad", "terrible", "awful", "stupid", "idiot", "hate", "angry"}
TOKENIZER = re.compile(r"[A-Za-z']+")


def va_for_text(text: str) -> Dict[str, float]:
    tokens = [t.lower() for t in TOKENIZER.findall(text or "")]
    pos = sum(1 for t in tokens if t in POS)
    neg = sum(1 for t in tokens if t in NEG)
    exclam = text.count("!")
    # valence in [-1,1]
    v = 0.0
    if pos + neg > 0:
        v = (pos - neg) / (pos + neg)
    # arousal in [0,1], proxy by punctuation intensity
    a = min(1.0, 0.2 * exclam + 0.1 * len(tokens) / 50.0 + (1.0 - abs(v)) * 0.2)
    return {"valence": round(v, 3), "arousal": round(a, 3)}


def classify_thread(thread: Dict[str, Any]) -> Dict[str, Any]:
    pcs: List[Dict[str, Any]] = []
    comments = thread.get("comments", [])
    for c in comments:
        va = va_for_text(str(c.get("text", "")))
        pcs.append({"id": c.get("id", ""), **va})
    if pcs:
        mean_v = sum(x["valence"] for x in pcs) / len(pcs)
        mean_a = sum(x["arousal"] for x in pcs) / len(pcs)
    else:
        mean_v = 0.0
        mean_a = 0.0
    peaks = [i for i, x in enumerate(pcs) if x["arousal"] >= 0.8]
    return {
        "per_comment": pcs,
        "thread_stats": {"mean_v": round(mean_v, 3), "mean_a": round(mean_a, 3), "peaks": peaks},
    }

