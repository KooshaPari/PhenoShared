from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import List, Optional, Tuple

try:
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    import torch
except Exception:  # noqa: BLE001
    AutoModelForSequenceClassification = None  # type: ignore
    AutoTokenizer = None  # type: ignore
    torch = None  # type: ignore

from .cleaner import clean_text

logger = logging.getLogger(__name__)


@dataclass
class AnalysisResult:
    sentiment: float
    toxicity: float


class SimpleAnalyzer:
    def __init__(self, enable_hf_models: bool = False) -> None:
        self.enable_hf_models = enable_hf_models and AutoTokenizer is not None
        self.sentiment_model_name = "cardiffnlp/twitter-roberta-base-sentiment"
        self.sentiment_tokenizer = None
        self.sentiment_model = None
        if self.enable_hf_models:
            try:
                self.sentiment_tokenizer = AutoTokenizer.from_pretrained(self.sentiment_model_name)
                self.sentiment_model = AutoModelForSequenceClassification.from_pretrained(self.sentiment_model_name)
                self.sentiment_model.eval()
                logger.info("Loaded sentiment model: %s", self.sentiment_model_name)
            except Exception as exc:  # noqa: BLE001
                logger.warning("Falling back to rule-based sentiment due to: %s", exc)
                self.enable_hf_models = False

    def score_sentiment(self, text: str) -> float:
        text = clean_text(text)
        if not text:
            return 0.0
        if not self.enable_hf_models or self.sentiment_model is None:
            # naive rule-based proxy: exclamation/negation heuristic
            neg = sum(text.lower().count(tok) for tok in ["hate", "stupid", "idiot", "dumb", "worst", "no", "n't"])
            pos = sum(text.lower().count(tok) for tok in ["love", "great", "smart", "best", "yes"])
            raw = pos - neg
            return max(-1.0, min(1.0, raw / 5.0))
        try:
            assert self.sentiment_tokenizer is not None and self.sentiment_model is not None
            inputs = self.sentiment_tokenizer(text, return_tensors="pt", truncation=True)
            with torch.no_grad():  # type: ignore[attr-defined]
                outputs = self.sentiment_model(**inputs)
            probs = outputs.logits.softmax(dim=-1)[0]
            # Map: [negative, neutral, positive] → scalar [-1, 0, +1]
            score = float(probs[2] - probs[0])
            return max(-1.0, min(1.0, score))
        except Exception as exc:  # noqa: BLE001
            logger.debug("Sentiment HF inference failed: %s", exc)
            return 0.0

    def score_toxicity(self, text: str) -> float:
        text = clean_text(text)
        if not text:
            return 0.0
        # simple lexical proxy; replace with Perspective API if enabled
        toxic_terms = [
            "idiot",
            "moron",
            "trash",
            "garbage",
            "shut up",
            "kill",
            "racist",
            "sexist",
            "nazi",
            "bigot",
        ]
        hits = sum(1 for term in toxic_terms if term in text.lower())
        exclaim = text.count("!")
        score = min(1.0, (hits * 0.2) + (exclaim * 0.05))
        return score

    def analyze(self, text: str) -> AnalysisResult:
        return AnalysisResult(sentiment=self.score_sentiment(text), toxicity=self.score_toxicity(text))


def aggregate_conversation_stats(comment_scores: List[AnalysisResult]) -> dict:
    if not comment_scores:
        return {"avg_sentiment": 0.0, "max_toxicity": 0.0, "escalation_index": 0.0}
    sentiments = [c.sentiment for c in comment_scores]
    toxicities = [c.toxicity for c in comment_scores]
    avg_sent = sum(sentiments) / len(sentiments)
    max_tox = max(toxicities)
    # naive escalation heuristic: last third vs first third avg sentiment drop
    n = len(sentiments)
    one_third = max(1, n // 3)
    early = sentiments[:one_third]
    late = sentiments[-one_third:]
    delta = (sum(late) / len(late)) - (sum(early) / len(early))
    # map negative delta to 0..1 escalation
    escalation = max(0.0, min(1.0, -delta))
    return {
        "avg_sentiment": round(avg_sent, 4),
        "max_toxicity": round(max_tox, 4),
        "escalation_index": round(escalation, 4),
    }
