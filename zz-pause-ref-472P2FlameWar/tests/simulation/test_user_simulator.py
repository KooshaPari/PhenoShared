"""Tests for user simulator module."""
from __future__ import annotations

import pytest
from src.simulation.user_simulator import (
    infer_persona,
    simulate_response,
    calculate_toxicity_reduction,
    batch_simulate_responses,
    evaluate_simulation_effectiveness,
)


class TestInferPersona:
    """Tests for persona inference."""

    def test_aggressive_persona(self):
        """Test detection of aggressive persona."""
        messages = [
            "YOU ARE COMPLETELY WRONG!!!",
            "This is RIDICULOUS!!",
            "You're an IDIOT!"
        ]
        persona = infer_persona(messages)

        assert persona["tone"] == "aggressive"
        assert persona["caps_usage"] > 0.1
        assert persona["exclamation_frequency"] > 1.0
        assert persona["avg_toxicity"] > 0.3
        assert "excessive_caps" in persona["patterns"]

    def test_neutral_persona(self):
        """Test detection of neutral persona."""
        messages = [
            "I see your point, but I disagree.",
            "Can you clarify what you mean?",
            "That's an interesting perspective."
        ]
        persona = infer_persona(messages)

        assert persona["tone"] == "neutral"
        assert persona["caps_usage"] < 0.1
        assert persona["avg_toxicity"] < 0.3

    def test_defensive_persona(self):
        """Test detection of defensive persona."""
        messages = [
            "That's not what I meant at all.",
            "You're misunderstanding me.",
            "I'm just defending my position."
        ]
        persona = infer_persona(messages)

        assert persona["tone"] in ["defensive", "neutral"]
        assert persona["avg_toxicity"] < 0.5

    def test_empty_messages(self):
        """Test handling of empty message list."""
        persona = infer_persona([])

        assert persona["tone"] == "neutral"
        assert persona["caps_usage"] == 0.0
        assert persona["avg_toxicity"] == 0.0
        assert persona["patterns"] == []


class TestSimulateResponse:
    """Tests for response simulation."""

    @pytest.fixture
    def sample_thread(self):
        """Sample thread fixture."""
        return {
            "id": "test123",
            "comments": [
                {"text": "This is the worst idea ever.", "author": "user1"},
                {"text": "You clearly don't understand.", "author": "user2"},
                {"text": "Your logic is completely flawed.", "author": "user1"},
            ]
        }

    @pytest.fixture
    def sample_mediation(self):
        """Sample mediation fixture."""
        return {
            "messages": [
                {
                    "text": "Let's focus on the technical merits rather than personal judgments.",
                    "style": "neutral"
                }
            ],
            "rationale": "Redirect to constructive discussion",
            "metadata": {"primary_strategy": "steering"}
        }

    def test_simulate_response_basic(self, sample_thread, sample_mediation):
        """Test basic response simulation."""
        result = simulate_response(
            thread=sample_thread,
            mediation=sample_mediation,
            participant_role="aggressor"
        )

        assert "simulated_reply" in result
        assert "persona" in result
        assert "emotional_state" in result
        assert "receptiveness" in result
        assert 0 <= result["receptiveness"] <= 1

    def test_simulate_with_persona(self, sample_thread, sample_mediation):
        """Test simulation with pre-computed persona."""
        persona = {
            "tone": "aggressive",
            "caps_usage": 0.3,
            "exclamation_frequency": 2.0,
            "avg_toxicity": 0.6,
            "patterns": ["hostile_language"],
            "communication_style": "confrontational"
        }

        result = simulate_response(
            thread=sample_thread,
            mediation=sample_mediation,
            participant_role="aggressor",
            persona=persona
        )

        assert result["persona"] == persona
        assert "simulated_reply" in result

    def test_different_roles(self, sample_thread, sample_mediation):
        """Test simulation with different participant roles."""
        roles = ["aggressor", "victim", "bystander"]

        for role in roles:
            result = simulate_response(
                thread=sample_thread,
                mediation=sample_mediation,
                participant_role=role
            )
            assert "simulated_reply" in result


class TestCalculateToxicityReduction:
    """Tests for toxicity reduction calculation."""

    def test_positive_reduction(self):
        """Test case with toxicity reduction."""
        original = "You're a complete idiot and your code is garbage."
        simulated = "I disagree with this approach. Can we discuss alternatives?"

        result = calculate_toxicity_reduction(simulated, original)

        assert result["original_toxicity"] > result["simulated_toxicity"]
        assert result["absolute_reduction"] > 0
        assert result["relative_reduction"] > 0
        assert result["effective"] is True

    def test_no_reduction(self):
        """Test case with no toxicity reduction."""
        original = "This is a reasonable point."
        simulated = "I understand what you mean."

        result = calculate_toxicity_reduction(simulated, original)

        assert result["original_toxicity"] < 0.3
        assert result["effective"] is False

    def test_toxicity_increase(self):
        """Test case where toxicity increases (mediation failed)."""
        original = "I disagree with you."
        simulated = "You're an idiot and you don't know what you're talking about."

        result = calculate_toxicity_reduction(simulated, original)

        assert result["absolute_reduction"] < 0
        assert result["effective"] is False


