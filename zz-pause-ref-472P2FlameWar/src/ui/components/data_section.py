"""Data input section components."""
from __future__ import annotations

import json
from typing import Any, Dict, Optional

import streamlit as st

try:
    from src.config.settings import settings
except ImportError:
    settings = None  # type: ignore

from src.ui.run_manager import RunManager
from src.ui.components.feedback import _make_feedback_panel, run_pipeline_with_feedback
from src.ui.utils import (
    MANUAL_DEFAULT_TEXT,
    PRESET_TEMPLATES,
    parse_manual_conversation,
    normalize_thread_list,
    _timestamp,
    MAX_PIPELINE_LIMIT,
)
from src.ui.run_manager import _store_and_report
from src.pipeline.orchestrator import PipelineConfig


def _render_data_section(manager: RunManager) -> Optional[Dict[str, Any]]:
    st.header("Data & Runs")
    if settings is not None:
        st.caption(f"History stored in `{settings.pipeline_history_db_path}`")
    else:
        st.caption("History stored in pipeline database")
    runs = manager.list_runs()
    if runs:
        options = [run["id"] for run in runs]
        if "active-run-select" not in st.session_state or st.session_state["active-run-select"] not in options:
            st.session_state["active-run-select"] = manager.active_id or options[0]
        selected_id = st.selectbox(
            "Available runs",
            options=options,
            key="active-run-select",
            format_func=manager.format_label,
        )
        manager.set_active(selected_id)
        manage_cols = st.columns(3)
        if manage_cols[0].button("Refresh", key="runs-refresh"):
            manager.refresh()
        if manage_cols[1].button("Delete selected", key="runs-delete"):
            deleted = manager.delete(selected_id)
            if deleted:
                st.session_state.pop("active-run-select", None)
                st.success("Run deleted.")
            else:
                st.warning("Selected run no longer exists.")
        if manage_cols[2].button("Clear all", key="runs-clear"):
            manager.clear()
            st.session_state.pop("active-run-select", None)
            st.info("History cleared.")
        active = manager.get_active()
        if active:
            params = active.get("params", {})
            st.caption(
                f"Source: {params.get('source', '-')}, Limit: {params.get('limit', '-')}, Origin: {params.get('origin', '-')}, Stored: {active.get('created_at', '-')}."
            )
            st.session_state["active_run_extras"] = active.get("extras", {})
        else:
            st.session_state["active_run_extras"] = {}
    else:
        st.info("Run the pipeline or load data below to populate the dashboard.")
        st.session_state.pop("active-run-select", None)
        st.session_state.pop("active_run_extras", None)

    with st.expander("Load or process data", expanded=False):
        tabs = st.tabs(["Manual", "Upload JSON", "Preset", "Pipeline source"])

        with tabs[0]:
            manual_panel = _make_feedback_panel()
            with st.form("manual-input"):
                manual_thread_id = st.text_input("Thread ID", value="manual-thread")
                manual_community = st.text_input("Community", value="r/example")
                manual_text = st.text_area("Conversation (speaker: text)", value=MANUAL_DEFAULT_TEXT, height=200)
                manual_submit = st.form_submit_button("Run pipeline on manual input")
                if manual_submit:
                    try:
                        thread = parse_manual_conversation(manual_text, manual_community, manual_thread_id)
                    except Exception as exc:  # pragma: no cover - interactive
                        st.error(f"Manual input failed: {exc}")
                    else:
                        run_pipeline_with_feedback(
                            manager,
                            origin="manual",
                            panel=manual_panel,
                            threads=[thread],
                            source_label="manual",
                            extra_params={"limit": 1},
                        )

        with tabs[1]:
            upload_panel = _make_feedback_panel()
            with st.form("upload-input"):
                uploaded = st.file_uploader(
                    "Upload thread JSON (single thread, list, or full pipeline result)",
                    type=["json"],
                    accept_multiple_files=False,
                )
                treat_as_result = st.checkbox("Treat JSON as full pipeline result", value=False)
                upload_submit = st.form_submit_button("Process upload")
                if upload_submit:
                    if not uploaded:
                        st.warning("Upload a JSON file first.")
                    else:
                        result: Optional[Dict[str, Any]] = None
                        try:
                            payload = json.loads(uploaded.getvalue().decode("utf-8"))
                            if treat_as_result or (isinstance(payload, dict) and "results" in payload):
                                result = payload
                            else:
                                threads = normalize_thread_list(payload)
                                run_pipeline_with_feedback(
                                    manager,
                                    origin="upload",
                                    panel=upload_panel,
                                    threads=threads,
                                    source_label="uploaded",
                                    extra_params={"limit": len(threads)},
                                )
                        except Exception as exc:  # pragma: no cover - interactive
                            st.error(f"Could not process uploaded JSON: {exc}")
                        else:
                            if result is not None:
                                upload_panel["progress"].empty()
                                upload_panel["status"].info("Loaded existing pipeline result from upload.")
                                log_line = f"[{_timestamp()}] Loaded pipeline result from upload."
                                upload_panel["log"].code(log_line, language="text")
                                _store_and_report(
                                    manager,
                                    origin="upload",
                                    result=result,
                                    extra_params={"limit": result.get("count")},
                                    extras={"status_log": [log_line]},
                                )

        with tabs[2]:
            preset_panel = _make_feedback_panel()
            with st.form("preset-input"):
                preset_name = st.selectbox("Choose preset", list(PRESET_TEMPLATES.keys()))
                preset_submit = st.form_submit_button("Run preset through pipeline")
                if preset_submit:
                    try:
                        threads = PRESET_TEMPLATES[preset_name]()
                    except Exception as exc:  # pragma: no cover - interactive
                        st.error(f"Preset failed: {exc}")
                    else:
                        run_pipeline_with_feedback(
                            manager,
                            origin=f"preset:{preset_name}",
                            panel=preset_panel,
                            threads=threads,
                            source_label=f"preset:{preset_name}",
                            extra_params={"limit": len(threads)},
                        )

        with tabs[3]:
            defaults = PipelineConfig()
            inline_panel = _make_feedback_panel()
            with st.form("inline-pipeline"):
                source = st.selectbox("Thread source", options=["hf", "reddit"], key="inline-source")
                limit = st.slider(
                    "Thread limit",
                    min_value=1,
                    max_value=MAX_PIPELINE_LIMIT,
                    value=min(MAX_PIPELINE_LIMIT, max(1, defaults.limit)),
                    key="inline-limit",
                )
                inline_use_cache = st.checkbox(
                    "Reuse cached run when available",
                    value=True,
                    key="inline-use-cache",
                )
                advanced = st.expander("Advanced knobs", expanded=False)
                cfg_kwargs: Dict[str, Any] = {"source": source, "limit": limit}
                with advanced:
                    cfg_kwargs["max_concurrency"] = st.number_input("Max concurrency", min_value=1, max_value=16, value=int(defaults.max_concurrency), key="inline-concurrency")
                    cfg_kwargs["rate_limit_per_minute"] = st.number_input("Rate limit (req/min)", min_value=0, max_value=200, value=int(defaults.rate_limit_per_minute or 60), key="inline-rate-limit")
                    cfg_kwargs["rate_limit_burst"] = st.number_input("Rate limit burst", min_value=0, max_value=120, value=int(defaults.rate_limit_burst or cfg_kwargs["max_concurrency"] * 2), key="inline-rate-burst")
                    cfg_kwargs["show_progress"] = st.checkbox("Show tqdm progress bar", value=False, key="inline-progress")
                    if source == "hf":
                        st.markdown("**HF parameters**")
                        cfg_kwargs["hf_target_comments"] = st.number_input("Target comments", min_value=1, max_value=50, value=defaults.hf_target_comments, key="inline-hf-target")
                        cfg_kwargs["hf_max_comments"] = st.number_input("Max comments", min_value=5, max_value=100, value=defaults.hf_max_comments, key="inline-hf-max")
                        cfg_kwargs["hf_strict_min_comments"] = st.checkbox("Strict min comments", value=defaults.hf_strict_min_comments, key="inline-hf-strict")
                        cfg_kwargs["hf_attempts"] = st.number_input("Attempts", min_value=1, max_value=10, value=defaults.hf_attempts, key="inline-hf-attempts")
                        cfg_kwargs["hf_scan_cap"] = st.number_input("Scan cap", min_value=1000, max_value=200000, step=1000, value=defaults.hf_scan_cap, key="inline-hf-scan")
                inline_submit = st.form_submit_button("Run pipeline now")
                if inline_submit:
                    run_pipeline_with_feedback(
                        manager,
                        origin="inline",
                        panel=inline_panel,
                        cfg_kwargs=cfg_kwargs,
                        extra_params=cfg_kwargs,
                        use_cache=inline_use_cache,
                    )

    return manager.get_active_result()

