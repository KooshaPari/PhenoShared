#!/usr/bin/env python3
"""Evaluate 50 mediations using multi-model judges and persona simulators."""
from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

# Add project root to path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

# Now import project modules
from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator  # noqa: E402
from src.evaluation.multi_model_judge import MultiModelJudge  # noqa: E402
from src.evaluation.persona_simulator import PersonaSimulator  # noqa: E402

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


def run_pipeline_and_evaluate(
    limit: int = 50,
    source: str = "hf",
    output_path: str = "data/mediation_evaluations_50.jsonl",
    use_multi_judge: bool = True,
    use_persona_sim: bool = True,
) -> List[Dict[str, Any]]:
    """
    Run pipeline on threads and evaluate mediations.

    Args:
        limit: Number of threads to process
        source: Data source (hf, sample, etc.)
        output_path: Path to save evaluation results
        use_multi_judge: Use multi-model judge evaluation
        use_persona_sim: Use persona simulation

    Returns:
        List of evaluation results
    """
    logger.info("Starting evaluation pipeline for %d threads", limit)

    # Configure pipeline
    cfg = PipelineConfig(
        source=source,
        limit=limit,
        hf_target_comments=10,
        hf_max_comments=20,
        hf_strict_min_comments=True,
        hf_attempts=5,
        hf_scan_cap=50000,
        max_concurrency=4,
        rate_limit_per_minute=40,  # Conservative for multi-judge
        show_progress=True,
        progress_desc="Evaluating mediations"
    )

    # Run pipeline
    logger.info("Running pipeline...")
    orchestrator = PipelineOrchestrator(cfg)
    pipeline_result = orchestrator.run()

    results = pipeline_result.get("results", [])
    logger.info("Pipeline complete: %d results", len(results))

    # Initialize evaluators
    multi_judge = MultiModelJudge() if use_multi_judge else None
    persona_sim = PersonaSimulator() if use_persona_sim else None

    # Evaluate each result
    evaluations = []
    success_count = 0
    failure_count = 0

    for i, result in enumerate(results):
        thread_id = result.get("thread_id", f"thread-{i}")
        logger.info("[%d/%d] Evaluating %s", i+1, len(results), thread_id)

        thread = result.get("thread", {})
        mediation = result.get("mediation", {})

        # Skip if no mediation
        if not mediation or not mediation.get("messages"):
            logger.warning("Skipping %s: no mediation messages", thread_id)
            failure_count += 1
            continue

        evaluation_data = {
            "thread_id": thread_id,
            "thread": thread,
            "mediation": mediation,
            "detection": result.get("detection", {}),
            "emotion": result.get("emotion", {}),
        }

        try:
            # Multi-judge evaluation
            if use_multi_judge and multi_judge:
                logger.info("Running multi-judge evaluation...")
                try:
                    judge_result = multi_judge.evaluate(thread, mediation)
                    evaluation_data["multi_judge_evaluation"] = judge_result
                    logger.info(
                        "Multi-judge complete: agreement=%.2f",
                        judge_result.get("consensus", {}).get("agreement", 0.0)
                    )
                except Exception as e:
                    logger.error("Multi-judge failed: %s", e)
                    evaluation_data["multi_judge_error"] = str(e)

                # Small delay to respect rate limits
                time.sleep(1.5)

            # Persona simulation
            if use_persona_sim and persona_sim:
                logger.info("Running persona simulation...")
                try:
                    sim_result = persona_sim.measure_de_escalation(thread, mediation)
                    evaluation_data["persona_simulation"] = sim_result
                    improvement = sim_result.get("improvement", {})
                    logger.info(
                        "Simulation complete: toxicity_reduction=%.2f, success=%s",
                        improvement.get("toxicity_reduction", 0.0),
                        improvement.get("de_escalation_success", False)
                    )
                except Exception as e:
                    logger.error("Persona simulation failed: %s", e)
                    evaluation_data["simulation_error"] = str(e)

                # Delay between simulations
                time.sleep(2.0)

            evaluations.append(evaluation_data)
            success_count += 1

        except Exception as e:
            logger.error("Evaluation failed for %s: %s", thread_id, e)
            evaluation_data["evaluation_error"] = str(e)
            evaluations.append(evaluation_data)
            failure_count += 1

    # Save results
    output_file = Path(output_path)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    logger.info("Saving %d evaluations to %s", len(evaluations), output_path)
    with open(output_file, "w", encoding="utf-8") as f:
        for eval_data in evaluations:
            f.write(json.dumps(eval_data, ensure_ascii=False) + "\n")

    logger.info(
        "Evaluation complete: %d success, %d failures",
        success_count,
        failure_count
    )

    return evaluations


