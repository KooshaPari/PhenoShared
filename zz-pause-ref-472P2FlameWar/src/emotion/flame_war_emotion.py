"""Emotion Analysis Module for Flame War Detection

This module provides comprehensive emotion analysis for online conversations,
specifically designed for flame war detection and mediation. It uses GoEmotions
for fine-grained emotion classification and provides trajectory analysis to
detect emotional escalation patterns.

Key Features:
- Comment-level emotion classification using GoEmotions (28 emotions)
- Thread-level emotional trajectory analysis
- Escalation pattern detection (anger, disgust, hostility)
- Natural language emotion summaries for mediation prompts
- Efficient caching for batch processing

Author: Koosha Pari
Date: October 2025
"""

from __future__ import annotations
from typing import Dict, Any, List
import statistics

from .goemotions import GoEmotions
from .emotion_cache import EmotionCache


# Emotion categories for pattern detection
HOSTILE_EMOTIONS = {"anger", "annoyance", "disgust", "disapproval"}
DISTRESS_EMOTIONS = {"fear", "nervousness", "sadness", "disappointment", "grief"}
POSITIVE_EMOTIONS = {"joy", "amusement", "gratitude", "admiration", "love", "optimism"}


class FlameWarEmotionAnalyzer:
    """Main class for emotion analysis in flame war detection."""

    def __init__(self, model_name: str = "joeddav/distilbert-base-uncased-go-emotions-student",
                 cache_db: str = ".emotion_cache.db"):
        """Initialize analyzer with GoEmotions model and cache.

        Args:
            model_name: HuggingFace model identifier for GoEmotions
                       Default: joeddav/distilbert-base-uncased-go-emotions-student
            cache_db: Path to SQLite cache database
        """
        self.classifier = GoEmotions(model_name=model_name, cache_db=cache_db)
        self.cache = EmotionCache(cache_db)

    def analyze_comment_emotion(self, comment_text: str) -> Dict[str, Any]:
        """Classify emotions in a single comment using GoEmotions.

        Args:
            comment_text: Text content of the comment

        Returns:
            Dict containing:
                - label: Top emotion label
                - confidence: Probability of top label (0-1)
                - valence: Emotional valence (-1=negative, +1=positive)
                - arousal: Emotional intensity (0=calm, 1=intense)
                - distribution: Full emotion probability distribution
                - hostile: Whether comment contains hostile emotions
                - distress: Whether comment contains distress emotions
        """
        results = self.classifier.classify_texts([comment_text], use_cache=True)
        if not results:
            return self._neutral_result()

        result = results[0]
        dist = result.get("distribution", {})

        # Categorize emotions
        hostile_score = sum(dist.get(e, 0.0) for e in HOSTILE_EMOTIONS)
        distress_score = sum(dist.get(e, 0.0) for e in DISTRESS_EMOTIONS)
        positive_score = sum(dist.get(e, 0.0) for e in POSITIVE_EMOTIONS)

        return {
            "label": result.get("label", "neutral"),
            "confidence": result.get("confidence", 0.0),
            "valence": result.get("valence", 0.0),
            "arousal": result.get("arousal", 0.2),
            "distribution": dist,
            "hostile": hostile_score,
            "distress": distress_score,
            "positive": positive_score,
        }

    def analyze_thread_emotions(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze all comments in a thread for emotions.

        Args:
            thread: Thread dictionary with 'comments' list

        Returns:
            Dict containing:
                - per_comment: List of emotion results per comment
                - thread_stats: Aggregate statistics (means, peaks, trends)
                - model: Model identifier used
        """
        comments = thread.get("comments", [])
        if not comments:
            return {"per_comment": [], "thread_stats": {}, "model": self.classifier.model_name}

        # Batch classify all comments
        texts = [str(c.get("text", "")) for c in comments]
        emotions = self.classifier.classify_texts(texts, use_cache=True, batch_size=16)

        # Enrich with categorization
        per_comment: List[Dict[str, Any]] = []
        for i, (comment, emo) in enumerate(zip(comments, emotions)):
            dist = emo.get("distribution", {})
            hostile_score = sum(dist.get(e, 0.0) for e in HOSTILE_EMOTIONS)
            distress_score = sum(dist.get(e, 0.0) for e in DISTRESS_EMOTIONS)
            positive_score = sum(dist.get(e, 0.0) for e in POSITIVE_EMOTIONS)

            per_comment.append({
                "comment_id": comment.get("id"),
                "position": i,
                "label": emo.get("label", "neutral"),
                "confidence": emo.get("confidence", 0.0),
                "valence": emo.get("valence", 0.0),
                "arousal": emo.get("arousal", 0.2),
                "hostile": hostile_score,
                "distress": distress_score,
                "positive": positive_score,
            })

        # Calculate thread-level statistics
        thread_stats = self._calculate_thread_stats(per_comment)

        return {
            "per_comment": per_comment,
            "thread_stats": thread_stats,
            "model": self.classifier.model_name if self.classifier.available else "rule",
        }

    def analyze_thread_trajectory(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate emotional escalation trajectory in thread.

        Analyzes how emotions change over the course of the conversation,
        detecting patterns like increasing hostility, emotional peaks,
        and sustained negative affect.

        Args:
            thread: Thread dictionary with 'comments' list

        Returns:
            Dict containing:
                - escalation_score: Overall escalation measure (0-1)
                - trend: Direction of emotion change ("escalating", "de-escalating", "stable")
                - hostile_trend: Trend in hostile emotions
                - arousal_trend: Trend in emotional intensity
                - peaks: Indices of high-arousal comments
                - valleys: Indices of low-arousal comments
                - emotion_shifts: Major emotion category changes
        """
        emotion_data = self.analyze_thread_emotions(thread)
        per_comment = emotion_data.get("per_comment", [])

        if len(per_comment) < 2:
            return {
                "escalation_score": 0.0,
                "trend": "stable",
                "hostile_trend": 0.0,
                "arousal_trend": 0.0,
                "peaks": [],
                "valleys": [],
                "emotion_shifts": 0,
            }

        # Extract time series
        valences = [c["valence"] for c in per_comment]
        arousals = [c["arousal"] for c in per_comment]
        hostiles = [c["hostile"] for c in per_comment]

        # Calculate trends using simple linear regression
        hostile_trend = self._calculate_trend(hostiles)
        arousal_trend = self._calculate_trend(arousals)
        valence_trend = self._calculate_trend(valences)

        # Detect peaks and valleys (arousal > 75th percentile)
        if len(arousals) >= 4:
            arousal_threshold_high = statistics.quantiles(arousals, n=4)[2]  # 75th percentile
            arousal_threshold_low = statistics.quantiles(arousals, n=4)[0]   # 25th percentile
        else:
            arousal_threshold_high = max(arousals) * 0.75
            arousal_threshold_low = min(arousals) + (max(arousals) - min(arousals)) * 0.25

        peaks = [i for i, a in enumerate(arousals) if a >= arousal_threshold_high]
        valleys = [i for i, a in enumerate(arousals) if a <= arousal_threshold_low]

        # Count emotion category shifts
        emotion_shifts = self._count_emotion_shifts(per_comment)

        # Calculate overall escalation score
        # Combines: hostile trend, arousal trend, negative valence trend, peak density
        peak_density = len(peaks) / len(per_comment)
        escalation_score = (
            max(0, hostile_trend) * 0.4 +     # Weight hostile emotions heavily
            max(0, arousal_trend) * 0.3 +      # Rising intensity
            max(0, -valence_trend) * 0.2 +    # Declining positivity
            peak_density * 0.1                 # Frequency of high arousal
        )
        escalation_score = min(1.0, max(0.0, escalation_score))

        # Determine overall trend
        if escalation_score > 0.5:
            trend = "escalating"
        elif escalation_score < -0.2:
            trend = "de-escalating"
        else:
            trend = "stable"

        return {
            "escalation_score": round(escalation_score, 3),
            "trend": trend,
            "hostile_trend": round(hostile_trend, 3),
            "arousal_trend": round(arousal_trend, 3),
            "valence_trend": round(valence_trend, 3),
            "peaks": peaks,
            "valleys": valleys,
            "emotion_shifts": emotion_shifts,
        }

    def summarize_thread_emotions(self, thread: Dict[str, Any]) -> str:
        """Create natural language summary of emotional state for mediation.

        Generates a concise, human-readable summary of the thread's emotional
        dynamics suitable for inclusion in mediation prompts.

        Args:
            thread: Thread dictionary with 'comments' list

        Returns:
            Natural language summary string
        """
        emotion_data = self.analyze_thread_emotions(thread)
        trajectory = self.analyze_thread_trajectory(thread)

        stats = emotion_data.get("thread_stats", {})
        per_comment = emotion_data.get("per_comment", [])

        if not per_comment:
            return "No emotional content detected."

        # Extract key metrics
        mean_valence = stats.get("mean_valence", 0.0)
        mean_arousal = stats.get("mean_arousal", 0.0)
        mean_hostile = stats.get("mean_hostile", 0.0)
        dominant_emotion = stats.get("dominant_emotion", "neutral")
        escalation = trajectory.get("escalation_score", 0.0)
        trend = trajectory.get("trend", "stable")

        # Build summary components
        parts = []

        # Overall tone
        if mean_valence < -0.3:
            tone = "predominantly negative"
        elif mean_valence > 0.3:
            tone = "predominantly positive"
        else:
            tone = "mixed"
        parts.append(f"Emotional tone: {tone}")

        # Intensity
        if mean_arousal > 0.6:
            intensity = "high intensity"
        elif mean_arousal > 0.4:
            intensity = "moderate intensity"
        else:
            intensity = "low intensity"
        parts.append(f"{intensity}")

        # Dominant emotion if not neutral
        if dominant_emotion != "neutral" and stats.get("dominant_confidence", 0) > 0.3:
            parts.append(f"primary emotion: {dominant_emotion}")

        # Hostility warning
        if mean_hostile > 0.3:
            parts.append(f"hostile emotions present ({int(mean_hostile * 100)}%)")

        # Escalation pattern
        if escalation > 0.5:
            parts.append(f"conversation is {trend}")
        elif trend == "de-escalating":
            parts.append("conversation is cooling down")

        # Peak activity
        peak_count = len(trajectory.get("peaks", []))
        if peak_count > len(per_comment) * 0.3:
            parts.append(f"{peak_count} emotional peaks detected")

        return "; ".join(parts).capitalize() + "."

    def batch_analyze_emotions(self, threads: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Batch process multiple threads for emotions.

        Efficiently processes multiple threads, leveraging caching and
        batch classification.

        Args:
            threads: List of thread dictionaries

        Returns:
            List of analysis results, one per thread
        """
        results = []
        for thread in threads:
            analysis = {
                "thread_id": thread.get("id"),
                "emotions": self.analyze_thread_emotions(thread),
                "trajectory": self.analyze_thread_trajectory(thread),
                "summary": self.summarize_thread_emotions(thread),
            }
            results.append(analysis)
        return results

    # --- Helper Methods ---

    def _neutral_result(self) -> Dict[str, Any]:
        """Return neutral emotion result for edge cases."""
        return {
            "label": "neutral",
            "confidence": 0.0,
            "valence": 0.0,
            "arousal": 0.2,
            "distribution": {"neutral": 1.0},
            "hostile": 0.0,
            "distress": 0.0,
            "positive": 0.0,
        }

    def _calculate_thread_stats(self, per_comment: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Calculate aggregate statistics for thread."""
        if not per_comment:
            return {}

        valences = [c["valence"] for c in per_comment]
        arousals = [c["arousal"] for c in per_comment]
        hostiles = [c["hostile"] for c in per_comment]
        distresses = [c["distress"] for c in per_comment]
        positives = [c["positive"] for c in per_comment]

        # Find dominant emotion across thread
        all_labels = [c["label"] for c in per_comment]
        label_counts = {}
        for label in all_labels:
            label_counts[label] = label_counts.get(label, 0) + 1
        dominant = max(label_counts.items(), key=lambda x: x[1]) if label_counts else ("neutral", 0)

        return {
            "mean_valence": round(statistics.mean(valences), 3),
            "mean_arousal": round(statistics.mean(arousals), 3),
            "mean_hostile": round(statistics.mean(hostiles), 3),
            "mean_distress": round(statistics.mean(distresses), 3),
            "mean_positive": round(statistics.mean(positives), 3),
            "stdev_valence": round(statistics.stdev(valences), 3) if len(valences) > 1 else 0.0,
            "stdev_arousal": round(statistics.stdev(arousals), 3) if len(arousals) > 1 else 0.0,
            "dominant_emotion": dominant[0],
            "dominant_confidence": round(dominant[1] / len(all_labels), 3),
            "total_comments": len(per_comment),
        }

    def _calculate_trend(self, values: List[float]) -> float:
        """Calculate linear trend (slope) of a time series.

        Returns positive for increasing trend, negative for decreasing.
        """
        if len(values) < 2:
            return 0.0

        n = len(values)
        x_mean = (n - 1) / 2.0  # Mean of indices 0, 1, 2, ..., n-1
        y_mean = statistics.mean(values)

        numerator = sum((i - x_mean) * (values[i] - y_mean) for i in range(n))
        denominator = sum((i - x_mean) ** 2 for i in range(n))

        if denominator == 0:
            return 0.0

        slope = numerator / denominator
        return slope

    def _count_emotion_shifts(self, per_comment: List[Dict[str, Any]]) -> int:
        """Count significant shifts in emotion category."""
        if len(per_comment) < 2:
            return 0

        shifts = 0
        for i in range(1, len(per_comment)):
            prev = per_comment[i - 1]
            curr = per_comment[i]

            # Define category based on dominant emotion type
            prev_cat = self._emotion_category(prev)
            curr_cat = self._emotion_category(curr)

            if prev_cat != curr_cat:
                shifts += 1

        return shifts

    def _emotion_category(self, comment_emo: Dict[str, Any]) -> str:
        """Categorize comment into broad emotion type."""
        if comment_emo["hostile"] > 0.4:
            return "hostile"
        elif comment_emo["distress"] > 0.4:
            return "distress"
        elif comment_emo["positive"] > 0.4:
            return "positive"
        else:
            return "neutral"


# --- Convenience Functions ---

def analyze_comment_emotion(comment_text: str, cache_db: str = ".emotion_cache.db") -> Dict[str, Any]:
    """Classify emotions in a single comment using GoEmotions.

    Convenience function that creates analyzer on demand.
    """
    analyzer = FlameWarEmotionAnalyzer(cache_db=cache_db)
    return analyzer.analyze_comment_emotion(comment_text)


def analyze_thread_emotions(thread: Dict[str, Any], cache_db: str = ".emotion_cache.db") -> Dict[str, Any]:
    """Analyze all comments in a thread for emotions.

    Convenience function that creates analyzer on demand.
    """
    analyzer = FlameWarEmotionAnalyzer(cache_db=cache_db)
    return analyzer.analyze_thread_emotions(thread)


def analyze_thread_trajectory(thread: Dict[str, Any], cache_db: str = ".emotion_cache.db") -> Dict[str, Any]:
    """Calculate emotional escalation trajectory in thread.

    Convenience function that creates analyzer on demand.
    """
    analyzer = FlameWarEmotionAnalyzer(cache_db=cache_db)
    return analyzer.analyze_thread_trajectory(thread)


def summarize_thread_emotions(thread: Dict[str, Any], cache_db: str = ".emotion_cache.db") -> str:
    """Create natural language summary of emotional state.

    Convenience function that creates analyzer on demand.
    """
    analyzer = FlameWarEmotionAnalyzer(cache_db=cache_db)
    return analyzer.summarize_thread_emotions(thread)


def batch_analyze_emotions(threads: List[Dict[str, Any]], cache_db: str = ".emotion_cache.db") -> List[Dict[str, Any]]:
    """Batch process multiple threads for emotions.

    Convenience function that creates analyzer on demand.
    """
    analyzer = FlameWarEmotionAnalyzer(cache_db=cache_db)
    return analyzer.batch_analyze_emotions(threads)
