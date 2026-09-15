"""Streamlit visualization dashboard components."""
from __future__ import annotations

from typing import Any, Dict, List, Optional, TYPE_CHECKING
import logging

logger = logging.getLogger(__name__)

if TYPE_CHECKING:
    from .chart_builders import (
        build_detection_chart,
        build_emotion_heatmap,
        build_mediation_breakdown,
        build_evaluation_comparison,
        build_score_distribution,
        build_temporal_escalation,
        build_aggregate_metrics_chart,
    )
else:
    build_detection_chart: Any = None
    build_emotion_heatmap: Any = None
    build_mediation_breakdown: Any = None
    build_evaluation_comparison: Any = None
    build_score_distribution: Any = None
    build_temporal_escalation: Any = None
    build_aggregate_metrics_chart: Any = None

# Check for streamlit availability
try:
    import streamlit as st
    HAS_STREAMLIT = True
except ImportError:
    HAS_STREAMLIT = False
    st = None  # type: ignore


def _check_streamlit():
    """Check if streamlit is available."""
    if not HAS_STREAMLIT:
        raise ImportError("Streamlit is required for dashboard. Install with: pip install streamlit")


def render_detection_viz(
    detection: Dict[str, Any],
    thread: Optional[Dict[str, Any]] = None,
    thread_id: str = "thread",
):
    """
    Render detection visualization section.

    Args:
        detection: Detection result
        thread: Optional thread data for temporal chart
        thread_id: Thread identifier
    """
    _check_streamlit()

    st.subheader("Flame War Detection")

    col1, col2, col3 = st.columns(3)

    with col1:
        score = detection.get("score", 0.0)
        st.metric("Detection Score", f"{score:.2f}")

    with col2:
        is_flame = detection.get("is_flame_war", False)
        st.metric("Is Flame War", "Yes" if is_flame else "No")

    with col3:
        signals = detection.get("signals", {})
        signal_count = sum(1 for v in signals.values() if isinstance(v, (int, float)) and v > 0.5)
        st.metric("Active Signals", signal_count)

    # Signal breakdown chart
    chart = build_detection_chart(detection, thread_id)
    if chart:
        st.altair_chart(chart, width='stretch')

    # Temporal escalation chart
    if thread:
        temporal_chart = build_temporal_escalation(thread, detection)
        if temporal_chart:
            st.altair_chart(temporal_chart, width='stretch')

    # Signal details
    with st.expander("Detection Signals Details"):
        signals = detection.get("signals", {})
        for key, value in signals.items():
            if isinstance(value, (int, float)):
                st.text(f"{key}: {value:.3f}")
            elif isinstance(value, dict):
                st.json(value)


def render_emotion_viz(emotion: Dict[str, Any]):
    """
    Render emotion visualization section.

    Args:
        emotion: Emotion classification result
    """
    _check_streamlit()

    st.subheader("Emotional Analysis")

    # Aggregate emotions
    aggregate = emotion.get("aggregate_emotions", {})

    if aggregate:
        col1, col2, col3 = st.columns(3)

        emotions_list = sorted(aggregate.items(), key=lambda x: x[1], reverse=True)

        with col1:
            if emotions_list:
                top_emotion = emotions_list[0]
                st.metric("Top Emotion", top_emotion[0], f"{top_emotion[1]:.2f}")

        with col2:
            trajectory = emotion.get("trajectory", {})
            overall_valence = trajectory.get("overall_valence", "neutral")
            st.metric("Overall Valence", overall_valence.title())

        with col3:
            intensity = sum(aggregate.values()) / len(aggregate) if aggregate else 0.0
            st.metric("Avg Intensity", f"{intensity:.2f}")

    # Emotion heatmap
    chart = build_emotion_heatmap(emotion)
    if chart:
        st.altair_chart(chart, width='stretch')

    # Per-comment details
    with st.expander("Per-Comment Emotions"):
        per_comment = emotion.get("per_comment", [])
        for i, comment_emotion in enumerate(per_comment):
            st.text(f"Comment {i+1}:")
            emotions = comment_emotion.get("emotions", {})
            for emo, score in sorted(emotions.items(), key=lambda x: x[1], reverse=True)[:3]:
                st.text(f"  {emo}: {score:.2f}")


