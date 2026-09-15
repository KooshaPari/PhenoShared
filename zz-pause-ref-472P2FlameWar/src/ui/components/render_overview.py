"""Overview and thread display renderers."""
from __future__ import annotations

from typing import Any, Dict, Optional, TYPE_CHECKING

import streamlit as st

if TYPE_CHECKING:
    from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator
    from src.ui.step_runner import PipelineStepState, UIStepRunner
    from src.ui.components.thread_viz import render_thread_interaction_network
    from src.ui.utils import APP_COLORS, _format_pct, _format_float, _prepare_result_frames
else:
    PipelineConfig: Any = None
    PipelineOrchestrator: Any = None
    PipelineStepState: Any = None
    UIStepRunner: Any = None
    render_thread_interaction_network: Any = None
    APP_COLORS = {"primary": "#1f77b4", "warning": "#ff7f0e", "accent": "#2ca02c"}
    def _format_pct(x):
        return f"{x:.1f}%" if x is not None else "-"
    def _format_float(x):
        return f"{x:.2f}" if x is not None else "-"
    def _prepare_result_frames(records):
        return None, None

try:
    from src.detection.heuristic_detector import score_text
except ImportError:
    def score_text(text):
        return 0.0

try:
    import pandas as pd
except Exception:
    pd = None  # type: ignore[type]

try:
    import altair as alt
except Exception:
    alt = None  # type: ignore[type]

try:
    from src.ui.step_runner import PipelineStepState, UIStepRunner
except ImportError:
    PipelineStepState: Any = None
    UIStepRunner: Any = None

HAS_VIZ_DASHBOARD = False


