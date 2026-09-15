from __future__ import annotations
from typing import Dict, Any, List, Optional, Tuple

# Optional heavy deps
try:  # pragma: no cover - optional dependency
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
    import torch
    _TRANSFORMERS = True
except Exception:  # pragma: no cover - optional
    AutoTokenizer = None  # type: ignore
    AutoModelForSequenceClassification = None  # type: ignore
    torch = None  # type: ignore
    _TRANSFORMERS = False

from .emotion_cache import EmotionCache

# Default model (distilbert-go-emotions-student - correct model name)
_DEFAULT_MODEL = "joeddav/distilbert-base-uncased-go-emotions-student"

# GoEmotions has 27/28 labels depending on mapping; using 28-category variant
_GOEMO_LABELS = [
    # Order should match model.config.id2label when possible; used as fallback names
    "admiration","amusement","anger","annoyance","approval","caring","confusion","curiosity",
    "desire","disappointment","disapproval","disgust","embarrassment","excitement","fear","gratitude",
    "grief","joy","love","nervousness","optimism","pride","realization","relief","remorse","sadness",
    "surprise","neutral",
]

# Simple valence/arousal mapping (heuristic). Range: v in [-1,1], a in [0,1].
_VA_MAP: Dict[str, Tuple[float, float]] = {
    "admiration": (0.6, 0.5),
    "amusement": (0.7, 0.6),
    "anger": (-0.8, 0.9),
    "annoyance": (-0.5, 0.6),
    "approval": (0.6, 0.4),
    "caring": (0.5, 0.4),
    "confusion": (-0.2, 0.5),
    "curiosity": (0.2, 0.5),
    "desire": (0.4, 0.6),
    "disappointment": (-0.6, 0.4),
    "disapproval": (-0.6, 0.6),
    "disgust": (-0.9, 0.7),
    "embarrassment": (-0.5, 0.5),
    "excitement": (0.7, 0.8),
    "fear": (-0.7, 0.9),
    "gratitude": (0.8, 0.5),
    "grief": (-0.9, 0.6),
    "joy": (0.9, 0.7),
    "love": (0.8, 0.6),
    "nervousness": (-0.4, 0.7),
    "optimism": (0.7, 0.5),
    "pride": (0.6, 0.6),
    "realization": (0.3, 0.4),
    "relief": (0.5, 0.3),
    "remorse": (-0.7, 0.5),
    "sadness": (-0.8, 0.4),
    "surprise": (0.0, 0.7),
    "neutral": (0.0, 0.2),
}


class GoEmotions:
    def __init__(self, model_name: str = _DEFAULT_MODEL, device: Optional[str] = None, cache_db: str = ".emotion_cache.db") -> None:
        self.available = _TRANSFORMERS
        self.model_name = model_name
        self.cache = EmotionCache(cache_db)
        self.labels = list(_GOEMO_LABELS)
        self.device = device or ("cuda" if _TRANSFORMERS and torch and torch.cuda.is_available() else "cpu")
        self._tok = None
        self._model = None
        if self.available:
            try:
                self._tok = AutoTokenizer.from_pretrained(model_name)
                self._model = AutoModelForSequenceClassification.from_pretrained(model_name)
                if hasattr(self._model, "config") and getattr(self._model.config, "id2label", None):
                    # Align labels with model if provided
                    id2label = self._model.config.id2label
                    # Ensure label casing matches our map keys
                    self.labels = [str(id2label[i]).lower() for i in range(len(id2label))]
            except Exception:
                # Fallback gracefully
                self.available = False

    def _softmax(self, x):
        import math
        e = [math.exp(v - max(x)) for v in x]
        s = sum(e) or 1.0
        return [v / s for v in e]

    def classify_texts(self, texts: List[str], *, use_cache: bool = True, batch_size: int = 16) -> List[Dict[str, Any]]:
        """Classify a list of texts; returns list of dicts with label, confidence, valence, arousal, distribution."""
        results: List[Dict[str, Any]] = []
        # First try cache
        pending_idx: List[int] = []
        pending_texts: List[str] = []
        if use_cache:
            for i, t in enumerate(texts):
                cached = self.cache.get(t)
                if cached is not None:
                    results.append(cached)
                else:
                    results.append({})
                    pending_idx.append(i)
                    pending_texts.append(t)
        else:
            results = [{} for _ in texts]
            pending_idx = list(range(len(texts)))
            pending_texts = list(texts)

        # Model inference in batches
        if pending_texts and self.available and self._tok is not None and self._model is not None:
            try:
                self._model.eval()
                for start in range(0, len(pending_texts), batch_size):
                    chunk = pending_texts[start:start+batch_size]
                    inputs = self._tok(chunk, return_tensors="pt", padding=True, truncation=True, max_length=256)
                    if self.device == "cuda":
                        inputs = {k: v.to("cuda") for k, v in inputs.items()}
                        self._model.to("cuda")
                    with torch.no_grad():
                        out = self._model(**inputs)
                        logits = out.logits.detach().cpu().tolist()
                    for j, logit in enumerate(logits):
                        probs = self._softmax(logit)
                        dist = {self.labels[k]: float(p) for k, p in enumerate(probs) if k < len(self.labels)}
                        top_k = max(dist.items(), key=lambda kv: kv[1]) if dist else ("neutral", 1.0)
                        lab, conf = top_k
                        v, a = _VA_MAP.get(lab, (0.0, 0.2))
                        res = {"label": lab, "confidence": float(conf), "valence": float(v), "arousal": float(a), "distribution": dist}
                        # Write to cache
                        try:
                            self.cache.put(chunk[j], lab, conf, v, a, dist)
                        except Exception:
                            pass
                        # Place into results at the correct index
                        idx = pending_idx[start + j]
                        results[idx] = res
            except Exception:
                # If inference fails, fall through and mark as neutral for pending
                for k, t in enumerate(pending_texts):
                    idx = pending_idx[k]
                    results[idx] = {"label": "neutral", "confidence": 0.0, "valence": 0.0, "arousal": 0.2, "distribution": {"neutral": 1.0}}
        else:
            # Transformers not available: neutral fallback for pending
            for k, t in enumerate(pending_texts):
                idx = pending_idx[k]
                results[idx] = {"label": "neutral", "confidence": 0.0, "valence": 0.0, "arousal": 0.2, "distribution": {"neutral": 1.0}}

        return results

    def classify_thread(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        comments = thread.get("comments", []) or []
        texts = [str(c.get("text", "")) for c in comments]
        emos = self.classify_texts(texts, use_cache=True)
        per_comment: List[Dict[str, Any]] = []
        for c, e in zip(comments, emos):
            per_comment.append({
                "id": c.get("id"),
                "label": e.get("label"),
                "confidence": e.get("confidence"),
                "valence": e.get("valence"),
                "arousal": e.get("arousal"),
            })
        if per_comment:
            mean_v = sum(x["valence"] for x in per_comment) / len(per_comment)
            mean_a = sum(x["arousal"] for x in per_comment) / len(per_comment)
        else:
            mean_v = 0.0
            mean_a = 0.0
        peaks = [i for i, x in enumerate(per_comment) if x["arousal"] >= 0.8]
        return {
            "per_comment": per_comment,
            "thread_stats": {"mean_v": round(mean_v, 3), "mean_a": round(mean_a, 3), "peaks": peaks},
            "model": self.model_name if self.available else "rule",
        }