def render_mediation_viz(mediation: Dict[str, Any]):
    """
    Render mediation visualization section.

    Args:
        mediation: Mediation result
    """
    _check_streamlit()

    st.subheader("Mediation Strategy")

    # Metrics
    col1, col2 = st.columns(2)

    with col1:
        confidence = mediation.get("confidence", 0.5)
        st.metric("Confidence", f"{confidence:.2f}")

    with col2:
        messages = mediation.get("messages", [])
        st.metric("Messages Generated", len(messages))

    # Strategy breakdown
    chart = build_mediation_breakdown(mediation)
    if chart:
        st.altair_chart(chart, width='stretch')

    # Messages
    st.markdown("**Mediation Messages:**")
    for i, msg in enumerate(messages):
        text = msg.get("text", "")
        style = msg.get("style", "neutral")
        st.info(f"**Message {i+1}** ({style}):\n{text}")

    # Strategy details
    with st.expander("Strategy Details"):
        intervention_plan = mediation.get("intervention_plan", {})
        if intervention_plan:
            st.json(intervention_plan)
        else:
            rationale = mediation.get("rationale", "N/A")
            st.text(f"Rationale: {rationale}")


def render_evaluation_viz(evaluation: Dict[str, Any]):
    """
    Render evaluation visualization section.

    Args:
        evaluation: Evaluation result
    """
    _check_streamlit()

    st.subheader("Mediation Evaluation")

    # Check if multi-judge evaluation
    if "consensus" in evaluation:
        # Multi-judge evaluation
        consensus = evaluation.get("consensus", {})
        scores = evaluation.get("scores", {})

        col1, col2, col3 = st.columns(3)

        with col1:
            agreement = consensus.get("agreement", 0.0)
            st.metric("Judge Agreement", f"{agreement:.2%}")

        with col2:
            judges_used = len(consensus.get("judges_used", []))
            total_judges = consensus.get("total_judges", judges_used)
            st.metric("Judges", f"{judges_used}/{total_judges}")

        with col3:
            outliers = consensus.get("outliers_rejected", 0)
            st.metric("Outliers Rejected", outliers)

        # Multi-judge comparison chart
        chart = build_evaluation_comparison(evaluation)
        if chart:
            st.altair_chart(chart, width='stretch')

        # Consensus scores
        st.markdown("**Consensus Scores:**")
        for dim, score in scores.items():
            st.progress(score, text=f"{dim.title()}: {score:.2f}")

    else:
        # Simple evaluation
        scores = evaluation.get("scores", {})

        st.markdown("**Evaluation Scores:**")
        for key, score in scores.items():
            if isinstance(score, (int, float)):
                st.progress(score, text=f"{key.title()}: {score:.2f}")

        explanation = evaluation.get("explanation", "")
        if explanation:
            st.text_area("Explanation", explanation, height=100)


def render_persona_simulation_viz(simulation: Dict[str, Any]):
    """
    Render persona simulation visualization.

    Args:
        simulation: Simulation result from PersonaSimulator
    """
    _check_streamlit()

    st.subheader("De-escalation Simulation")

    improvement = simulation.get("improvement", {})

    # Metrics
    col1, col2, col3 = st.columns(3)

    with col1:
        toxicity_reduction = improvement.get("toxicity_reduction", 0.0)
        st.metric(
            "Toxicity Reduction",
            f"{toxicity_reduction:.2f}",
            delta=f"{toxicity_reduction:.2f}",
            delta_color="inverse"
        )

    with col2:
        constructiveness_gain = improvement.get("constructiveness_gain", 0.0)
        st.metric(
            "Constructiveness Gain",
            f"{constructiveness_gain:.2f}",
            delta=f"{constructiveness_gain:.2f}"
        )

    with col3:
        success = improvement.get("de_escalation_success", False)
        st.metric("De-escalation", "Success" if success else "Partial")

    # Before/After comparison
    col1, col2 = st.columns(2)

    with col1:
        st.markdown("**Pre-Mediation:**")
        pre = simulation.get("pre_mediation", {})
        st.text(f"Aggressor: {pre.get('aggressor_response', 'N/A')[:100]}")
        st.text(f"Victim: {pre.get('victim_response', 'N/A')[:100]}")
        st.text(f"Avg Toxicity: {pre.get('avg_toxicity', 0.0):.2f}")
        st.text(f"Avg Constructiveness: {pre.get('avg_constructiveness', 0.0):.2f}")

    with col2:
        st.markdown("**Post-Mediation:**")
        post = simulation.get("post_mediation", {})
        st.text(f"Aggressor: {post.get('aggressor_response', 'N/A')[:100]}")
        st.text(f"Victim: {post.get('victim_response', 'N/A')[:100]}")
        st.text(f"Avg Toxicity: {post.get('avg_toxicity', 0.0):.2f}")
        st.text(f"Avg Constructiveness: {post.get('avg_constructiveness', 0.0):.2f}")


