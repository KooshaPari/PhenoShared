"""Feedback panel and pipeline runner components."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import streamlit as st

from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator
from src.ui.step_state import PipelineStepState
from src.ui.run_manager import RunManager, _store_and_report
from src.ui.utils import _timestamp, _fingerprint


def _make_feedback_panel(container: Optional[Any] = None) -> Dict[str, Any]:
    """Create a feedback panel with progress, status, and log placeholders."""
    host = container or st.container()
    return {"progress": host.empty(), "status": host.empty(), "log": host.empty()}


def run_pipeline_with_feedback(
    manager: RunManager,
    origin: str,
    *,
    panel: Optional[Dict[str, Any]] = None,
    cfg_kwargs: Optional[Dict[str, Any]] = None,
    threads: Optional[List[Dict[str, Any]]] = None,
    source_label: Optional[str] = None,
    extra_params: Optional[Dict[str, Any]] = None,
    use_cache: bool = True,
) -> None:
    cfg_kwargs = dict(cfg_kwargs or {})
    panel = panel or _make_feedback_panel()

    progress_placeholder = panel.get("progress") or st.empty()
    status_placeholder = panel.get("status") or st.empty()
    log_placeholder = panel.get("log") or st.empty()

    log_placeholder.empty()
    status_placeholder.empty()

    progress_bar = progress_placeholder.progress(0, text="Initialising pipeline...")
    status_message = status_placeholder.empty()
    logs: List[str] = []

    def push_status(message: str) -> None:
        ts_line = f"[{_timestamp()}] {message}"
        logs.append(ts_line)
        status_message.markdown(f"**{ts_line}**")
        log_placeholder.code("\n".join(logs[-200:]), language="text")

    cfg: PipelineConfig
    orchestrator: PipelineOrchestrator
    signature_hash: Optional[str] = None
    supplied_source = source_label or cfg_kwargs.get("source") or "sample"

    allow_cache = threads is None
    if allow_cache:
        signature_payload = {
            "source": supplied_source,
            "config": {k: v for k, v in cfg_kwargs.items() if k != "show_progress"},
        }
        try:
            signature_hash = _fingerprint(signature_payload)
        except Exception:
            signature_hash = None

        if use_cache and signature_hash:
            cached = manager.find_by_signature(signature_hash)
            if cached:
                manager.set_active(cached["id"])
                cached_extras = cached.get("extras") or {}
                cached_log = cached_extras.get("status_log") or []
                status_placeholder.success("Loaded cached pipeline run")
                progress_bar.progress(100, text="Loaded cached pipeline run")
                if cached_log:
                    logs.extend(cached_log)
                    log_placeholder.code("\n".join(logs[-200:]), language="text")
                return

    if threads is not None:
        label = supplied_source or "manual"
        cfg = PipelineConfig(source=label, limit=max(1, len(threads)))
        orchestrator = PipelineOrchestrator(cfg)
        # Set custom threads loader for manual input
        if threads:
            orchestrator.load_threads = lambda: threads  # type: ignore[method-assign]
        estimated_threads = len(threads) or cfg.limit
        push_status(f"Loaded {len(threads)} user-supplied thread(s) for processing.")
    else:
        cfg = PipelineConfig(**cfg_kwargs)
        orchestrator = PipelineOrchestrator(cfg)
        estimated_threads = cfg.limit
        push_status(
            f"Starting pipeline for source '{cfg.source}' with limit={cfg.limit}, concurrency={cfg.max_concurrency}."
        )

    total_steps = max(1, int(estimated_threads) * 4)
    progress_state = {"completed": 0}

    def update_progress(inc: int = 1) -> None:
        progress_state["completed"] += max(0, inc)
        pct = min(99, int((progress_state["completed"] / max(1, total_steps)) * 100))
        progress_bar.progress(pct, text=f"Pipeline progress: {progress_state['completed']}/{total_steps} steps")

    try:
        result = orchestrator.run(status_cb=push_status, progress_cb=update_progress)
    except Exception as exc:  # pragma: no cover - interactive feedback
        progress_bar.progress(100, text="Pipeline run failed")
        status_placeholder.error(f"Pipeline failed: {exc}")
        logs.append(f"[{_timestamp()}] Pipeline failed: {exc}")
        log_placeholder.code("\n".join(logs[-200:]), language="text")
        return

    progress_bar.progress(100, text="Pipeline run complete")
    status_placeholder.success("Pipeline run complete.")
    logs.append(f"[{_timestamp()}] Pipeline run complete.")
    log_placeholder.code("\n".join(logs[-200:]), language="text")

    # Populate step state for each thread
    step_state = PipelineStepState()
    for item in result.get("results", []):
        thread = item.get("thread", {})
        thread_id = thread.get("id", "thread")

        # Initialize thread state first
        step_state.initialize_thread(thread_id, thread)

        # Store detection result
        detection = item.get("detection")
        if detection:
            step_state.set_step_result(thread_id, "detection", detection, {"source": "pipeline"})

        # Store emotion result
        emotion = item.get("emotion")
        if emotion:
            step_state.set_step_result(thread_id, "emotion", emotion, {"source": "pipeline"})

        # Store mediation result
        mediation = item.get("mediation")
        if mediation:
            step_state.set_step_result(thread_id, "mediation", mediation, {"source": "pipeline"})

        # Store evaluation result
        evaluation = item.get("evaluation")
        if evaluation:
            step_state.set_step_result(thread_id, "evaluation", evaluation, {"source": "pipeline"})

    extras_payload: Dict[str, Any] = {"status_log": logs}
    if signature_hash:
        extras_payload["signature_hash"] = signature_hash
    _store_and_report(
        manager,
        origin,
        result,
        extra_params=extra_params or cfg_kwargs,
        extras=extras_payload,
    )
