"""Mediation and evaluation renderers."""
from __future__ import annotations

from typing import Any, Dict, Optional, TYPE_CHECKING

import streamlit as st

if TYPE_CHECKING:
    from src.ui.step_state import PipelineStepState
    from src.ui.step_runner import UIStepRunner
    from src.ui.step_comparison import render_run_history, render_comparison_view, render_export_buttons
else:
    PipelineStepState: Any = None
    UIStepRunner: Any = None
    render_run_history: Any = None
    render_comparison_view: Any = None
    render_export_buttons: Any = None

try:
    import pandas as pd
except Exception:
    pd = None  # type: ignore[type]

try:
    import altair as alt
except Exception:
    alt = None  # type: ignore[type]

HAS_VIZ_DASHBOARD = False


def _render_mediation(result: Optional[Dict[str, Any]]) -> None:
    st.header("Mediation Strategies")
    st.caption("Suggested moderator prompts with rationale - Re-run with different modes")

    if not result:
        st.info("Select or run a pipeline to review mediation output.")
        return

    if not (PipelineStepState and UIStepRunner):
        st.info("Mediation step controls unavailable; required UI modules missing.")
        return

    step_state = PipelineStepState()

    for item in result.get("results", []):
        thread_meta = item.get("thread", {}) or {}
        thread_id = thread_meta.get('id', 'thread')
        thread_data = item.get("thread", {})
        detection = item.get("detection", {})

        st.subheader(f"{thread_id} · {thread_meta.get('community', 'n/a')}")

        # Get current mediation and history
        current_mediation = item.get("mediation", {}) or {}
        history = step_state.get_step_history(thread_id, "mediation")

        # Display current mediation
        if current_mediation:
            with st.container():
                st.markdown("**Current Mediation:**")

                # Show confidence if available
                confidence = current_mediation.get("confidence")
                if confidence is not None:
                    st.progress(float(confidence), text=f"Confidence: {confidence:.0%}")

                # Show messages
                messages = current_mediation.get("messages") or []
                for idx, msg in enumerate(messages):
                    with st.chat_message("assistant"):
                        st.markdown(msg.get("text", ""))
                        st.caption(f"Style: {msg.get('style', 'neutral')} | {msg.get('reasoning', '')}")

                # Show rationale
                if current_mediation.get("rationale"):
                    st.info(f"**Rationale:** {current_mediation['rationale']}")

                # Show metadata (if Byzantine)
                metadata = current_mediation.get("metadata", {})
                if metadata:
                    with st.expander("🔍 Metadata"):
                        st.json(metadata)

                # Show error if present
                error = current_mediation.get("error")
                if error:
                    st.error(f"Error occurred: {error}")
                    error_trace = current_mediation.get("error_trace")
                    if error_trace:
                        with st.expander("🐛 Error Trace"):
                            st.code(error_trace)

        # Re-run controls
        with st.expander("⚙️ Re-run Mediation with Different Settings"):
            col1, col2 = st.columns(2)

            with col1:
                mode = st.radio(
                    "Mediation Mode",
                    ["Single LLM", "Byzantine Ensemble", "Heuristic"],
                    key=f"mediation_mode_{thread_id}",
                    help="Byzantine queries 3-5 providers for robust consensus"
                )

                if mode == "Single LLM":
                    st.selectbox(
                        "Provider",
                        ["auto", "cerebras", "groq"],
                        key=f"mediation_provider_{thread_id}"
                    )
                    temperature = st.slider(
                        "Temperature",
                        0.0, 1.0, 0.3,
                        key=f"mediation_temp_{thread_id}",
                        help="Higher = more creative"
                    )

            with col2:
                if mode == "Byzantine Ensemble":
                    providers = st.multiselect(
                        "Providers",
                        ["cerebras", "groq"],
                        default=["cerebras", "groq"],
                        key=f"mediation_providers_{thread_id}"
                    )

                st.slider(
                    "Max messages",
                    1, 5, 2,
                    key=f"mediation_num_{thread_id}"
                )

            if st.button("🔄 Re-run Mediation", key=f"rerun_mediation_{thread_id}"):
                with st.spinner("Generating mediation..."):
                    # Check dependencies
                    if not detection:
                        st.error("Detection result not available. Run pipeline first.")
                    else:
                        try:
                            # Initialize step state for this thread
                            step_state.initialize_thread(thread_id, thread_data)

                            # Create orchestrator
                            from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
                            cfg = PipelineConfig(source="sample", limit=1)
                            orch = PipelineOrchestrator(cfg)

                            # Create step runner
                            runner = UIStepRunner(orch)

                            # Run mediation
                            mediation_result = runner.run_mediation_step(
                                thread_data,
                                detection,
                                mode=mode.lower().replace(" ", "_"),
                                temperature=temperature if mode == "Single LLM" else 0.3,
                                providers=providers if mode == "Byzantine Ensemble" else None
                            )

                            # Store result
                            step_state.set_step_result(thread_id, "mediation", mediation_result, {
                                "mode": mode,
                                "temperature": temperature if mode == "Single LLM" else 0.3,
                                "providers": providers if mode == "Byzantine Ensemble" else None
                            })

                            st.success("✅ Mediation re-generated!")
                            st.rerun()

                        except Exception as e:
                            import traceback
                            st.error(f"Mediation failed: {e}")
                            with st.expander("🐛 Error Details"):
                                st.code(traceback.format_exc())

        # Show run history and comparison
        if history and len(history) > 0 and render_run_history:
            with st.expander(f"📊 Run History ({len(history)} runs)"):
                render_run_history(history, "mediation")

            if len(history) > 1 and render_comparison_view:
                with st.expander("🔄 Compare Runs"):
                    render_comparison_view(history, "mediation")

        # Export current mediation
        if current_mediation and render_export_buttons:
            with st.expander("📥 Export Mediation"):
                render_export_buttons("mediation", current_mediation, {}, thread_id)

        st.markdown("---")


