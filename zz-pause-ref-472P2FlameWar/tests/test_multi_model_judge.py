"""Tests for multi-model judge evaluation."""
from __future__ import annotations

import pytest
from unittest.mock import Mock, patch

from src.evaluation.multi_model_judge import MultiModelJudge, evaluate_with_judges


@pytest.fixture
def sample_thread():
    """Sample thread data for testing."""
    return {
        "id": "test-thread",
        "community": "r/test",
        "comments": [
            {"id": "c1", "text": "This is stupid.", "author": "user1"},
            {"id": "c2", "text": "You're an idiot!", "author": "user2"},
            {"id": "c3", "text": "No, YOU are!", "author": "user1"},
        ]
    }


@pytest.fixture
def sample_mediation():
    """Sample mediation response."""
    return {
        "messages": [
            {
                "text": "Let's take a step back and focus on the actual issue.",
                "style": "neutral"
            }
        ],
        "confidence": 0.8,
        "rationale": "de-escalation"
    }


def test_multi_model_judge_init():
    """Test judge initialization."""
    judge = MultiModelJudge(providers=["groq", "openai"])

    assert judge.providers == ["groq", "openai"]
    assert judge.timeout == 15.0
    assert judge.outlier_threshold == 2.0


def test_build_evaluation_prompt(sample_thread, sample_mediation):
    """Test evaluation prompt building."""
    judge = MultiModelJudge()
    messages = judge._build_evaluation_prompt(sample_thread, sample_mediation)

    assert len(messages) == 2
    assert messages[0]["role"] == "system"
    assert messages[1]["role"] == "user"
    assert "empathy" in messages[0]["content"]
    assert "effectiveness" in messages[0]["content"]


@patch('src.evaluation.multi_model_judge.get_llm_client')
@patch('src.evaluation.multi_model_judge.get_active_model_name')
def test_query_provider_success(mock_model_name, mock_client, sample_thread, sample_mediation):
    """Test successful provider query."""
    # Mock client
    client = Mock()
    client.available.return_value = True
    client.send.return_value = {
        "content": '{"empathy": 0.8, "effectiveness": 0.7, "neutrality": 0.9, "constructiveness": 0.75, "specificity": 0.6, "explanation": "Good mediation"}'
    }
    mock_client.return_value = client
    mock_model_name.return_value = "test-model"

    judge = MultiModelJudge()
    messages = judge._build_evaluation_prompt(sample_thread, sample_mediation)

    provider, scores, duration, error = judge._query_provider("groq", messages)

    assert provider == "groq"
    assert scores is not None
    assert "empathy" in scores
    assert scores["empathy"] == 0.8
    assert error is None


@patch('src.evaluation.multi_model_judge.get_llm_client')
def test_query_provider_unavailable(mock_client):
    """Test provider unavailable."""
    client = Mock()
    client.available.return_value = False
    mock_client.return_value = client

    judge = MultiModelJudge()

    provider, scores, duration, error = judge._query_provider("test", [])

    assert provider == "test"
    assert scores is None
    assert error == "unavailable"


def test_detect_outliers():
    """Test outlier detection."""
    judge = MultiModelJudge(outlier_threshold=2.0)

    scores = [0.5, 0.6, 0.55, 0.58, 0.9]  # 0.9 is outlier
    providers = ["p1", "p2", "p3", "p4", "p5"]

    clean_scores, clean_providers, rejected = judge._detect_outliers(scores, providers)

    assert len(clean_scores) < len(scores)
    assert "p5" in rejected  # Provider with score 0.9


def test_compute_consensus():
    """Test consensus computation."""
    judge = MultiModelJudge()

    responses = [
        {"empathy": 0.8, "effectiveness": 0.7, "neutrality": 0.9, "constructiveness": 0.75, "specificity": 0.6},
        {"empathy": 0.75, "effectiveness": 0.72, "neutrality": 0.88, "constructiveness": 0.7, "specificity": 0.65},
        {"empathy": 0.78, "effectiveness": 0.68, "neutrality": 0.92, "constructiveness": 0.73, "specificity": 0.62},
    ]
    providers = ["p1", "p2", "p3"]

    consensus = judge._compute_consensus(responses, providers)

    assert "scores" in consensus
    assert "consensus" in consensus
    assert "per_judge" in consensus

    # Check all dimensions present
    for dim in ["empathy", "effectiveness", "neutrality", "constructiveness", "specificity"]:
        assert dim in consensus["scores"]

    # Consensus should be median
    assert 0.75 <= consensus["scores"]["empathy"] <= 0.8


@patch('src.evaluation.multi_model_judge.MultiModelJudge._query_all_providers')
def test_evaluate_integration(mock_query, sample_thread, sample_mediation):
    """Test full evaluation integration."""
    # Mock provider responses
    mock_query.return_value = [
        ("groq", {"empathy": 0.8, "effectiveness": 0.7, "neutrality": 0.9, "constructiveness": 0.75, "specificity": 0.6}, 1.0, None),
        ("openai", {"empathy": 0.75, "effectiveness": 0.72, "neutrality": 0.88, "constructiveness": 0.7, "specificity": 0.65}, 1.2, None),
        ("cerebras", {"empathy": 0.78, "effectiveness": 0.68, "neutrality": 0.92, "constructiveness": 0.73, "specificity": 0.62}, 0.8, None),
    ]

    judge = MultiModelJudge(providers=["groq", "openai", "cerebras"])
    result = judge.evaluate(sample_thread, sample_mediation)

    assert "scores" in result
    assert "consensus" in result
    assert "per_judge" in result
    assert len(result["consensus"]["judges_used"]) == 3


def test_evaluate_with_judges_convenience(sample_thread, sample_mediation):
    """Test convenience function."""
    with patch('src.evaluation.multi_model_judge.MultiModelJudge.evaluate') as mock_eval:
        mock_eval.return_value = {"scores": {}, "consensus": {}}

        result = evaluate_with_judges(sample_thread, sample_mediation)

        assert mock_eval.called
        assert "scores" in result