def _render_overview(result: Optional[Dict[str, Any]]) -> None:
    st.header("Pipeline Overview")
    if not result:
        st.info("Select or run a pipeline to view the overview.")
        return

    # Step-by-step status visualization
    records = result.get("results", [])
    if records and PipelineStepState and UIStepRunner:
        st.subheader("Pipeline Steps Status")
        step_state = PipelineStepState()

        # Show status for first thread as example
        first_thread = records[0].get("thread", {})
        thread_id = first_thread.get("id", "thread")

        # Create step status indicators
        steps_cols = st.columns(4)
        step_names = ["Detection", "Emotion", "Mediation", "Evaluation"]
        step_keys = ["detection", "emotion", "mediation", "evaluation"]

        for col, name, key in zip(steps_cols, step_names, step_keys):
            with col:
                status = step_state.get_step_status(thread_id, key)
                history = step_state.get_step_history(thread_id, key)

                if status == "complete":
                    st.success(f"✅ {name}")
                    st.caption(f"{len(history)} run(s)")

                    # Show quick preview of result
                    step_result = step_state.get_step_result(thread_id, key)
                    if step_result:
                        if key == "detection":
                            score = step_result.get("score", 0)
                            st.caption(f"Score: {score:.2f}")
                        elif key == "emotion":
                            stats = step_result.get("thread_stats", {})
                            if stats:
                                st.caption(f"V:{stats.get('mean_v', 0):.2f} A:{stats.get('mean_a', 0):.2f}")
                        elif key == "mediation":
                            conf = step_result.get("confidence")
                            if conf:
                                st.caption(f"Conf: {conf:.0%}")
                        elif key == "evaluation":
                            scores = step_result.get("scores", {})
                            if scores:
                                avg = sum(scores.values()) / len(scores)
                                st.caption(f"Avg: {avg:.2f}")

                    # Add re-run button
                    if st.button("🔄 Re-run", key=f"overview_rerun_{key}_{thread_id}", help=f"Re-run {name} step"):
                        # Navigate to that tab (Streamlit doesn't support direct tab navigation)
                        st.info(f"Go to {name} tab and use re-run controls there")
                elif status == "ready":
                    st.info(f"⚪ {name}")
                    st.caption("Ready to run")
                    # Add run button for ready steps
                    if st.button("▶ Run", key=f"overview_run_{key}_{thread_id}", help=f"Run {name} step"):
                        # Actually run the step
                        with st.spinner(f"Running {name}..."):
                            try:
                                from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
                                cfg = PipelineConfig(source="sample", limit=1)
                                orch = PipelineOrchestrator(cfg)
                                runner = UIStepRunner(orch)

                                # Get dependencies
                                detection = step_state.get_step_result(thread_id, "detection")
                                mediation = step_state.get_step_result(thread_id, "mediation")

                                # Run appropriate step
                                if key == "emotion":
                                    result = runner.run_emotion_step(first_thread, detection or {})
                                    step_state.set_step_result(thread_id, "emotion", result, {"source": "overview"})
                                elif key == "mediation":
                                    if detection:
                                        result = runner.run_mediation_step(first_thread, detection, mode="llm")
                                        step_state.set_step_result(thread_id, "mediation", result, {"source": "overview"})
                                    else:
                                        st.error("Detection required first")
                                elif key == "evaluation":
                                    if mediation:
                                        result = runner.run_evaluation_step(first_thread, mediation)
                                        step_state.set_step_result(thread_id, "evaluation", result, {"source": "overview"})
                                    else:
                                        st.error("Mediation required first")

                                st.success(f"✅ {name} completed!")
                                st.rerun()
                            except Exception as e:
                                st.error(f"{name} failed: {e}")
                else:
                    st.warning(f"🔒 {name}")
                    can_run, reason = step_state.can_run_step(thread_id, key)
                    st.caption(reason)

        st.markdown("---")
    elif records:
        st.warning("Pipeline step controls unavailable; required UI modules missing.")
    extras = st.session_state.get("active_run_extras") or {}
    if extras.get("status_log"):
        with st.expander("Pipeline status log", expanded=False):
            st.code("\n".join(extras["status_log"]), language="text")
    params = st.session_state.get("pipeline_params") or {}
    result.get("metrics") or {}
    records = result.get("results", [])
    if not records:
        st.warning("Selected run contains no thread results.")
        return
    thread_df, comment_df = _prepare_result_frames(records)

    if thread_df is not None and not thread_df.empty:
        threads_processed = len(thread_df)
        flame_count = int(thread_df["is_flame"].astype(int).sum())
        flame_rate = (flame_count / threads_processed) * 100 if threads_processed else None
        avg_comments = float(thread_df["comment_count"].mean()) if not thread_df["comment_count"].empty else None
        avg_detection = float(thread_df["detection_score"].dropna().mean()) if not thread_df["detection_score"].dropna().empty else None
        median_detection = float(thread_df["detection_score"].dropna().median()) if not thread_df["detection_score"].dropna().empty else None
    else:
        threads_processed = len(records)
        flame_count = sum(1 for item in records if (item.get("detection") or {}).get("is_flame_war"))
        flame_rate = (flame_count / threads_processed * 100) if threads_processed else None
        comment_counts = [len((item.get("thread") or {}).get("comments", []) or []) for item in records]
        avg_comments = (sum(comment_counts) / len(comment_counts)) if comment_counts else None
        scores = [float((item.get("detection") or {}).get("score")) for item in records if (item.get("detection") or {}).get("score") is not None]
        avg_detection = (sum(scores) / len(scores)) if scores else None
        median_detection = sorted(scores)[len(scores) // 2] if scores else None

    if comment_df is not None and not comment_df.empty:
        total_comments = len(comment_df)
        avg_toxicity = float(comment_df["toxicity"].mean()) if not comment_df["toxicity"].empty else None
    else:
        total_comments = sum(len((item.get("thread") or {}).get("comments", []) or []) for item in records)
        toxicity_vals = []  # type: List[float]
        if comment_df is None:  # only compute when pandas unavailable
            for item in records:
                for comment in (item.get("thread") or {}).get("comments", []) or []:
                    text = comment.get("text") or ""
                    try:
                        toxicity_vals.append(float(score_text(text)))
                    except Exception:
                        continue
        avg_toxicity = (sum(toxicity_vals) / len(toxicity_vals)) if toxicity_vals else None

    avg_comments_delta = f"avg {avg_comments:.1f}/thread" if avg_comments is not None else None
    metrics_cols = st.columns(5)
    metrics_cols[0].metric("Source", result.get("source", "-"))
    metrics_cols[1].metric("Threads processed", f"{threads_processed:,}", f"limit {params.get('limit', '-')}")
    metrics_cols[2].metric("Flagged flame wars", f"{flame_count:,}", _format_pct(flame_rate))
    metrics_cols[3].metric("Avg detection score", _format_float(avg_detection), f"median {_format_float(median_detection)}")
    metrics_cols[4].metric("Comments analysed", f"{total_comments:,}", avg_comments_delta)

    if avg_toxicity is not None:
        st.markdown(
            f"<div class='fw-highlight'>Average heuristic toxicity across comments: <strong>{avg_toxicity:.2f}</strong></div>",
            unsafe_allow_html=True,
        )

    if alt is not None and thread_df is not None and not thread_df.empty:
        chart_cols = st.columns(2)
        score_hist = (
            alt.Chart(thread_df.dropna(subset=["detection_score"]))
            .mark_bar(color=APP_COLORS.get("primary", "#1f77b4"), opacity=0.85)
            .encode(
                x=alt.X("detection_score:Q", bin=alt.Bin(maxbins=16), title="Detection score"),
                y=alt.Y("count()", title="Threads"),
                tooltip=["count()"],
            )
            .properties(height=260, title="Detection score distribution")
        )
        chart_cols[0].altair_chart(score_hist)

        if comment_df is not None and not comment_df.empty:
            toxicity_scatter = (
                alt.Chart(comment_df)
                .mark_circle(size=70, color=APP_COLORS.get("warning", "#ff7f0e"), opacity=0.7)
                .encode(
                    x=alt.X("word_len:Q", title="Words per comment"),
                    y=alt.Y("toxicity:Q", title="Heuristic toxicity"),
                    tooltip=["thread_id", "author", "preview", alt.Tooltip("toxicity:Q", format=".2f")],
                )
                .properties(height=260, title="Comment toxicity vs. length")
            )
            chart_cols[1].altair_chart(toxicity_scatter)
        else:
            chart_cols[1].markdown(
                "<div class='fw-warning'>No comment payload available for visualisation.</div>",
                unsafe_allow_html=True,
            )
    elif alt is not None:
        st.info("Insufficient data for visualisations.")

    if pd is not None and thread_df is not None and not thread_df.empty:
        with st.container():
            st.markdown("### Thread & community insights")
            community_summary = (
                thread_df.assign(flame_flag=thread_df["is_flame"].astype(int))
                .groupby("community", dropna=False)
                .agg(
                    threads=("thread_id", "count"),
                    flame_threads=("flame_flag", "sum"),
                    avg_comments=("comment_count", "mean"),
                    avg_score=("detection_score", "mean"),
                )
                .reset_index()
                .sort_values("threads", ascending=False)
                .head(10)
            )
            community_summary["flame_rate"] = (
                community_summary["flame_threads"] / community_summary["threads"] * 100
            ).round(1)
            st.dataframe(
                community_summary.rename(
                    columns={
                        "community": "Community",
                        "threads": "Threads",
                        "flame_threads": "Flame threads",
                        "flame_rate": "Flame %",
                        "avg_comments": "Avg comments",
                        "avg_score": "Avg score",
                    }
                ),
                hide_index=True,
            )

    if pd is not None and comment_df is not None and not comment_df.empty:
        st.markdown("### Comment insights")
        top_cols = st.columns(2)

        top_toxic = (
            comment_df.sort_values("toxicity", ascending=False)
            .head(5)[["thread_id", "author", "preview", "toxicity"]]
            .rename(
                columns={
                    "thread_id": "Thread",
                    "author": "Author",
                    "preview": "Preview",
                    "toxicity": "Toxicity",
                }
            )
        )
        top_cols[0].dataframe(top_toxic, hide_index=True)

        author_summary = (
            comment_df.groupby("author", dropna=False)
            .agg(
                comments=("comment_id", "count"),
                avg_toxicity=("toxicity", "mean"),
            )
            .reset_index()
            .rename(columns={"author": "Author"})
            .sort_values(["comments", "avg_toxicity"], ascending=[False, False])
            .head(5)
        )
        author_summary["avg_toxicity"] = author_summary["avg_toxicity"].round(2)
        top_cols[1].dataframe(author_summary, hide_index=True)

        if alt is not None:
            timeline = (
                alt.Chart(comment_df)
                .mark_bar(color=APP_COLORS.get("accent", "#2ca02c"), opacity=0.8)
                .encode(
                    x=alt.X("comment_index:Q", bin=alt.Bin(maxbins=20), title="Comment order"),
                    y=alt.Y("count()", title="Comments"),
                    tooltip=["count()"],
                )
                .properties(height=220, title="Conversation momentum (comments by position)")
            )
            st.altair_chart(timeline)

    with st.expander("Raw stage snapshots", expanded=False):
        for item in records:
            thread = item.get("thread", {}) or {}
            st.subheader(f"{thread.get('id', 'thread')} · {thread.get('community', 'n/a')}")
            st.json(
                {
                    "detection": item.get("detection"),
                    "emotion": item.get("emotion"),
                    "mediation": item.get("mediation"),
                    "evaluation": item.get("evaluation"),
                }
            )
            st.markdown("---")


def _render_threads(result: Optional[Dict[str, Any]]) -> None:
    st.header("Thread Explorer")
    if not result:
        st.info("Load a pipeline run to inspect thread data.")
        return
    records = result.get("results", [])
    if not records:
        st.warning("Selected run has no thread records.")
        return
    st.caption(f"{len(records)} thread(s) available.")
    for idx, item in enumerate(records, start=1):
        thread = item.get("thread", {}) or {}
        detection = item.get("detection", {}) or {}
        title = f"{idx}. {thread.get('id', 'thread')} · {thread.get('community', 'n/a')}"
        with st.expander(title, expanded=False):
            st.markdown("**Detection summary**")
            st.write({"is_flame": detection.get("is_flame_war"), "score": detection.get("score")})
            st.markdown("**Interaction network**")
            if render_thread_interaction_network:
                render_thread_interaction_network(thread)
            comments = thread.get("comments") or []
            if comments:
                rows = []
                for c_idx, comment in enumerate(comments, start=1):
                    text = comment.get("text", "")
                    rows.append(
                        {
                            "#": c_idx,
                            "comment_id": comment.get("id"),
                            "author": comment.get("author"),
                            "preview": text[:120],
                            "toxicity_heuristic": round(score_text(text), 3),
                        }
                    )
                if pd is not None:
                    df = pd.DataFrame(rows)
                    st.dataframe(df, hide_index=True)
                    if alt is not None and not df.empty:
                        melted = df.melt(id_vars=["#", "comment_id", "author"], value_vars=["toxicity_heuristic"], var_name="metric", value_name="value")
                        bar = (
                            alt.Chart(melted)
                            .mark_bar()
                            .encode(
                                x=alt.X("#:O", title="Comment"),
                                y=alt.Y("value:Q", title="Heuristic toxicity"),
                                tooltip=["comment_id", "author", "value"],
                                color=alt.value(APP_COLORS.get("warning", "#ff7f0e")),
                            )
                            .properties(height=220)
                        )
                        st.altair_chart(bar)
                else:
                    st.json(rows)
                st.markdown("**Full comments**")
                for comment in comments:
                    st.markdown(f"- `{comment.get('id')}` · **{comment.get('author', 'anon')}**: {comment.get('text', '')}")
            else:
                st.info("Thread payload does not include comment details.")
