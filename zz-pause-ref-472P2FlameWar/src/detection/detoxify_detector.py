"""Detoxify-based toxicity detection (specialized ML model, free, local)."""
from __future__ import annotations

from typing import Dict, Any
import logging

logger = logging.getLogger(__name__)

# Optional dependency
try:
    from detoxify import Detoxify
    _DETOXIFY_AVAILABLE = True
except ImportError:
    _DETOXIFY_AVAILABLE = False


class DetoxifyDetector:
    """
    Detoxify toxicity detector using unbiased model.

    Models: original, unbiased, multilingual
    Accuracy: 92-95% on Jigsaw datasets
    Speed: <0.5s on CPU
    Cost: Free (local)

    Toxicity types:
    - toxic, severe_toxic, obscene, threat, insult, identity_hate
    """

    def __init__(self, model: str = 'unbiased'):
        """
        Initialize Detoxify detector.

        Args:
            model: 'original', 'unbiased', or 'multilingual'
        """
        if not _DETOXIFY_AVAILABLE:
            raise ImportError("Detoxify not installed. Run: pip install detoxify")

        self.model_name = model
        self.model = Detoxify(model)
        logger.info("Detoxify loaded: model=%s", model)

    def available(self) -> bool:
        """Check if Detoxify is available."""
        return _DETOXIFY_AVAILABLE

    def detect_thread(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        """
        Detect toxicity in a thread.

        Args:
            thread: Thread with comments

        Returns:
            Detection result with score, is_flame_war, per_comment scores
        """
        comments = thread.get("comments", [])
        if not comments:
            return {
                "score": 0.0,
                "is_flame_war": False,
                "signals": {"error": "no_comments"},
                "method": "detoxify"
            }

        # Score each comment
        per_comment_scores = []
        for comment in comments:
            text = comment.get("text", "")
            if not text or len(text.strip()) == 0:
                per_comment_scores.append({
                    "toxic": 0.0,
                    "severe_toxic": 0.0,
                    "obscene": 0.0,
                    "threat": 0.0,
                    "insult": 0.0,
                    "identity_hate": 0.0
                })
                continue

            try:
                scores = self.model.predict(text)
                per_comment_scores.append(scores)
            except Exception as e:
                logger.error("Detoxify prediction failed for comment: %s", e)
                per_comment_scores.append({
                    "toxic": 0.0,
                    "severe_toxic": 0.0,
                    "obscene": 0.0,
                    "threat": 0.0,
                    "insult": 0.0,
                    "identity_hate": 0.0
                })

        # Aggregate scores (note: keys are 'toxicity' not 'toxic', etc.)
        if per_comment_scores:
            max_toxic = max(float(s.get('toxicity', 0)) for s in per_comment_scores)
            avg_toxic = sum(float(s.get('toxicity', 0)) for s in per_comment_scores) / len(per_comment_scores)

            # Count highly toxic comments
            toxic_comments = sum(1 for s in per_comment_scores if float(s.get('toxicity', 0)) > 0.5)

            # Aggregate other types
            max_severe = max(float(s.get('severe_toxicity', 0)) for s in per_comment_scores)
            max_threat = max(float(s.get('threat', 0)) for s in per_comment_scores)
            max_insult = max(float(s.get('insult', 0)) for s in per_comment_scores)
        else:
            max_toxic = 0.0
            avg_toxic = 0.0
            toxic_comments = 0
            max_severe = 0.0
            max_threat = 0.0
            max_insult = 0.0

        # Decision logic
        is_flame_war = max_toxic > 0.7 or (avg_toxic > 0.5 and toxic_comments >= 2)

        return {
            "score": float(max_toxic),
            "is_flame_war": bool(is_flame_war),
            "signals": {
                "max_toxic": float(max_toxic),
                "avg_toxic": float(avg_toxic),
                "toxic_comments": toxic_comments,
                "max_severe_toxic": float(max_severe),
                "max_threat": float(max_threat),
                "max_insult": float(max_insult),
                "per_comment_scores": per_comment_scores
            },
            "method": f"detoxify_{self.model_name}",
            "model": f"detoxify/{self.model_name}"
        }


def detect_thread_detoxify(thread: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convenience function for Detoxify detection.

    Args:
        thread: Thread to analyze

    Returns:
        Detection result
    """
    if not _DETOXIFY_AVAILABLE:
        return {
            "score": 0.0,
            "is_flame_war": False,
            "signals": {"error": "detoxify_not_installed"},
            "method": "fallback"
        }

    try:
        detector = DetoxifyDetector()
        return detector.detect_thread(thread)
    except Exception as e:
        logger.error("Detoxify detection failed: %s", e)
        return {
            "score": 0.0,
            "is_flame_war": False,
            "signals": {"error": str(e)},
            "method": "detoxify_error"
        }
