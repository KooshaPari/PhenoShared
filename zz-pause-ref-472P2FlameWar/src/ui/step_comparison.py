"""UI components for comparing pipeline step runs."""
from __future__ import annotations

from typing import Dict, Any, List
import json

try:
    import streamlit as st
    import pandas as pd
except ImportError:
    st = None  # type: ignore
    pd = None  # type: ignore


def render_run_history(runs: List[Dict[str, Any]], step_name: str):
    """
    Display run history for a step.

    Args:
        runs: List of run entries
        step_name: Name of the step
    """
    if not st or not runs:
        return

    st.subheader(f"📊 {step_name.title()} Run History ({len(runs)} runs)")

    for i, run in enumerate(reversed(runs)):  # Show newest first
        run_num = len(runs) - i
        config = run.get("config", {})
        result = run.get("result", {})
        timestamp = run.get("timestamp", "")

        with st.expander(f"Run #{run_num} - {timestamp[:19]}", expanded=(i == 0)):
            col1, col2 = st.columns([2, 1])

            with col1:
                st.caption("Configuration")
                st.json(config)

            with col2:
                st.caption("Metrics")
                # Show key metrics based on step
                if step_name == "detection":
                    st.metric("Score", f"{result.get('score', 0):.3f}")
                    st.metric("Is Flame War", result.get("is_flame_war", False))

                elif step_name == "mediation":
                    st.metric("Confidence", f"{result.get('confidence', 0):.2f}")
                    st.metric("Messages", len(result.get("messages", [])))

                elif step_name == "evaluation":
                    scores = result.get("scores", {})
                    if scores:
                        avg_score = sum(scores.values()) / len(scores)
                        st.metric("Avg Score", f"{avg_score:.2f}")

            st.caption("Result")
            st.json(result)

            if st.button(f"✓ Use Run #{run_num}", key=f"use_run_{step_name}_{run_num}_{run.get('timestamp', '')}"):
                return run_num  # Signal to caller to use this run


def render_comparison_view(runs: List[Dict[str, Any]], step_name: str):
    """
    Render side-by-side comparison of multiple runs.

    Args:
        runs: List of runs to compare
        step_name: Name of the step
    """
    if not st or not runs or len(runs) < 2:
        if st and runs and len(runs) == 1:
            st.info("Run this step multiple times to compare results")
        return

    st.subheader("🔄 Compare Runs")

    # Comparison table
    if pd:
        comparison_data = []
        for i, run in enumerate(runs):
            result = run.get("result", {})
            config = run.get("config", {})

            row = {
                "Run": f"#{i+1}",
                "Timestamp": run.get("timestamp", "")[:19],
            }

            # Add step-specific metrics
            if step_name == "detection":
                row["Score"] = f"{result.get('score', 0):.3f}"
                row["Is Flame"] = result.get("is_flame_war", False)
                row["Mode"] = config.get("mode", "standard")

            elif step_name == "mediation":
                row["Mode"] = config.get("mode", "unknown")
                row["Confidence"] = f"{result.get('confidence', 0):.2f}"
                row["Messages"] = len(result.get("messages", []))
                row["Providers"] = ", ".join(result.get("metadata", {}).get("providers_used", []))

            elif step_name == "evaluation":
                scores = result.get("scores", {})
                row["Usefulness"] = f"{scores.get('usefulness', 0):.2f}"
                row["Civility"] = f"{scores.get('civility', 0):.2f}"
                row["Clarity"] = f"{scores.get('clarity', 0):.2f}"

            comparison_data.append(row)

        df = pd.DataFrame(comparison_data)
        st.dataframe(df, width='stretch')

    # Side-by-side detailed view
    st.caption("Detailed Comparison")
    num_cols = min(3, len(runs))
    cols = st.columns(num_cols)

    for col, run in zip(cols, runs[-num_cols:]):  # Show last N
        with col:
            run_num = runs.index(run) + 1
            config = run.get("config", {})
            result = run.get("result", {})

            st.markdown(f"**Run #{run_num}**")
            st.caption(f"{config.get('mode', 'unknown')}")

            # Show key content based on step
            if step_name == "mediation":
                messages = result.get("messages", [])
                for msg in messages[:2]:
                    st.info(msg.get("text", ""))

                conf = result.get("confidence", 0)
                st.progress(conf, text=f"Confidence: {conf:.0%}")

            elif step_name == "detection":
                score = result.get("score", 0)
                st.metric("Score", f"{score:.3f}")
                is_flame = result.get("is_flame_war", False)
                st.metric("Flame War", "Yes" if is_flame else "No")

            # Select button
            if st.button("✓ Select", key=f"select_{step_name}_{run_num}"):
                st.session_state[f"selected_{step_name}_run"] = run_num
                st.success(f"Selected Run #{run_num}")
                st.rerun()


def export_step_result(
    step_name: str,
    result: Dict[str, Any],
    config: Dict[str, Any],
    format: str = "json"
) -> str:
    """
    Export step result to downloadable format.

    Args:
        step_name: Name of step
        result: Step result
        config: Configuration used
        format: Export format (json, yaml)

    Returns:
        Formatted string for download
    """
    export_data = {
        "step": step_name,
        "config": config,
        "result": result,
        "exported_at": pd.Timestamp.now().isoformat() if pd else ""
    }

    if format == "json":
        return json.dumps(export_data, indent=2, ensure_ascii=False)
    elif format == "yaml":
        try:
            import yaml
            return yaml.dump(export_data, default_flow_style=False)
        except ImportError:
            return json.dumps(export_data, indent=2)
    else:
        return str(export_data)


def render_export_buttons(step_name: str, result: Dict[str, Any], config: Dict[str, Any], thread_id: str = "default"):
    """
    Render export buttons for a step result.

    Args:
        step_name: Name of step
        result: Step result
        config: Configuration used
        thread_id: Thread ID for unique keys
    """
    if not st:
        return

    col1, col2 = st.columns(2)

    with col1:
        json_export = export_step_result(step_name, result, config, "json")
        st.download_button(
            label="📥 Download JSON",
            data=json_export,
            file_name=f"{step_name}_result.json",
            mime="application/json",
            key=f"export_json_{step_name}_{thread_id}"
        )

    with col2:
        # Copy to clipboard
        if st.button("📋 Copy JSON", key=f"copy_{step_name}_{thread_id}"):
            st.code(json_export, language="json")
            st.caption("JSON copied to view (select and copy)")
