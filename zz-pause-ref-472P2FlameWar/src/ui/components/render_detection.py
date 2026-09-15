"""Detection and emotion analysis renderers."""
from __future__ import annotations

from typing import Any, Dict, List, Optional, TYPE_CHECKING

import streamlit as st

if TYPE_CHECKING:
    from src.ui.step_state import PipelineStepState
    from src.ui.step_runner import UIStepRunner
    from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator
    from src.ui.utils import parse_manual_conversation
    from src.ui.step_comparison import render_run_history, render_comparison_view, render_export_buttons
else:
    PipelineStepState = None  # type: type
    UIStepRunner = None  # type: type
    PipelineConfig = None  # type: type
    PipelineOrchestrator = None  # type: type
    parse_manual_conversation = None
    render_run_history = None
    render_comparison_view = None
    render_export_buttons = None

try:
    import pandas as pd
except Exception:
    pd = None  # type: ignore[type]

try:
    import altair as alt
except Exception:
    alt = None  # type: ignore[type]

HAS_VIZ_DASHBOARD = False


def _render_detection(result: Optional[Dict[str, Any]]) -> None:
    st.header("Flame War Detection")
    if not result:
        st.info("Select or run a pipeline to explore detection output.")
        return
    records = result.get("results", [])
    if not records:
        st.warning("Selected run contains no thread results.")
        return
    options = {item.get("thread", {}).get("id", f"thread-{idx}"): item for idx, item in enumerate(records)}
    selected_id = st.selectbox("Select thread", list(options.keys()))
    selected = options[selected_id]
    detection = selected.get("detection", {}) or {}
    thread_meta = selected.get("thread", {}) or {}

    cols = st.columns(3)
    cols[0].metric("is_flame_war", detection.get("is_flame_war"))
    cols[1].metric("score", detection.get("score"))
    cols[2].metric("comments", thread_meta.get("comment_count"))

    st.markdown("**Detection Signals**")
    signals = detection.get("signals", {}) or {}

    # Display signals as metrics and tables instead of JSON
    if signals:
        # Key metrics in columns
        signal_cols = st.columns(4)
        signal_cols[0].metric("Personal Attacks", signals.get("personal_attacks", 0))
        signal_cols[1].metric("Mutual Escalation", "Yes" if signals.get("mutual_escalation") else "No")
        signal_cols[2].metric("Hostility Trend", "Yes" if signals.get("hostility_trend") else "No")
        signal_cols[3].metric("Topic Drift", "Yes" if signals.get("topic_drift") else "No")

        # Additional signals in collapsible table
        with st.expander("🔍 All Detection Signals"):
            if pd:
                signal_data = []
                for key, value in signals.items():
                    if key not in ["per_comment_scores", "progressive_scores"]:
                        signal_data.append({"Signal": key, "Value": str(value)})
                if signal_data:
                    df_signals = pd.DataFrame(signal_data)
                    st.dataframe(df_signals, hide_index=True, width='stretch')
            else:
                st.write(signals)
    else:
        st.info("No detection signals available")

    per_scores = (detection.get("signals", {}) or {}).get("per_comment_scores")
    progressive = (detection.get("signals", {}) or {}).get("progressive_scores")
    if per_scores or progressive:
        if pd is not None and alt is not None:
            chart_rows: List[Dict[str, Any]] = []
            if per_scores:
                chart_rows.extend(
                    {"step": idx + 1, "score": float(val or 0.0), "series": "per_comment"}
                    for idx, val in enumerate(per_scores)
                )
            if progressive:
                chart_rows.extend(
                    {"step": idx + 1, "score": float(val or 0.0), "series": "progressive"}
                    for idx, val in enumerate(progressive)
                )
            df_scores = pd.DataFrame(chart_rows)
            if not df_scores.empty:
                trend_chart = (
                    alt.Chart(df_scores)
                    .mark_line(point=True)
                    .encode(
                        x=alt.X("step:Q", title="Comment index"),
                        y=alt.Y("score:Q", title="Score"),
                        color=alt.Color("series:N", title="Series"),
                        tooltip=["series", "step", alt.Tooltip("score:Q", format=".2f")],
                    )
                    .properties(height=280)
                )
                st.altair_chart(trend_chart)
        else:
            if per_scores:
                st.write({"per_comment_scores": per_scores})
            if progressive:
                st.write({"progressive_scores": progressive})

    if not (PipelineStepState and UIStepRunner):
        st.info("Detection step controls unavailable; required UI modules missing.")
        return

    # Re-run detection controls
    step_state = PipelineStepState()
    thread_data = selected.get("thread", {})
    thread_id = thread_data.get("id", "thread")

    with st.expander("⚙️ Re-run Detection with Different Settings"):
        col1, col2 = st.columns(2)

        with col1:
            use_llm = st.checkbox("Include LLM", value=True, key=f"det_llm_{thread_id}")
            byzantine_det = st.checkbox(
                "Byzantine Ensemble",
                value=False,
                key=f"det_byz_{thread_id}",
                help="Query 3-5 providers for consensus"
            )

        with col2:
            if not byzantine_det:
                det_provider = st.selectbox(
                    "Provider",
                    ["auto", "cerebras", "groq"],
                    key=f"det_prov_{thread_id}"
                )

        if st.button("🔄 Re-run Detection", key=f"rerun_det_{thread_id}"):
            with st.spinner("Running detection..."):
                try:
                    from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
                    cfg = PipelineConfig(source="sample", limit=1)
                    orch = PipelineOrchestrator(cfg)
                    runner = UIStepRunner(orch)

                    det_result = runner.run_detection_step(
                        thread_data,
                        use_llm=use_llm,
                        byzantine=byzantine_det,
                        provider=det_provider if not byzantine_det else None
                    )

                    step_state.initialize_thread(thread_id, thread_data)
                    step_state.set_step_result(thread_id, "detection", det_result, {
                        "use_llm": use_llm,
                        "byzantine": byzantine_det,
                        "provider": det_provider if not byzantine_det else "ensemble"
                    })

                    # Clear downstream steps
                    step_state.clear_downstream_steps(thread_id, "detection")

                    st.success("✅ Detection re-run complete!")
                    st.info("⚠️ Cleared dependent steps (emotion, mediation, evaluation)")
                    st.rerun()

                except Exception as e:
                    st.error(f"Detection failed: {e}")

    # Show run history
    history = step_state.get_step_history(thread_id, "detection")
    if history and len(history) > 0 and render_run_history:
        with st.expander(f"📊 Detection Run History ({len(history)} runs)"):
            render_run_history(history, "detection")

        if len(history) > 1 and render_comparison_view:
            with st.expander("🔄 Compare Detection Runs"):
                render_comparison_view(history, "detection")

    st.divider()
    st.markdown("### Quick detector console")
    with st.form("detector-console"):
        console_text = st.text_area("Paste conversation (speaker: text)", height=180)
        include_llm = st.checkbox("Include LLM ensemble if available", value=True)
        console_submit = st.form_submit_button("Run detector console")
        if console_submit:
            try:
                if parse_manual_conversation is None:
                    raise RuntimeError("Manual conversation parser unavailable")
                if PipelineOrchestrator is None or PipelineConfig is None:
                    raise RuntimeError("Pipeline components unavailable")
                thread = parse_manual_conversation(console_text, "console", "console-thread")
                orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
                if include_llm:
                    det = orch.detect(thread)
                else:
                    from src.config.config_settings import config_settings as _settings

                    prev = _settings.detector_mode
                    try:
                        _settings.detector_mode = "heuristic"
                        det = orch.detect(thread)
                    finally:
                        _settings.detector_mode = prev
                st.json(det)
            except Exception as exc:  # pragma: no cover - interactive
                st.error(f"Detector console failed: {exc}")