def generate_summary_report(
    evaluations: List[Dict[str, Any]],
    output_path: str = "data/evaluation_summary.json"
) -> Dict[str, Any]:
    """Generate aggregate summary report."""
    logger.info("Generating summary report...")

    # Aggregate statistics
    total = len(evaluations)
    multi_judge_count = sum(1 for e in evaluations if "multi_judge_evaluation" in e)
    persona_sim_count = sum(1 for e in evaluations if "persona_simulation" in e)

    # Multi-judge metrics
    judge_scores = []
    agreements = []
    judges_used_counts = []

    for eval_data in evaluations:
        judge_eval = eval_data.get("multi_judge_evaluation")
        if judge_eval:
            scores = judge_eval.get("scores", {})
            if scores:
                avg_score = sum(scores.values()) / len(scores)
                judge_scores.append(avg_score)

            consensus = judge_eval.get("consensus", {})
            if "agreement" in consensus:
                agreements.append(consensus["agreement"])
            if "judges_used" in consensus:
                judges_used_counts.append(len(consensus["judges_used"]))

    # Persona simulation metrics
    toxicity_reductions = []
    constructiveness_gains = []
    de_escalation_successes = []

    for eval_data in evaluations:
        sim = eval_data.get("persona_simulation")
        if sim:
            improvement = sim.get("improvement", {})
            if "toxicity_reduction" in improvement:
                toxicity_reductions.append(improvement["toxicity_reduction"])
            if "constructiveness_gain" in improvement:
                constructiveness_gains.append(improvement["constructiveness_gain"])
            if "de_escalation_success" in improvement:
                de_escalation_successes.append(improvement["de_escalation_success"])

    # Build summary
    summary = {
        "total_evaluations": total,
        "multi_judge": {
            "count": multi_judge_count,
            "coverage": multi_judge_count / total if total > 0 else 0.0,
            "avg_score": sum(judge_scores) / len(judge_scores) if judge_scores else 0.0,
            "avg_agreement": sum(agreements) / len(agreements) if agreements else 0.0,
            "avg_judges_used": sum(judges_used_counts) / len(judges_used_counts) if judges_used_counts else 0.0,
        },
        "persona_simulation": {
            "count": persona_sim_count,
            "coverage": persona_sim_count / total if total > 0 else 0.0,
            "avg_toxicity_reduction": sum(toxicity_reductions) / len(toxicity_reductions) if toxicity_reductions else 0.0,
            "avg_constructiveness_gain": sum(constructiveness_gains) / len(constructiveness_gains) if constructiveness_gains else 0.0,
            "de_escalation_success_rate": sum(de_escalation_successes) / len(de_escalation_successes) if de_escalation_successes else 0.0,
        },
        "score_distributions": {
            "judge_scores": judge_scores,
            "toxicity_reductions": toxicity_reductions,
            "constructiveness_gains": constructiveness_gains,
        }
    }

    # Save summary
    output_file = Path(output_path)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    logger.info("Summary saved to %s", output_path)

    # Print summary
    print("\n" + "=" * 60)
    print("EVALUATION SUMMARY")
    print("=" * 60)
    print(f"Total evaluations: {summary['total_evaluations']}")
    print("\nMulti-Judge Evaluation:")
    print(f"  Coverage: {summary['multi_judge']['coverage']:.1%}")
    print(f"  Avg Score: {summary['multi_judge']['avg_score']:.2f}")
    print(f"  Avg Agreement: {summary['multi_judge']['avg_agreement']:.2%}")
    print(f"  Avg Judges Used: {summary['multi_judge']['avg_judges_used']:.1f}")
    print("\nPersona Simulation:")
    print(f"  Coverage: {summary['persona_simulation']['coverage']:.1%}")
    print(f"  Avg Toxicity Reduction: {summary['persona_simulation']['avg_toxicity_reduction']:.2f}")
    print(f"  Avg Constructiveness Gain: {summary['persona_simulation']['avg_constructiveness_gain']:.2f}")
    print(f"  De-escalation Success Rate: {summary['persona_simulation']['de_escalation_success_rate']:.1%}")
    print("=" * 60)

    return summary


