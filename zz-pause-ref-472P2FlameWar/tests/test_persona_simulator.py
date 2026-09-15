"""Tests for persona simulator."""
from __future__ import annotations

import pytest
from unittest.mock import patch

from src.evaluation.persona_simulator import PersonaSimulator, simulate_de_escalation


@pytest.fixture
def sample_thread():
    """Sample thread data."""
    return {
        "id": "test-thread",
        "comments": [
            {"id": "c1", "text": "This is a bad idea.", "author": "user1"},
            {"id": "c2", "text": "You don't know what you're talking about!", "author": "user2"},
            {"id": "c3", "text": "Well you're wrong!", "author": "user1"},
        ]
    }


@pytest.fixture
def sample_mediation():
    """Sample mediation response."""
    return {
        "messages": [
            {
                "text": "Let's focus on understanding each other's perspectives.",
                "style": "empathetic"
            }
        ]
    }


def test_persona_simulator_init():
    """Test simulator initialization."""
    sim = PersonaSimulator(temperature=0.8)
    assert sim.temperature == 0.8


def test_build_persona_prompt_aggressor(sample_thread):
    """Test aggressor persona prompt."""
    sim = PersonaSimulator()
    messages = sim._build_persona_prompt("aggressor", sample_thread, mediation_message=None)

    assert len(messages) == 2
    assert "aggressive" in messages[0]["content"].lower()
    assert "escalate" in messages[0]["content"].lower()


def test_build_persona_prompt_victim(sample_thread):
    """Test victim persona prompt."""
    sim = PersonaSimulator()
    messages = sim._build_persona_prompt("victim", sample_thread, mediation_message=None)

    assert len(messages) == 2
    assert "defensive" in messages[0]["content"].lower()


def test_build_persona_prompt_with_mediation(sample_thread):
    """Test prompt with mediation message."""
    sim = PersonaSimulator()
    mediation_msg = "Let's be respectful."
    messages = sim._build_persona_prompt("aggressor", sample_thread, mediation_message=mediation_msg)

    assert mediation_msg in messages[1]["content"]
    assert "moderator" in messages[1]["content"].lower()


@patch('src.evaluation.persona_simulator.send_with_fallback')
def test_simulate_response_success(mock_send, sample_thread):
    """Test successful response simulation."""
    mock_send.return_value = (
        {
            "content": '{"response": "I disagree.", "tone": "neutral", "toxicity": 0.3, "constructiveness": 0.5}'
        },
        {"provider": "groq"}
    )

    sim = PersonaSimulator()
    result = sim._simulate_response("aggressor", sample_thread, mediation_message=None)

    assert result["response"] == "I disagree."
    assert result["tone"] == "neutral"
    assert result["toxicity"] == 0.3
    assert result["constructiveness"] == 0.5


@patch('src.evaluation.persona_simulator.send_with_fallback')
def test_simulate_response_fallback(mock_send, sample_thread):
    """Test fallback on error."""
    mock_send.side_effect = Exception("API error")

    sim = PersonaSimulator()
    result = sim._simulate_response("aggressor", sample_thread)

    assert "response" in result
    assert result["provider"] == "fallback"
    assert "error" in result


@patch('src.evaluation.persona_simulator.PersonaSimulator._simulate_response')
def test_simulate_pre_mediation(mock_sim, sample_thread):
    """Test pre-mediation simulation."""
    # Mock responses
    mock_sim.side_effect = [
        {"response": "You're wrong!", "tone": "escalating", "toxicity": 0.8, "constructiveness": 0.2},
        {"response": "I feel attacked.", "tone": "defensive", "toxicity": 0.4, "constructiveness": 0.3}
    ]

    sim = PersonaSimulator()
    result = sim.simulate_pre_mediation(sample_thread)

    assert "aggressor_response" in result
    assert "victim_response" in result
    assert "avg_toxicity" in result
    assert abs(result["avg_toxicity"] - 0.6) < 0.01  # (0.8 + 0.4) / 2


@patch('src.evaluation.persona_simulator.PersonaSimulator._simulate_response')
def test_simulate_post_mediation(mock_sim, sample_thread, sample_mediation):
    """Test post-mediation simulation."""
    # Mock responses
    mock_sim.side_effect = [
        {"response": "I see your point.", "tone": "de-escalating", "toxicity": 0.2, "constructiveness": 0.7},
        {"response": "Thank you for clarifying.", "tone": "neutral", "toxicity": 0.1, "constructiveness": 0.8}
    ]

    sim = PersonaSimulator()
    result = sim.simulate_post_mediation(sample_thread, sample_mediation)

    assert "aggressor_response" in result
    assert "victim_response" in result
    assert abs(result["avg_toxicity"] - 0.15) < 0.01  # (0.2 + 0.1) / 2
    assert abs(result["avg_constructiveness"] - 0.75) < 0.01  # (0.7 + 0.8) / 2


@patch('src.evaluation.persona_simulator.PersonaSimulator.simulate_pre_mediation')
@patch('src.evaluation.persona_simulator.PersonaSimulator.simulate_post_mediation')
def test_measure_de_escalation(mock_post, mock_pre, sample_thread, sample_mediation):
    """Test de-escalation measurement."""
    # Mock pre and post results
    mock_pre.return_value = {
        "aggressor_response": "Pre",
        "victim_response": "Pre",
        "avg_toxicity": 0.7,
        "avg_constructiveness": 0.2,
        "aggressor_toxicity": 0.8,
        "victim_toxicity": 0.6,
        "aggressor_constructiveness": 0.1,
        "victim_constructiveness": 0.3,
    }

    mock_post.return_value = {
        "aggressor_response": "Post",
        "victim_response": "Post",
        "avg_toxicity": 0.3,
        "avg_constructiveness": 0.6,
        "aggressor_toxicity": 0.4,
        "victim_toxicity": 0.2,
        "aggressor_constructiveness": 0.5,
        "victim_constructiveness": 0.7,
    }

    sim = PersonaSimulator()
    result = sim.measure_de_escalation(sample_thread, sample_mediation)

    assert "pre_mediation" in result
    assert "post_mediation" in result
    assert "improvement" in result

    improvement = result["improvement"]
    assert improvement["toxicity_reduction"] == 0.4  # 0.7 - 0.3
    assert improvement["constructiveness_gain"] == 0.4  # 0.6 - 0.2
    assert improvement["de_escalation_success"] is True  # Both > 0.1


def test_simulate_de_escalation_convenience(sample_thread, sample_mediation):
    """Test convenience function."""
    with patch('src.evaluation.persona_simulator.PersonaSimulator.measure_de_escalation') as mock_measure:
        mock_measure.return_value = {"improvement": {}}

        result = simulate_de_escalation(sample_thread, sample_mediation)

        assert mock_measure.called
        assert "improvement" in result
