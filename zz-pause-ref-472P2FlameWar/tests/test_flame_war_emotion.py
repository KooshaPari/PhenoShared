"""Tests for flame_war_emotion module."""

import pytest
from src.emotion.flame_war_emotion import (
    FlameWarEmotionAnalyzer,
    analyze_comment_emotion,
    analyze_thread_emotions,
    analyze_thread_trajectory,
    summarize_thread_emotions,
    batch_analyze_emotions,
)


@pytest.fixture
def sample_thread():
    """Create a sample thread with escalating emotions."""
    return {
        "id": "test_thread_001",
        "community": "test",
        "comments": [
            {"id": "c1", "text": "I think we should consider both approaches.", "author": "user1"},
            {"id": "c2", "text": "That's a terrible idea. You clearly don't understand.", "author": "user2"},
            {"id": "c3", "text": "Actually, I have 10 years of experience. You're the one who's clueless.", "author": "user1"},
            {"id": "c4", "text": "You're an idiot. This whole thread is a waste of time.", "author": "user2"},
            {"id": "c5", "text": "Personal attacks won't help. Let's focus on the technical issues.", "author": "user3"},
        ]
    }


@pytest.fixture
def neutral_thread():
    """Create a neutral thread."""
    return {
        "id": "test_thread_002",
        "community": "test",
        "comments": [
            {"id": "c1", "text": "Here is the documentation for this feature.", "author": "user1"},
            {"id": "c2", "text": "Thanks for sharing that.", "author": "user2"},
            {"id": "c3", "text": "I found it helpful too.", "author": "user3"},
        ]
    }


def test_analyze_comment_emotion():
    """Test single comment emotion analysis."""
    # Hostile comment
    result = analyze_comment_emotion("You're an idiot and your code is garbage!")
    assert "label" in result
    assert "confidence" in result
    assert "valence" in result
    assert "arousal" in result
    assert "hostile" in result
    assert result["valence"] < 0  # Should be negative
    assert result["hostile"] > 0.3  # Should detect hostility

    # Positive comment
    result = analyze_comment_emotion("Great work! This is really helpful, thank you!")
    assert result["valence"] > 0  # Should be positive
    assert result["positive"] > 0.3  # Should detect positive emotion


def test_analyze_thread_emotions(sample_thread):
    """Test thread-level emotion analysis."""
    result = analyze_thread_emotions(sample_thread)

    assert "per_comment" in result
    assert "thread_stats" in result
    assert "model" in result

    # Check per-comment results
    assert len(result["per_comment"]) == 5
    for comment_emo in result["per_comment"]:
        assert "label" in comment_emo
        assert "valence" in comment_emo
        assert "arousal" in comment_emo
        assert "hostile" in comment_emo

    # Check thread stats
    stats = result["thread_stats"]
    assert "mean_valence" in stats
    assert "mean_arousal" in stats
    assert "mean_hostile" in stats
    assert "dominant_emotion" in stats


def test_analyze_thread_trajectory(sample_thread):
    """Test emotional trajectory analysis."""
    result = analyze_thread_trajectory(sample_thread)

    assert "escalation_score" in result
    assert "trend" in result
    assert "hostile_trend" in result
    assert "arousal_trend" in result
    assert "peaks" in result
    assert "valleys" in result
    assert "emotion_shifts" in result

    # Escalating thread should have high escalation score
    assert result["escalation_score"] > 0.3
    assert result["trend"] in ["escalating", "de-escalating", "stable"]


def test_analyze_neutral_trajectory(neutral_thread):
    """Test trajectory analysis on neutral thread."""
    result = analyze_thread_trajectory(neutral_thread)

    # Neutral thread should have low escalation
    assert result["escalation_score"] < 0.5
    assert result["hostile_trend"] <= 0.5


