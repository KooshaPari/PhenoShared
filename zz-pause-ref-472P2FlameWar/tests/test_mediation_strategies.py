"""Unit tests for mediation strategies."""
from __future__ import annotations

import pytest
from unittest.mock import patch

from src.mediation.diagnosis.structured_analyzer import analyze_conflict
from src.mediation.diagnosis.conflict_patterns import detect_patterns, identify_escalation_points
from src.mediation.intervention.reframe_strategy import ReframeStrategy
from src.mediation.intervention.common_ground import CommonGroundStrategy
from src.mediation.intervention.perspective_taking import PerspectiveTakingStrategy
from src.mediation.intervention.process_strategy import ProcessStrategy
from src.mediation.intervention.de_escalation import DeEscalationStrategy
from src.mediation.intervention.strategy_selector import select_strategy, _score_strategies
from src.mediation.context.context_builder import build_context
from src.mediation.context.community_norms import extract_community_norms
from src.mediation.orchestrator import mediate_with_diagnosis


@pytest.fixture
def sample_thread():
    """Sample thread with moderate conflict."""
    return {
        "id": "test-thread-1",
        "community": "r/programming",
        "comments": [
            {"id": "c1", "author": "UserA", "text": "This approach is inefficient."},
            {"id": "c2", "author": "UserB", "text": "Your suggestion won't work here."},
            {"id": "c3", "author": "UserA", "text": "You clearly don't understand the problem."},
            {"id": "c4", "author": "UserB", "text": "I understand it better than you do."},
        ]
    }


@pytest.fixture
def heated_thread():
    """Sample thread with high conflict."""
    return {
        "id": "test-thread-2",
        "community": "r/technology",
        "comments": [
            {"id": "c1", "author": "UserX", "text": "That's the dumbest idea I've ever heard."},
            {"id": "c2", "author": "UserY", "text": "You're an idiot. You don't know what you're talking about."},
            {"id": "c3", "author": "UserX", "text": "Screw you. Your opinion is worthless."},
            {"id": "c4", "author": "UserY", "text": "At least I'm not a moron like you."},
        ]
    }


@pytest.fixture
def sample_diagnosis():
    """Sample conflict diagnosis."""
    return {
        "conflict_type": "technical_disagreement",
        "severity": 0.6,
        "root_cause": {
            "trigger_event": "comment #1: dismissive tone",
            "escalation_points": [2, 3],
            "key_participants": ["UserA", "UserB"],
            "primary_issue": "Technical approach disagreement",
            "secondary_issues": ["Communication style"],
        },
        "patterns": {
            "personal_attacks": 2,
            "mutual_escalation": True,
            "topic_drift": False,
            "strawman_arguments": 0,
            "ad_hominem": 1,
            "false_dichotomy": False,
        },
        "emotional_trajectory": {
            "start": {"anger": 0.2, "frustration": 0.4, "contempt": 0.1},
            "peak": {"anger": 0.7, "frustration": 0.8, "contempt": 0.5},
            "current": {"anger": 0.6, "frustration": 0.7, "contempt": 0.4},
        },
        "confidence": 0.75,
    }


@pytest.fixture
def sample_context():
    """Sample context."""
    return {
        "participants": {
            "participant_stats": {
                "UserA": {"message_count": 2, "toxic_count": 1},
                "UserB": {"message_count": 2, "toxic_count": 1},
            },
            "main_actors": ["UserA", "UserB"],
            "aggressors": ["UserA", "UserB"],
            "total_participants": 2,
        },
        "community_norms": {
            "community_id": "r/programming",
            "values": ["technical accuracy", "professionalism"],
            "guidelines": ["Focus on technical merit"],
            "tone": "technical",
            "conflict_tolerance": "medium",
        },
        "topic": {
            "initial_topic": "Technical approach",
            "keywords": ["approach", "inefficient", "work"],
        },
        "metadata": {
            "thread_id": "test-thread-1",
            "comment_count": 4,
            "participant_count": 2,
        },
    }