def export_charts(
    evaluations: List[Dict[str, Any]],
    output_dir: str = "data/charts"
) -> None:
    """Export visualization charts."""
    try:
        import pandas as pd
        import altair as alt
    except ImportError:
        logger.warning("Pandas/Altair not available, skipping chart export")
        return

    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)

    logger.info("Exporting charts to %s", output_dir)

    # Extract scores for charts
    judge_scores = []
    for eval_data in evaluations:
        judge_eval = eval_data.get("multi_judge_evaluation")
        if judge_eval and "scores" in judge_eval:
            for dim, score in judge_eval["scores"].items():
                judge_scores.append({"dimension": dim, "score": score})

    if judge_scores:
        df = pd.DataFrame(judge_scores)

        # Score distribution by dimension
        chart = alt.Chart(df).mark_bar().encode(
            x=alt.X("dimension:N", title="Dimension"),
            y=alt.Y("mean(score):Q", title="Average Score", scale=alt.Scale(domain=[0, 1])),
            tooltip=["dimension", "mean(score)"]
        ).properties(
            title="Average Evaluation Scores by Dimension",
            width=600,
            height=300
        )

        chart.save(str(output_path / "score_by_dimension.html"))
        logger.info("Saved: score_by_dimension.html")

    # Toxicity reduction distribution
    toxicity_data = []
    for eval_data in evaluations:
        sim = eval_data.get("persona_simulation")
        if sim and "improvement" in sim:
            improvement = sim["improvement"]
            toxicity_data.append({
                "toxicity_reduction": improvement.get("toxicity_reduction", 0.0),
                "constructiveness_gain": improvement.get("constructiveness_gain", 0.0),
                "success": improvement.get("de_escalation_success", False)
            })

    if toxicity_data:
        df = pd.DataFrame(toxicity_data)

        chart = alt.Chart(df).mark_bar().encode(
            x=alt.X("toxicity_reduction:Q", bin=True, title="Toxicity Reduction"),
            y=alt.Y("count()", title="Count"),
            tooltip=["count()"]
        ).properties(
            title="Toxicity Reduction Distribution",
            width=600,
            height=300
        )

        chart.save(str(output_path / "toxicity_reduction.html"))
        logger.info("Saved: toxicity_reduction.html")

    logger.info("Chart export complete")


def main():
    parser = argparse.ArgumentParser(description="Evaluate mediation quality")
    parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Number of threads to evaluate (default: 50)"
    )
    parser.add_argument(
        "--source",
        type=str,
        default="hf",
        choices=["hf", "sample"],
        help="Data source (default: hf)"
    )
    parser.add_argument(
        "--output",
        type=str,
        default="data/mediation_evaluations_50.jsonl",
        help="Output file path"
    )
    parser.add_argument(
        "--no-multi-judge",
        action="store_true",
        help="Disable multi-model judge evaluation"
    )
    parser.add_argument(
        "--no-persona-sim",
        action="store_true",
        help="Disable persona simulation"
    )
    parser.add_argument(
        "--export-charts",
        action="store_true",
        help="Export visualization charts"
    )

    args = parser.parse_args()

    # Run evaluation
    evaluations = run_pipeline_and_evaluate(
        limit=args.limit,
        source=args.source,
        output_path=args.output,
        use_multi_judge=not args.no_multi_judge,
        use_persona_sim=not args.no_persona_sim,
    )

    # Generate summary
    generate_summary_report(evaluations)

    # Export charts
    if args.export_charts:
        export_charts(evaluations)

    logger.info("Evaluation complete!")


if __name__ == "__main__":
    main()