def _render_evaluation(result: Optional[Dict[str, Any]]) -> None:
    st.header("Evaluation Metrics")
    st.caption("LLM evaluator outputs or heuristic fallback scores.")
    if not result:
        st.info("Select or run a pipeline to see evaluation metrics.")
        return
    for item in result.get("results", []):
        thread_meta = item.get("thread", {}) or {}
        st.subheader(f"{thread_meta.get('id', 'thread')} · {thread_meta.get('community', 'n/a')}")
        evaluation = item.get("evaluation", {}) or {}

        # Display evaluation scores as metrics instead of JSON
        scores = evaluation.get("scores") or {}
        if scores:
            score_cols = st.columns(len(scores))
            for col, (metric, value) in zip(score_cols, scores.items()):
                col.metric(metric.title(), f"{value:.2f}", help="Score: 0-1")

            # Show explanation
            explanation = evaluation.get("explanation")
            if explanation:
                st.info(f"**Rationale:** {explanation}")

            # Full details in collapsible
            with st.expander("🔍 Evaluation Details"):
                if pd:
                    eval_data = [{"Metric": k.title(), "Score": f"{v:.3f}"} for k, v in scores.items()]
                    st.dataframe(pd.DataFrame(eval_data), hide_index=True)
        else:
            scores = evaluation.get("scores") or {}
        if scores and pd is not None and alt is not None:
            df = pd.DataFrame(
                [
                    {"metric": metric, "value": float(value or 0.0)}
                    for metric, value in scores.items()
                ]
            )
            if not df.empty:
                eval_chart = (
                    alt.Chart(df)
                    .mark_bar()
                    .encode(
                        x=alt.X("metric:N", title="Metric"),
                        y=alt.Y("value:Q", title="Score", scale=alt.Scale(domain=[0, 1])),
                        tooltip=["metric", alt.Tooltip("value:Q", format=".2f")],
                        color=alt.Color("metric:N", legend=None),
                    )
                    .properties(height=220)
                )
                st.altair_chart(eval_chart)

        if not (PipelineStepState and UIStepRunner):
            st.info("Evaluation step controls unavailable; required UI modules missing.")
            st.markdown("---")
            continue

        # Re-run evaluation controls
        step_state = PipelineStepState()
        thread_data = item.get("thread", {})
        thread_id = thread_data.get("id", "thread")
        mediation = item.get("mediation", {})

        with st.expander("⚙️ Re-run Evaluation"):
            byzantine_eval = st.checkbox(
                "Byzantine Ensemble Evaluation",
                value=False,
                key=f"eval_byz_{thread_id}",
                help="Use multiple LLM judges for consensus"
            )

            if st.button("🔄 Re-run Evaluation", key=f"rerun_eval_{thread_id}"):
                with st.spinner("Running evaluation..."):
                    if not mediation:
                        st.error("Mediation result not available. Run mediation first.")
                    else:
                        try:
                            from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
                            cfg = PipelineConfig(source="sample", limit=1)
                            orch = PipelineOrchestrator(cfg)
                            runner = UIStepRunner(orch)

                            eval_result = runner.run_evaluation_step(
                                thread_data,
                                mediation,
                                byzantine=byzantine_eval
                            )

                            step_state.initialize_thread(thread_id, thread_data)
                            step_state.set_step_result(thread_id, "evaluation", eval_result, {
                                "byzantine": byzantine_eval
                            })

                            st.success("✅ Evaluation re-run complete!")
                            st.rerun()

                        except Exception as e:
                            st.error(f"Evaluation failed: {e}")

        # Show history
        eval_history = step_state.get_step_history(thread_id, "evaluation")
        if eval_history and len(eval_history) > 0 and render_run_history:
            with st.expander(f"📊 Evaluation History ({len(eval_history)} runs)"):
                render_run_history(eval_history, "evaluation")

        st.markdown("---")