def render_full_dashboard(result: Dict[str, Any]):
    """
    Render complete pipeline dashboard for a single result.

    Args:
        result: Complete pipeline result including all stages
    """
    _check_streamlit()

    thread = result.get("thread", {})
    detection = result.get("detection", {})
    emotion = result.get("emotion", {})
    mediation = result.get("mediation", {})
    evaluation = result.get("evaluation", {})

    # Thread header
    thread_id = result.get("thread_id", "unknown")
    st.title(f"Pipeline Dashboard: {thread_id}")

    # Thread info
    with st.expander("Thread Details"):
        community = thread.get("community", "N/A")
        comment_count = thread.get("comment_count", 0)
        st.text(f"Community: {community}")
        st.text(f"Comments: {comment_count}")

        comments = thread.get("comments", [])
        for i, comment in enumerate(comments[:5]):
            st.text(f"{i+1}. {comment.get('text', '')[:100]}")

    # Four main sections
    tabs = st.tabs(["Detection", "Emotion", "Mediation", "Evaluation"])

    with tabs[0]:
        render_detection_viz(detection, thread, thread_id)

    with tabs[1]:
        render_emotion_viz(emotion)

    with tabs[2]:
        render_mediation_viz(mediation)

    with tabs[3]:
        render_evaluation_viz(evaluation)


def render_aggregate_dashboard(results: List[Dict[str, Any]]):
    """
    Render aggregate dashboard for multiple results.

    Args:
        results: List of pipeline results
    """
    _check_streamlit()

    st.title("Aggregate Pipeline Metrics")

    # Overall metrics
    col1, col2, col3, col4 = st.columns(4)

    with col1:
        st.metric("Total Results", len(results))

    with col2:
        flame_wars = sum(1 for r in results if r.get("detection", {}).get("is_flame_war", False))
        st.metric("Flame Wars Detected", flame_wars)

    with col3:
        avg_detection = sum(r.get("detection", {}).get("score", 0.0) for r in results) / len(results) if results else 0.0
        st.metric("Avg Detection Score", f"{avg_detection:.2f}")

    with col4:
        evaluations = [r.get("evaluation", {}) for r in results if r.get("evaluation")]
        if evaluations:
            # For multi-judge evaluations
            if "scores" in evaluations[0]:
                all_scores = [
                    sum(e.get("scores", {}).values()) / len(e.get("scores", {}))
                    for e in evaluations
                    if e.get("scores")
                ]
                avg_eval = sum(all_scores) / len(all_scores) if all_scores else 0.0
                st.metric("Avg Eval Score", f"{avg_eval:.2f}")

    # Score distributions
    st.subheader("Score Distributions")

    col1, col2 = st.columns(2)

    with col1:
        detection_chart = build_score_distribution(
            [r.get("detection", {}) for r in results],
            score_key="score",
            title="Detection Score Distribution"
        )
        if detection_chart:
            st.altair_chart(detection_chart, width='stretch')

    with col2:
        # Aggregate evaluation metrics
        evaluations = [r.get("evaluation", {}) for r in results if r.get("evaluation")]
        if evaluations:
            eval_chart = build_aggregate_metrics_chart(evaluations)
            if eval_chart:
                st.altair_chart(eval_chart, width='stretch')
