"""Metrics and performance renderers."""
from __future__ import annotations

from typing import Any, Dict, List, Optional, TYPE_CHECKING

import streamlit as st

if TYPE_CHECKING:
    from src.utils.metrics import metrics as runtime_metrics
else:
    runtime_metrics: Any = None

try:
    import altair as alt
except ImportError:
    alt = None  # type: ignore[type]

try:
    import pandas as pd
except ImportError:
    pd = None  # type: ignore[type]


def _render_metrics(result: Optional[Dict[str, Any]]) -> None:
    st.header("Metrics Dashboard")
    if not result:
        st.info("Load or run a pipeline to view metrics.")
        return
    records = result.get("results", [])
    if not records:
        st.warning("Selected run does not contain thread results.")
        return

    total_threads = len(records)
    flame_threads = sum(1 for r in records if (r.get("detection", {}) or {}).get("is_flame_war"))
    avg_detection = sum((r.get("detection", {}) or {}).get("score", 0.0) for r in records) / max(total_threads, 1)
    avg_comment_count = sum((r.get("thread", {}) or {}).get("comment_count", 0) for r in records) / max(total_threads, 1)

    cols = st.columns(4)
    cols[0].metric("Threads analysed", total_threads)
    cols[1].metric("Flame war detections", flame_threads)
    cols[2].metric("Avg detection score", f"{avg_detection:.2f}")
    cols[3].metric("Avg comments/thread", f"{avg_comment_count:.1f}")

    evaluation_scores: List[Dict[str, Any]] = []
    detection_scores: List[Dict[str, Any]] = []
    mediation_lengths: List[Dict[str, Any]] = []

    for r in records:
        thread_id = r.get("thread_id") or (r.get("thread", {}) or {}).get("id")
        detection = r.get("detection", {}) or {}
        evaluation = r.get("evaluation", {}) or {}
        mediation = r.get("mediation", {}) or {}

        detection_scores.append(
            {
                "thread": thread_id,
                "score": float(detection.get("score", 0.0) or 0.0),
                "is_flame_war": bool(detection.get("is_flame_war")),
            }
        )

        scores = evaluation.get("scores") or {}
        for metric_name, value in scores.items():
            try:
                metric_value = float(value)
            except Exception:
                continue
            evaluation_scores.append({"metric": metric_name, "value": metric_value, "thread": thread_id})

        messages = mediation.get("messages") or []
        mediation_lengths.append({"thread": thread_id, "messages": len(messages)})

    if pd is not None:
        st.markdown("### Evaluation score averages")
        if evaluation_scores:
            df_scores = pd.DataFrame(evaluation_scores)
            grouped = df_scores.groupby("metric", as_index=False)["value"].mean().sort_values("value", ascending=False)
            if alt is not None and not grouped.empty:
                eval_chart = (
                    alt.Chart(grouped)
                    .mark_bar()
                    .encode(
                        x=alt.X("metric:N", title="Metric"),
                        y=alt.Y("value:Q", title="Average score", scale=alt.Scale(domain=[0, 1])),
                        color=alt.Color("metric:N", legend=None),
                        tooltip=["metric", alt.Tooltip("value:Q", format=".2f")],
                    )
                    .properties(height=260)
                )
                st.altair_chart(eval_chart)
            st.dataframe(grouped, hide_index=True)
        else:
            st.info("Evaluation scores are unavailable for this run.")

        st.markdown("### Detection score distribution")
        if detection_scores:
            df_detect = pd.DataFrame(detection_scores).sort_values("score", ascending=False)
            if alt is not None and not df_detect.empty:
                detect_chart = (
                    alt.Chart(df_detect)
                    .mark_line(point=True)
                    .encode(
                        x=alt.X("thread:N", title="Thread"),
                        y=alt.Y("score:Q", title="Detection score"),
                        color=alt.Color("is_flame_war:N", title="Flame war"),
                        tooltip=["thread", alt.Tooltip("score:Q", format=".2f"), "is_flame_war"],
                    )
                    .properties(height=240)
                )
                st.altair_chart(detect_chart)
            else:
                st.line_chart(data=df_detect.set_index("thread")["score"], height=240)
            flame_count = int(df_detect["is_flame_war"].sum())
            st.write({"flame_war_threads": flame_count, "non_flame_threads": int(len(df_detect) - flame_count)})
        else:
            st.info("Detection scores are unavailable for this run.")

        st.markdown("### Mediation message volume")
        if mediation_lengths:
            df_med = pd.DataFrame(mediation_lengths)
            if alt is not None and not df_med.empty:
                med_chart = (
                    alt.Chart(df_med)
                    .mark_bar()
                    .encode(
                        x=alt.X("thread:N", title="Thread"),
                        y=alt.Y("messages:Q", title="Messages"),
                        tooltip=["thread", "messages"],
                        color=alt.value("#7b1fa2"),
                    )
                    .properties(height=240)
                )
                st.altair_chart(med_chart)
            else:
                st.bar_chart(data=df_med.set_index("thread"), y="messages", height=240)
        else:
            st.info("No mediation messages recorded for this run.")
    else:
        st.info("Install pandas to enable charts.")
        st.json({"evaluation_scores": evaluation_scores, "detection_scores": detection_scores, "mediation_lengths": mediation_lengths})

    st.markdown("---")
    st.caption("Use the stage-specific tabs to inspect raw outputs; this dashboard aggregates the selected run.")

