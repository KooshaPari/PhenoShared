"""System health and monitoring page."""
from __future__ import annotations

import streamlit as st
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from src.utils.metrics import metrics as runtime_metrics
    from src.config.settings import settings
    from src.llm.clients.factory import get_active_model_name
else:
    runtime_metrics: Any = None
    settings: Any = None
    get_active_model_name: Any = None

try:
    import altair as alt
except ImportError:
    alt = None  # type: ignore[type]

try:
    import pandas as pd
except ImportError:
    pd = None  # type: ignore

from src.ui.run_manager import RunManager


def _render_system(manager: RunManager) -> None:
    st.header("System Health")
    st.subheader("Runtime metrics snapshot")
    if runtime_metrics is not None:
        snapshot = runtime_metrics.snapshot()
        st.json(snapshot)
        llm_stats = (snapshot.get("llm") or {}).get("per_model") or {}
        if llm_stats and pd is not None and alt is not None:
            df = pd.DataFrame(
                [
                    {
                        "model": model,
                        "calls": stats.get("calls", 0),
                        "total_tokens": stats.get("total_tokens", 0),
                        "cost_usd": stats.get("cost_usd", 0.0),
                    }
                    for model, stats in llm_stats.items()
                ]
            )
            if not df.empty:
                calls_chart = (
                    alt.Chart(df)
                    .mark_bar()
                    .encode(
                        x=alt.X("model:N", title="Model"),
                        y=alt.Y("calls:Q", title="Calls"),
                        tooltip=["model", "calls", "total_tokens", alt.Tooltip("cost_usd:Q", format="$.4f")],
                        color=alt.Color("model:N", legend=None),
                    )
                    .properties(height=220)
                )
                token_chart = (
                    alt.Chart(df)
                    .mark_bar()
                    .encode(
                        x=alt.X("model:N", title="Model"),
                        y=alt.Y("total_tokens:Q", title="Tokens"),
                        tooltip=["model", "total_tokens"],
                        color=alt.value("#00897b"),
                    )
                    .properties(height=220)
                )
                st.altair_chart(calls_chart | token_chart)
    else:
        st.info("Metrics tracker unavailable in this environment.")

    st.subheader("LLM provider status")
    if settings is not None:
        provider = settings.llm_provider
        if get_active_model_name:
            active_model = get_active_model_name()
            st.write({"provider": provider, "active_model": active_model})
        else:
            st.write({"provider": provider})
    else:
        st.info("Settings not available")

    st.subheader("Run history")
    runs = manager.list_runs()
    if runs:
        rows = []
        for run in runs:
            params = run.get("params", {})
            rows.append(
                {
                    "label": manager.format_label(run["id"]),
                    "origin": params.get("origin", "-"),
                    "limit": params.get("limit", "-"),
                    "stored_at": run.get("created_at", "-"),
                }
            )
        if pd is not None:
            st.dataframe(pd.DataFrame(rows), hide_index=True)
        else:
            st.json(rows)
        if st.button("Clear run history", type="secondary"):
            manager.clear()
            st.success("Cleared stored runs.")
    else:
        st.info("No runs stored yet.")