class TestBatchSimulateResponses:
    """Tests for batch simulation."""

    def test_batch_simulation(self):
        """Test batch processing of multiple threads."""
        threads = [
            {
                "id": "thread1",
                "comments": [
                    {"text": "This is terrible.", "author": "user1"},
                    {"text": "You're wrong.", "author": "user2"}
                ]
            },
            {
                "id": "thread2",
                "comments": [
                    {"text": "I disagree.", "author": "user3"},
                    {"text": "Can you clarify?", "author": "user4"}
                ]
            }
        ]

        mediations = [
            {
                "messages": [{"text": "Let's discuss this calmly."}],
                "metadata": {"primary_strategy": "judgment"}
            },
            {
                "messages": [{"text": "What's the core issue here?"}],
                "metadata": {"primary_strategy": "steering"}
            }
        ]

        results = batch_simulate_responses(threads, mediations)

        assert len(results) <= len(threads)
        for result in results:
            assert "post_id" in result
            assert "simulated_reply" in result
            assert "toxicity_reduction" in result
            assert "effective" in result

    def test_mismatched_lengths(self):
        """Test error handling for mismatched input lengths."""
        threads = [{"id": "t1", "comments": []}]
        mediations = [{"messages": []}, {"messages": []}]

        with pytest.raises(ValueError):
            batch_simulate_responses(threads, mediations)


class TestEvaluateSimulationEffectiveness:
    """Tests for effectiveness evaluation."""

    def test_effectiveness_calculation(self):
        """Test aggregate effectiveness statistics."""
        simulations = [
            {
                "post_id": "1",
                "effective": True,
                "toxicity_reduction": 0.5,
                "receptiveness": 0.8,
                "mediation_mode": "steering",
                "participant_role": "aggressor"
            },
            {
                "post_id": "2",
                "effective": True,
                "toxicity_reduction": 0.3,
                "receptiveness": 0.6,
                "mediation_mode": "judgment",
                "participant_role": "victim"
            },
            {
                "post_id": "3",
                "effective": False,
                "toxicity_reduction": 0.05,
                "receptiveness": 0.3,
                "mediation_mode": "steering",
                "participant_role": "aggressor"
            }
        ]

        result = evaluate_simulation_effectiveness(simulations)

        assert result["total_simulations"] == 3
        assert result["effective_count"] == 2
        assert result["effectiveness_rate"] == pytest.approx(0.667, rel=0.01)
        assert result["avg_toxicity_reduction"] > 0
        assert "by_strategy" in result
        assert "by_role" in result
        assert "summary" in result

    def test_by_strategy_breakdown(self):
        """Test strategy-level breakdown."""
        simulations = [
            {
                "effective": True,
                "toxicity_reduction": 0.5,
                "mediation_mode": "steering",
                "participant_role": "aggressor",
                "receptiveness": 0.7
            },
            {
                "effective": False,
                "toxicity_reduction": 0.1,
                "mediation_mode": "judgment",
                "participant_role": "victim",
                "receptiveness": 0.4
            }
        ]

        result = evaluate_simulation_effectiveness(simulations)

        assert "steering" in result["by_strategy"]
        assert "judgment" in result["by_strategy"]
        assert result["by_strategy"]["steering"]["effective"] == 1
        assert result["by_strategy"]["judgment"]["effective"] == 0

    def test_empty_simulations(self):
        """Test handling of empty simulation list."""
        result = evaluate_simulation_effectiveness([])

        assert result["total_simulations"] == 0
        assert result["effective_count"] == 0
        assert "error" in result


class TestIntegration:
    """Integration tests for complete workflow."""

    def test_full_simulation_workflow(self):
        """Test complete simulation workflow from thread to evaluation."""
        # Step 1: Create sample thread
        thread = {
            "id": "integration_test",
            "comments": [
                {"text": "This is absolutely ridiculous!", "author": "angry_user"},
                {"text": "You have no idea what you're talking about.", "author": "angry_user"},
            ]
        }

        # Step 2: Infer persona
        messages = [c["text"] for c in thread["comments"]]
        persona = infer_persona(messages)

        assert persona["avg_toxicity"] > 0
        assert "tone" in persona

        # Step 3: Create mediation
        mediation = {
            "messages": [
                {"text": "I understand you're frustrated. Let's focus on solutions."}
            ],
            "rationale": "De-escalate and redirect",
            "metadata": {"primary_strategy": "combined"}
        }

        # Step 4: Simulate response
        simulation = simulate_response(
            thread=thread,
            mediation=mediation,
            participant_role="aggressor",
            persona=persona
        )

        assert "simulated_reply" in simulation
        assert simulation["persona"] == persona

        # Step 5: Calculate toxicity reduction
        original = thread["comments"][-1]["text"]
        metrics = calculate_toxicity_reduction(
            simulation["simulated_reply"],
            original
        )

        assert "original_toxicity" in metrics
        assert "simulated_toxicity" in metrics
        assert "effective" in metrics

    def test_batch_evaluation_workflow(self):
        """Test batch evaluation workflow."""
        threads = [
            {
                "id": f"thread_{i}",
                "comments": [
                    {"text": f"Message {i} is bad", "author": f"user_{i}"}
                ]
            }
            for i in range(3)
        ]

        mediations = [
            {
                "messages": [{"text": "Let's be civil."}],
                "metadata": {"primary_strategy": "steering"}
            }
            for _ in range(3)
        ]

        # Batch simulate
        simulations = batch_simulate_responses(threads, mediations)

        # Evaluate effectiveness
        evaluation = evaluate_simulation_effectiveness(simulations)

        assert evaluation["total_simulations"] > 0
        assert "by_strategy" in evaluation
        assert "summary" in evaluation
        assert "overall_success" in evaluation["summary"]
