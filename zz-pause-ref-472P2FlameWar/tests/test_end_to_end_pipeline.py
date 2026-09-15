"""
End-to-End Pipeline Integration Test

Tests the complete pipeline from emotion analysis through evaluation.
Uses mock implementations for James's modules to show how everything connects.

Author: Koosha Pari
Date: November 2025
"""

import pytest
from typing import Dict, Any


@pytest.fixture
def sample_thread() -> Dict[str, Any]:
    """Sample thread for testing."""
    return {
        "id": "test_thread_e2e",
        "community": "r/test",
        "comments": [
            {
                "id": "c1",
                "author": "user1",
                "text": "I think Python is better for this project."
            },
            {
                "id": "c2",
                "author": "user2",
                "text": "No way! JavaScript is clearly superior here."
            },
            {
                "id": "c3",
                "author": "user1",
                "text": "You don't understand the requirements!"
            },
            {
                "id": "c4",
                "author": "user2",
                "text": "YOU are the one who doesn't get it!"
            }
        ]
    }


def test_complete_pipeline(sample_thread):
    """Test the complete pipeline end-to-end."""
    
    # STEP 1: Emotion Analysis (Koosha - COMPLETE)
    from src.emotion.flame_war_emotion import analyze_thread_emotions
    
    emotions = analyze_thread_emotions(sample_thread)

    # Check for either thread_summary or thread_stats (different versions)
    summary_key = "thread_summary" if "thread_summary" in emotions else "thread_stats"
    assert summary_key in emotions
    assert emotions[summary_key]["dominant_emotion"] is not None
    print(f"✅ Step 1: Emotion analysis complete")
    print(f"   Dominant emotion: {emotions[summary_key]['dominant_emotion']}")
    
    # STEP 2: Mediation Generation (Koosha - COMPLETE)
    from src.mediation.core import generate_judgment, generate_steering
    
    judgment = generate_judgment(sample_thread, emotions=emotions)
    steering = generate_steering(sample_thread, emotions=emotions)
    
    assert "verdict" in judgment or "judgment" in judgment
    assert "message" in steering or "steering" in steering
    print(f"✅ Step 2: Mediation generation complete")
    
    # STEP 3: User Simulation (Koosha - COMPLETE)
    from src.simulation.user_simulator import simulate_response, calculate_toxicity_reduction
    
    sim_result = simulate_response(sample_thread, judgment, "aggressor")
    
    assert "simulated_reply" in sim_result
    assert "persona" in sim_result
    print(f"✅ Step 3: User simulation complete")
    print(f"   Simulated reply: {sim_result['simulated_reply'][:50]}...")
    
    # Calculate toxicity reduction
    original_reply = sample_thread["comments"][-1]["text"]
    toxicity = calculate_toxicity_reduction(
        sim_result["simulated_reply"],
        original_reply
    )
    
    assert "reduction" in toxicity
    assert "effective" in toxicity
    print(f"   Toxicity reduction: {toxicity['reduction_pct']:.1%}")
    
    # STEP 4: LLM-as-Judge Evaluation (James - STUB)
    from src.evaluation.qwen_judge import evaluate_mediation
    
    evaluation = evaluate_mediation(sample_thread, judgment, mode="judgment")
    
    assert "quality" in evaluation
    assert "fairness" in evaluation
    assert "effectiveness" in evaluation
    assert "neutrality" in evaluation
    assert "overall_score" in evaluation
    print(f"✅ Step 4: LLM-as-judge evaluation complete (STUB)")
    print(f"   Overall score: {evaluation['overall_score']}/5")
    
    # STEP 5: Comparative Analysis (James - STUB)
    from src.analysis.comparative import calculate_toxicity_metrics, compare_llm_vs_human
    
    # Calculate toxicity metrics
    metrics = calculate_toxicity_metrics(sim_result["simulated_reply"])
    
    assert "composite_aggression" in metrics
    print(f"✅ Step 5: Toxicity metrics calculated (STUB)")
    print(f"   Aggression score: {metrics['composite_aggression']:.2f}")
    
    # Compare with human baseline (mock)
    comparison = compare_llm_vs_human([sim_result], [])
    
    assert "llm_stats" in comparison
    assert "comparison" in comparison
    print(f"✅ Step 6: Comparative analysis complete (STUB)")
    print(f"   P-value: {comparison['comparison']['p_value']}")
    
    # STEP 6: Visualization (James - STUB)
    from src.analysis.visualization import create_comparison_charts
    
    chart_files = create_comparison_charts(comparison, output_dir="outputs/test_viz")
    
    assert len(chart_files) > 0
    print(f"✅ Step 7: Visualizations created (STUB)")
    print(f"   Generated {len(chart_files)} charts")
    
    print("\n" + "=" * 80)
    print("END-TO-END PIPELINE TEST COMPLETE")
    print("=" * 80)
    print("\nPipeline Flow:")
    print("1. ✅ Emotion Analysis (Koosha)")
    print("2. ✅ Mediation Generation (Koosha)")
    print("3. ✅ User Simulation (Koosha)")
    print("4. ⚠️  LLM-as-Judge (James - STUB)")
    print("5. ⚠️  Toxicity Metrics (James - STUB)")
    print("6. ⚠️  Comparative Analysis (James - STUB)")
    print("7. ⚠️  Visualizations (James - STUB)")
    print("\nAll interfaces working correctly!")
    print("James can now implement his modules using these interfaces.")


def test_demonstration_examples_integration():
    """Test that demonstration examples work with judge."""
    from src.evaluation.demonstration_examples import get_demonstration_examples
    from src.evaluation.qwen_judge import evaluate_mediation
    
    examples = get_demonstration_examples()
    
    assert len(examples) == 2
    
    # Test that examples can be used for evaluation
    for example in examples:
        assert "conversation" in example
        assert "mediation" in example
        assert "manual_evaluation" in example
        
        # Verify manual evaluation structure
        manual_eval = example["manual_evaluation"]
        for dimension in ["quality", "fairness", "effectiveness", "neutrality"]:
            assert dimension in manual_eval
            assert "score" in manual_eval[dimension]
            assert "rationale" in manual_eval[dimension]
    
    print("✅ Demonstration examples ready for LLM-as-judge")


def test_rubrics_integration():
    """Test that rubrics are properly formatted."""
    from src.evaluation.rubrics import get_rubric, format_rubric_for_prompt, get_all_rubrics_text
    
    # Test individual rubric
    quality_rubric = get_rubric("quality")
    assert "scale" in quality_rubric
    assert 5 in quality_rubric["scale"]
    assert 1 in quality_rubric["scale"]
    
    # Test formatting for prompts
    rubric_text = format_rubric_for_prompt("quality")
    assert "Quality" in rubric_text
    assert "5:" in rubric_text
    assert "1:" in rubric_text
    
    # Test all rubrics
    all_rubrics = get_all_rubrics_text()
    assert "quality" in all_rubrics.lower()
    assert "fairness" in all_rubrics.lower()
    assert "effectiveness" in all_rubrics.lower()
    assert "neutrality" in all_rubrics.lower()
    
    print("✅ Rubrics ready for LLM-as-judge prompts")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])

