"""Sidebar configuration components."""
from __future__ import annotations

from typing import Any, Dict

import streamlit as st

from src.config.config_settings import config_settings as settings
from src.pipeline.orchestrator import PipelineConfig
from src.ui.run_manager import RunManager
from src.ui.components.feedback import _make_feedback_panel, run_pipeline_with_feedback
from src.ui.utils import MAX_PIPELINE_LIMIT

SIDEBAR_HELP = """
**Quick Start**
1. Run the pipeline from the sidebar (pick source + limit, expand advanced knobs as needed).
2. Use the data panel to load manual samples, uploads, or presets.
3. Explore each tab for stage-specific inspection, metrics, tests, and configuration.
"""


def _configure_sidebar(manager: RunManager) -> None:
    with st.sidebar:
        st.markdown(SIDEBAR_HELP)
        st.divider()
        st.subheader("Run Pipeline")
        st.caption("Latest run feedback")
        sidebar_panel = _make_feedback_panel()
        defaults = PipelineConfig()
        with st.form("sidebar-runner", clear_on_submit=False):
            source = st.selectbox("Thread source", options=["hf", "reddit"], key="sidebar-source")
            # Thread limit: number input with +/- buttons
            default_limit = int(min(MAX_PIPELINE_LIMIT, max(1, defaults.limit)))
            limit = st.number_input(
                "Thread limit",
                min_value=1,
                max_value=MAX_PIPELINE_LIMIT,
                value=default_limit,
                step=1,
                key="sidebar-limit",
            )
            use_cache = st.checkbox(
                "Reuse cached run when available",
                value=True,
                key="sidebar-use-cache",
                help="Skips execution when an identical configuration was run earlier in this workspace.",
            )
            advanced = st.expander("Advanced options", expanded=False)
            adv_values: Dict[str, Any] = {}
            with advanced:
                adv_values["max_concurrency"] = st.number_input("Max concurrency", min_value=1, max_value=16, value=int(defaults.max_concurrency), key="sidebar-concurrency")
                adv_values["rate_limit_per_minute"] = st.number_input(
                    "Rate limit (requests/min)",
                    min_value=0,
                    max_value=180,
                    value=int(defaults.rate_limit_per_minute or 60),
                    help="0 disables rate limiting.",
                    key="sidebar-rate-limit",
                )
                adv_values["rate_limit_burst"] = st.number_input(
                    "Rate limit burst",
                    min_value=0,
                    max_value=120,
                    value=int(defaults.rate_limit_burst or adv_values["max_concurrency"] * 2),
                    key="sidebar-rate-burst",
                )
                adv_values["show_progress"] = st.checkbox("Show tqdm progress bar", value=False, key="sidebar-progress")
                if source == "hf":
                    st.markdown("**HF parameters**")
                    adv_values["hf_target_comments"] = st.number_input("Target comments", min_value=1, max_value=50, value=defaults.hf_target_comments, key="sidebar-hf-target")
                    adv_values["hf_max_comments"] = st.number_input("Max comments", min_value=5, max_value=100, value=defaults.hf_max_comments, key="sidebar-hf-max")
                    adv_values["hf_strict_min_comments"] = st.checkbox("Strict min comments", value=defaults.hf_strict_min_comments, key="sidebar-hf-strict")
                    adv_values["hf_attempts"] = st.number_input("Attempts", min_value=1, max_value=10, value=defaults.hf_attempts, key="sidebar-hf-attempts")
                    adv_values["hf_scan_cap"] = st.number_input("Scan cap", min_value=1000, max_value=200000, step=1000, value=defaults.hf_scan_cap, key="sidebar-hf-scan")
            run_clicked = st.form_submit_button("Run pipeline")
            if run_clicked:
                cfg_kwargs = {"source": source, "limit": limit}
                cfg_kwargs.update(adv_values)
                run_pipeline_with_feedback(
                    manager,
                    origin="sidebar",
                    panel=sidebar_panel,
                    cfg_kwargs=cfg_kwargs,
                    extra_params={"limit": limit, **adv_values},
                    use_cache=use_cache,
                )
        st.divider()
        st.subheader("Environment")
        st.write(
            {
                "llm_provider": settings.llm_provider,
                "detector_mode": settings.detector_mode,
            }
        )