def test_summarize_thread_emotions(sample_thread, neutral_thread):
    """Test emotion summary generation."""
    # Escalating thread
    summary = summarize_thread_emotions(sample_thread)
    assert isinstance(summary, str)
    assert len(summary) > 0
    assert "." in summary  # Should be a sentence

    # Neutral thread
    summary = summarize_thread_emotions(neutral_thread)
    assert isinstance(summary, str)
    assert len(summary) > 0


def test_batch_analyze_emotions(sample_thread, neutral_thread):
    """Test batch processing of multiple threads."""
    threads = [sample_thread, neutral_thread]
    results = batch_analyze_emotions(threads)

    assert len(results) == 2
    for result in results:
        assert "thread_id" in result
        assert "emotions" in result
        assert "trajectory" in result
        assert "summary" in result


def test_analyzer_class():
    """Test FlameWarEmotionAnalyzer class directly."""
    analyzer = FlameWarEmotionAnalyzer(cache_db=":memory:")

    # Test single comment
    comment_result = analyzer.analyze_comment_emotion("This is great!")
    assert "label" in comment_result
    assert comment_result["valence"] > 0

    # Test thread
    thread = {
        "id": "test",
        "comments": [
            {"id": "c1", "text": "Hello"},
            {"id": "c2", "text": "World"},
        ]
    }
    thread_result = analyzer.analyze_thread_emotions(thread)
    assert len(thread_result["per_comment"]) == 2


def test_empty_thread():
    """Test handling of empty thread."""
    empty_thread = {"id": "empty", "comments": []}

    result = analyze_thread_emotions(empty_thread)
    assert result["per_comment"] == []
    assert result["thread_stats"] == {}

    trajectory = analyze_thread_trajectory(empty_thread)
    assert trajectory["escalation_score"] == 0.0
    assert trajectory["trend"] == "stable"

    summary = summarize_thread_emotions(empty_thread)
    assert "no emotional content" in summary.lower()


def test_single_comment_thread():
    """Test handling of single-comment thread."""
    single_thread = {
        "id": "single",
        "comments": [{"id": "c1", "text": "Just one comment here."}]
    }

    trajectory = analyze_thread_trajectory(single_thread)
    assert trajectory["escalation_score"] == 0.0
    assert trajectory["emotion_shifts"] == 0


def test_emotion_categories():
    """Test emotion categorization logic."""
    analyzer = FlameWarEmotionAnalyzer(cache_db=":memory:")

    # Test hostile detection
    hostile_result = analyzer.analyze_comment_emotion("I hate you, you're terrible!")
    assert hostile_result["hostile"] > 0.2

    # Test positive detection
    positive_result = analyzer.analyze_comment_emotion("I love this! Thank you so much!")
    assert positive_result["positive"] > 0.2


def test_trend_calculation():
    """Test trend calculation helper."""
    analyzer = FlameWarEmotionAnalyzer(cache_db=":memory:")

    # Increasing trend
    increasing = [0.1, 0.3, 0.5, 0.7, 0.9]
    trend = analyzer._calculate_trend(increasing)
    assert trend > 0

    # Decreasing trend
    decreasing = [0.9, 0.7, 0.5, 0.3, 0.1]
    trend = analyzer._calculate_trend(decreasing)
    assert trend < 0

    # Flat trend
    flat = [0.5, 0.5, 0.5, 0.5, 0.5]
    trend = analyzer._calculate_trend(flat)
    assert abs(trend) < 0.01


def test_cache_usage():
    """Test that caching works correctly."""
    analyzer = FlameWarEmotionAnalyzer(cache_db=":memory:")

    text = "This is a test comment for caching."

    # First call - should compute
    result1 = analyzer.analyze_comment_emotion(text)

    # Second call - should use cache
    result2 = analyzer.analyze_comment_emotion(text)

    # Results should be identical
    assert result1["label"] == result2["label"]
    assert result1["confidence"] == result2["confidence"]
    assert result1["valence"] == result2["valence"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