class TestConflictPatterns:
    """Test conflict pattern detection."""

    def test_detect_patterns_basic(self, sample_thread):
        """Test basic pattern detection."""
        from src.mediation.context.participant_analyzer import analyze_participants

        participant_stats = analyze_participants(sample_thread)
        patterns = detect_patterns(sample_thread, participant_stats)

        assert isinstance(patterns, dict)
        assert "personal_attacks" in patterns
        assert "mutual_escalation" in patterns
        assert "topic_drift" in patterns

    def test_detect_patterns_personal_attacks(self, heated_thread):
        """Test detection of personal attacks."""
        from src.mediation.context.participant_analyzer import analyze_participants

        participant_stats = analyze_participants(heated_thread)
        patterns = detect_patterns(heated_thread, participant_stats)

        assert patterns["personal_attacks"] > 0

    def test_identify_escalation_points(self, heated_thread):
        """Test escalation point identification."""
        points = identify_escalation_points(heated_thread["comments"])

        assert isinstance(points, list)
        assert len(points) > 0


class TestStructuredAnalyzer:
    """Test structured conflict analyzer."""

    def test_analyze_conflict_basic(self, sample_thread):
        """Test basic conflict analysis."""
        diagnosis = analyze_conflict(sample_thread)

        assert isinstance(diagnosis, dict)
        assert "conflict_type" in diagnosis
        assert "severity" in diagnosis
        assert "root_cause" in diagnosis
        assert "patterns" in diagnosis
        assert "emotional_trajectory" in diagnosis

    def test_analyze_conflict_empty_thread(self):
        """Test analysis of empty thread."""
        empty_thread = {"id": "empty", "comments": []}
        diagnosis = analyze_conflict(empty_thread)

        assert diagnosis["conflict_type"] == "none"
        assert diagnosis["severity"] == 0.0

    @patch("src.mediation.diagnosis.structured_analyzer.send_with_fallback")
    def test_analyze_conflict_llm_fallback(self, mock_send, sample_thread):
        """Test LLM fallback on error."""
        mock_send.side_effect = Exception("LLM unavailable")

        diagnosis = analyze_conflict(sample_thread)

        # Should still return valid diagnosis using heuristic
        assert isinstance(diagnosis, dict)
        assert diagnosis["confidence"] < 0.7  # Heuristic has lower confidence


class TestReframeStrategy:
    """Test reframe intervention strategy."""

    def test_generate_intervention_basic(self, sample_thread, sample_diagnosis, sample_context):
        """Test basic reframe intervention."""
        strategy = ReframeStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        assert isinstance(result, dict)
        assert result["strategy"] == "reframe"
        assert "messages" in result
        assert "confidence" in result

    @patch("src.mediation.intervention.reframe_strategy.send_with_fallback")
    def test_generate_intervention_llm_fallback(self, mock_send, sample_thread, sample_diagnosis, sample_context):
        """Test fallback on LLM error."""
        mock_send.side_effect = Exception("LLM error")

        strategy = ReframeStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        # Should fall back to heuristic
        assert len(result["messages"]) > 0
        assert result["confidence"] < 0.7


class TestCommonGroundStrategy:
    """Test common ground strategy."""

    def test_generate_intervention(self, sample_thread, sample_diagnosis, sample_context):
        """Test common ground intervention."""
        strategy = CommonGroundStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        assert result["strategy"] == "common_ground"
        assert isinstance(result["messages"], list)


class TestPerspectiveTakingStrategy:
    """Test perspective-taking strategy."""

    def test_generate_intervention(self, sample_thread, sample_diagnosis, sample_context):
        """Test perspective-taking intervention."""
        strategy = PerspectiveTakingStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        assert result["strategy"] == "perspective_taking"
        assert isinstance(result["messages"], list)


class TestProcessStrategy:
    """Test process strategy."""

    def test_generate_intervention(self, sample_thread, sample_diagnosis, sample_context):
        """Test process intervention."""
        strategy = ProcessStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        assert result["strategy"] == "process"
        assert isinstance(result["messages"], list)


class TestDeEscalationStrategy:
    """Test de-escalation strategy."""

    def test_generate_intervention_moderate(self, sample_thread, sample_diagnosis, sample_context):
        """Test de-escalation for moderate conflict."""
        strategy = DeEscalationStrategy()
        result = strategy.generate_intervention(sample_thread, sample_diagnosis, sample_context)

        assert result["strategy"] == "de_escalation"
        assert isinstance(result["messages"], list)

    def test_generate_intervention_severe(self, heated_thread, sample_context):
        """Test de-escalation for severe conflict."""
        severe_diagnosis = {
            "conflict_type": "personal_attack",
            "severity": 0.9,
            "patterns": {"personal_attacks": 5, "mutual_escalation": True},
            "emotional_trajectory": {
                "current": {"anger": 0.9, "frustration": 0.9, "contempt": 0.8}
            },
        }

        strategy = DeEscalationStrategy()
        result = strategy.generate_intervention(heated_thread, severe_diagnosis, sample_context)

        assert len(result["messages"]) > 0


