"""Altair chart builders for pipeline visualization."""
from __future__ import annotations

from typing import Any, Dict, List
import logging

try:
    import altair as alt
    import pandas as pd
    HAS_ALTAIR = True
except ImportError:
    HAS_ALTAIR = False
    alt = None  # type: ignore
    pd = None  # type: ignore

logger = logging.getLogger(__name__)


def _check_dependencies():
    """Check if visualization dependencies are available."""
    if not HAS_ALTAIR:
        raise ImportError(
            "Visualization requires altair and pandas. "
            "Install with: pip install altair pandas"
        )


def build_score_distribution(
    results: List[Dict[str, Any]],
    score_key: str = "score",
    title: str = "Score Distribution",
) -> Any:
    """
    Build score distribution histogram.

    Args:
        results: List of result dicts with scores
        score_key: Key to extract score from
        title: Chart title

    Returns:
        Altair chart
    """
    _check_dependencies()

    # Extract scores
    scores = []
    for r in results:
        if score_key in r:
            scores.append(r[score_key])

    if not scores:
        return None

    df = pd.DataFrame({"score": scores})

    chart = alt.Chart(df).mark_bar().encode(
        x=alt.X("score:Q", bin=alt.Bin(maxbins=20), title="Score"),
        y=alt.Y("count()", title="Count"),
        tooltip=["count()"]
    ).properties(
        title=title,
        width=600,
        height=300
    )

    return chart


def build_detection_chart(
    detection: Dict[str, Any],
    thread_id: str = "thread"
) -> Any:
    """
    Build detection visualization showing signal breakdown.

    Args:
        detection: Detection result
        thread_id: Thread identifier

    Returns:
        Altair chart
    """
    _check_dependencies()

    signals = detection.get("signals", {})

    # Extract signal scores
    data = []
    for key, value in signals.items():
        if isinstance(value, (int, float)):
            data.append({
                "signal": key,
                "value": float(value)
            })

    if not data:
        return None

    df = pd.DataFrame(data)

    chart = alt.Chart(df).mark_bar().encode(
        x=alt.X("value:Q", title="Score", scale=alt.Scale(domain=[0, 1])),
        y=alt.Y("signal:N", title="Signal", sort="-x"),
        color=alt.Color(
            "value:Q",
            scale=alt.Scale(scheme="redyellowgreen", domain=[1, 0]),
            legend=None
        ),
        tooltip=["signal", "value"]
    ).properties(
        title=f"Detection Signals: {thread_id}",
        width=600,
        height=300
    )

    return chart


def build_temporal_escalation(
    thread: Dict[str, Any],
    detection: Dict[str, Any],
) -> Any:
    """
    Build temporal escalation chart showing toxicity over time.

    Args:
        thread: Thread data
        detection: Detection result

    Returns:
        Altair chart
    """
    _check_dependencies()

    comments = thread.get("comments", [])
    signals = detection.get("signals", {})
    per_comment_scores = signals.get("per_comment_scores", [])

    if not per_comment_scores or len(per_comment_scores) != len(comments):
        return None

    # Build temporal data
    data = []
    for i, (comment, score) in enumerate(zip(comments, per_comment_scores)):
        data.append({
            "index": i + 1,
            "score": float(score) if score is not None else 0.0,
            "text_preview": comment.get("text", "")[:50]
        })

    df = pd.DataFrame(data)

    chart = alt.Chart(df).mark_line(point=True).encode(
        x=alt.X("index:Q", title="Comment Index"),
        y=alt.Y("score:Q", title="Toxicity Score", scale=alt.Scale(domain=[0, 1])),
        tooltip=["index", "score", "text_preview"]
    ).properties(
        title="Temporal Escalation Pattern",
        width=600,
        height=300
    )

    # Add threshold line
    threshold = alt.Chart(pd.DataFrame({"y": [0.6]})).mark_rule(
        color="red",
        strokeDash=[5, 5]
    ).encode(y="y:Q")

    return chart + threshold


def build_emotion_heatmap(
    emotion: Dict[str, Any],
) -> Any:
    """
    Build emotion heatmap showing emotions per comment.

    Args:
        emotion: Emotion classification result

    Returns:
        Altair chart
    """
    _check_dependencies()

    per_comment = emotion.get("per_comment", [])

    if not per_comment:
        return None

    # Build heatmap data
    data = []
    for i, comment_emotions in enumerate(per_comment):
        emotions = comment_emotions.get("emotions", {})
        for emotion_name, score in emotions.items():
            data.append({
                "comment": f"C{i+1}",
                "emotion": emotion_name,
                "score": float(score)
            })

    if not data:
        return None

    df = pd.DataFrame(data)

    chart = alt.Chart(df).mark_rect().encode(
        x=alt.X("comment:N", title="Comment"),
        y=alt.Y("emotion:N", title="Emotion"),
        color=alt.Color(
            "score:Q",
            scale=alt.Scale(scheme="blues"),
            title="Intensity"
        ),
        tooltip=["comment", "emotion", "score"]
    ).properties(
        title="Emotion Heatmap",
        width=600,
        height=300
    )

    return chart