def _render_emotion(result: Optional[Dict[str, Any]]) -> None:
    st.header("Emotion Analysis")
    st.caption("Per-comment emotion classification with valence/arousal tracking")
    if not result:
        st.info("Select or run a pipeline to inspect emotion output.")
        return
    for item in result.get("results", []):
        thread_meta = item.get("thread", {}) or {}
        st.subheader(f"{thread_meta.get('id', 'thread')} · {thread_meta.get('community', 'n/a')}")
        emotion = item.get("emotion", {}) or {}

        # Display emotion stats as metrics
        stats = emotion.get("thread_stats", {})
        if stats:
            stat_cols = st.columns(4)
            stat_cols[0].metric("Mean Valence", f"{stats.get('mean_v', 0):.2f}", help="Range: -1 (negative) to +1 (positive)")
            stat_cols[1].metric("Mean Arousal", f"{stats.get('mean_a', 0):.2f}", help="Range: 0 (calm) to 1 (intense)")
            stat_cols[2].metric("Emotional Peaks", len(stats.get('peaks', [])), help="Comments with arousal >= 0.8")
            stat_cols[3].metric("Model", emotion.get("model", "rule"))

        per_comment = emotion.get("per_comment") or []

        # Show per-comment emotions as rich table
        if per_comment:
            with st.expander("📊 Per-Comment Emotion Details", expanded=True):
                if pd:
                    emotion_rows = []
                    for i, emo in enumerate(per_comment, 1):
                        emotion_rows.append({
                            "Comment #": i,
                            "Emotion": emo.get("label", "neutral"),
                            "Confidence": f"{emo.get('confidence', 0):.2f}",
                            "Valence": f"{emo.get('valence', 0):.2f}",
                            "Arousal": f"{emo.get('arousal', 0):.2f}"
                        })
                    df_emo = pd.DataFrame(emotion_rows)
                    st.dataframe(df_emo, hide_index=True, width='stretch')
                else:
                    st.write(per_comment)
        if per_comment and pd is not None and alt is not None:
            df = pd.DataFrame(per_comment)
            if not df.empty:
                df["index"] = range(1, len(df) + 1)
                melted = df.melt(
                    id_vars=["index", "id"],
                    value_vars=[col for col in df.columns if col in {"valence", "arousal"}],
                    var_name="metric",
                    value_name="value",
                )
                if not melted.empty:
                    chart = (
                        alt.Chart(melted)
                        .mark_line(point=True)
                        .encode(
                            x=alt.X("index:Q", title="Comment index"),
                            y=alt.Y("value:Q", title="Score"),
                            color=alt.Color("metric:N", title="Metric"),
                            tooltip=["id", "metric", alt.Tooltip("value:Q", format=".2f")],
                        )
                        .properties(height=280)
                    )
                    st.altair_chart(chart)

        # Re-run emotion controls
        if not (PipelineStepState and UIStepRunner):
            st.info("Emotion step controls unavailable; required UI modules missing.")
            continue

        step_state = PipelineStepState()
        thread_data = item.get("thread", {})
        thread_id = thread_data.get("id", "thread")
        detection = item.get("detection", {})

        with st.expander("⚙️ Re-run Emotion Classification"):
            use_goemotions = st.checkbox(
                "Use GoEmotions (28 emotions)",
                value=True,
                key=f"emotion_ge_{thread_id}",
                help="Requires transformers. Falls back to rule-based if unavailable."
            )

            if st.button("🔄 Re-run Emotion", key=f"rerun_emotion_{thread_id}"):
                with st.spinner("Classifying emotions..."):
                    try:
                        from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
                        cfg = PipelineConfig(source="sample", limit=1)
                        orch = PipelineOrchestrator(cfg)
                        runner = UIStepRunner(orch)

                        emotion_result = runner.run_emotion_step(thread_data, detection or {})

                        step_state.initialize_thread(thread_id, thread_data)
                        step_state.set_step_result(thread_id, "emotion", emotion_result, {
                            "use_goemotions": use_goemotions
                        })

                        st.success("✅ Emotion re-classified!")
                        st.rerun()

                    except Exception as e:
                        import traceback
                        st.error(f"Emotion classification failed: {e}")
                        with st.expander("🐛 Error Details"):
                            st.code(traceback.format_exc())

        # Show run history
        history = step_state.get_step_history(thread_id, "emotion")
        if history and len(history) > 0 and render_run_history:
            with st.expander(f"📊 Emotion History ({len(history)} runs)"):
                render_run_history(history, "emotion")

        st.markdown("---")