class TestStrategySelector:
    """Test strategy selection logic."""

    def test_score_strategies_high_severity(self):
        """Test strategy scoring for high severity conflict."""
        scores = _score_strategies(
            conflict_type="personal_attack",
            severity=0.8,
            patterns={"personal_attacks": 5, "mutual_escalation": True},
            current_emotions={"anger": 0.9, "frustration": 0.8, "contempt": 0.7}
        )

        # De-escalation should score highest for high severity
        assert scores["de_escalation"] > 0.7

    def test_score_strategies_misunderstanding(self):
        """Test strategy scoring for misunderstanding."""
        scores = _score_strategies(
            conflict_type="misunderstanding",
            severity=0.5,
            patterns={"strawman_arguments": 3, "topic_drift": True},
            current_emotions={"anger": 0.4, "frustration": 0.5, "contempt": 0.2}
        )

        # Reframe should score highest for misunderstandings
        assert scores["reframe"] > 0.6

    def test_select_strategy(self, sample_thread, sample_diagnosis, sample_context):
        """Test complete strategy selection."""
        result = select_strategy(sample_thread, sample_diagnosis, sample_context)

        assert "intervention_plan" in result
        assert "messages" in result
        assert "confidence" in result
        assert result["intervention_plan"]["primary_strategy"] is not None


class TestContextBuilder:
    """Test context building."""

    def test_build_context_basic(self, sample_thread):
        """Test basic context building."""
        context = build_context(sample_thread)

        assert "participants" in context
        assert "community_norms" in context
        assert "topic" in context
        assert "metadata" in context

    def test_extract_community_norms(self, sample_thread):
        """Test community norms extraction."""
        norms = extract_community_norms(sample_thread)

        assert "community_id" in norms
        assert "values" in norms
        assert norms["community_id"] == "r/programming"


class TestMediationOrchestrator:
    """Test complete mediation orchestrator."""

    def test_mediate_with_diagnosis(self, sample_thread):
        """Test full mediation with diagnosis."""
        detection = {"is_flame_war": True, "score": 0.7}

        result = mediate_with_diagnosis(sample_thread, detection)

        assert isinstance(result, dict)
        # Should have either structured or fallback response
        assert "messages" in result or "error" in result.get("metadata", {})

    @patch("src.mediation.strategies.llm_mediator.send_with_fallback")
    def test_mediate_simple_mode(self, mock_send, sample_thread):
        """Test fallback to simple mode."""
        # Mock LLM response
        mock_send.return_value = (
            {"content": '{"messages": [{"text": "Test message", "style": "neutral"}], "rationale": "test"}'},
            {"provider": "test", "model": "test"}
        )

        detection = {"is_flame_war": True, "score": 0.7}

        # Use use_structured=False to trigger simple mode
        result = mediate_with_diagnosis(sample_thread, detection, use_structured=False)
        assert isinstance(result, dict)
        assert "messages" in result


class TestIntegration:
    """Integration tests for complete mediation flow."""

    def test_full_pipeline(self, sample_thread):
        """Test complete pipeline from thread to intervention."""
        # 1. Analyze conflict
        diagnosis = analyze_conflict(sample_thread)
        assert diagnosis["conflict_type"] is not None

        # 2. Build context
        context = build_context(sample_thread, diagnosis)
        assert context["participants"]["total_participants"] > 0

        # 3. Select strategy
        intervention = select_strategy(sample_thread, diagnosis, context)
        assert len(intervention["messages"]) > 0

    def test_multiple_threads(self, sample_thread, heated_thread):
        """Test handling multiple threads with different severities."""
        threads = [sample_thread, heated_thread]
        detection = {"is_flame_war": True, "score": 0.7}

        for thread in threads:
            result = mediate_with_diagnosis(thread, detection)
            # Each should produce some output
            assert isinstance(result, dict)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