def build_mediation_breakdown(
    mediation: Dict[str, Any],
) -> Any:
    """
    Build mediation strategy breakdown chart.

    Args:
        mediation: Mediation result

    Returns:
        Altair chart
    """
    _check_dependencies()

    # Extract strategy info
    intervention_plan = mediation.get("intervention_plan", {})
    primary = intervention_plan.get("primary_strategy", {})
    secondary = intervention_plan.get("secondary_strategy", {})

    data = []

    if primary:
        data.append({
            "strategy": primary.get("name", "Primary"),
            "confidence": primary.get("confidence", 0.5),
            "type": "Primary"
        })

    if secondary:
        data.append({
            "strategy": secondary.get("name", "Secondary"),
            "confidence": secondary.get("confidence", 0.3),
            "type": "Secondary"
        })

    if not data:
        # Fallback: show basic info
        messages = mediation.get("messages", [])
        if messages:
            data.append({
                "strategy": "Standard",
                "confidence": mediation.get("confidence", 0.5),
                "type": "Primary"
            })

    if not data:
        return None

    df = pd.DataFrame(data)

    chart = alt.Chart(df).mark_bar().encode(
        x=alt.X("confidence:Q", title="Confidence", scale=alt.Scale(domain=[0, 1])),
        y=alt.Y("strategy:N", title="Strategy"),
        color=alt.Color("type:N", title="Strategy Type"),
        tooltip=["strategy", "confidence", "type"]
    ).properties(
        title="Mediation Strategy Selection",
        width=600,
        height=200
    )

    return chart


def build_evaluation_comparison(
    evaluation: Dict[str, Any],
) -> Any:
    """
    Build evaluation comparison chart showing multi-judge scores.

    Args:
        evaluation: Evaluation result from multi-model judge

    Returns:
        Altair chart
    """
    _check_dependencies()

    scores = evaluation.get("scores", {})
    per_judge = evaluation.get("per_judge", {})

    if not scores:
        return None

    # Build comparison data
    data = []

    # Consensus scores
    for dimension, score in scores.items():
        data.append({
            "dimension": dimension,
            "judge": "Consensus",
            "score": float(score)
        })

    # Per-judge scores
    for judge, judge_scores in per_judge.items():
        for dimension, score in judge_scores.items():
            data.append({
                "dimension": dimension,
                "judge": judge,
                "score": float(score)
            })

    df = pd.DataFrame(data)

    # Grouped bar chart
    chart = alt.Chart(df).mark_bar().encode(
        x=alt.X("dimension:N", title="Dimension"),
        y=alt.Y("score:Q", title="Score", scale=alt.Scale(domain=[0, 1])),
        color=alt.Color("judge:N", title="Judge"),
        xOffset="judge:N",
        tooltip=["dimension", "judge", "score"]
    ).properties(
        title="Multi-Judge Evaluation Comparison",
        width=600,
        height=350
    )

    return chart


def build_aggregate_metrics_chart(
    evaluations: List[Dict[str, Any]],
) -> Any:
    """
    Build aggregate metrics chart from multiple evaluations.

    Args:
        evaluations: List of evaluation results

    Returns:
        Altair chart showing average scores per dimension
    """
    _check_dependencies()

    # Aggregate scores per dimension
    dimension_scores = {}

    for eval_result in evaluations:
        scores = eval_result.get("scores", {})
        for dim, score in scores.items():
            if dim not in dimension_scores:
                dimension_scores[dim] = []
            dimension_scores[dim].append(float(score))

    # Calculate averages
    data = []
    for dim, scores in dimension_scores.items():
        if scores:
            avg = sum(scores) / len(scores)
            data.append({
                "dimension": dim,
                "average_score": avg,
                "count": len(scores)
            })

    if not data:
        return None

    df = pd.DataFrame(data)

    chart = alt.Chart(df).mark_bar().encode(
        x=alt.X("average_score:Q", title="Average Score", scale=alt.Scale(domain=[0, 1])),
        y=alt.Y("dimension:N", title="Dimension", sort="-x"),
        color=alt.Color(
            "average_score:Q",
            scale=alt.Scale(scheme="greenblue"),
            legend=None
        ),
        tooltip=["dimension", "average_score", "count"]
    ).properties(
        title="Aggregate Evaluation Metrics",
        width=600,
        height=300
    )

    return chart
