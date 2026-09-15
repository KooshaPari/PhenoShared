"""Flame War Mediation Dashboard - Main Entry Point."""
from __future__ import annotations

import threading
import time
from typing import Optional

import streamlit as st

from src.config.config_settings import config_settings as settings
from src.utils.pipeline_history import PipelineHistory
from src.ui.run_manager import RunManager
from src.ui.utils import GLOBAL_CSS, _fw_altair_theme
from src.ui.components import (
    _configure_sidebar,
    _render_data_section,
    _render_overview,
    _render_threads,
    _render_detection,
    _render_emotion,
    _render_mediation,
    _render_evaluation,
    _render_metrics,
)
from src.ui.pages import _render_tests, _render_config, _render_system
import subprocess as _sp
import os as _os
import json as _json

# Optional: auto-load detector calibration for Streamlit session
try:
    import os as _os
    import json as _json
    _calib_path = _os.environ.get("DETECTOR_CALIBRATION_JSON")
    if _calib_path and _os.path.exists(_calib_path):
        with open(_calib_path, "r", encoding="utf-8") as _f:
            _calib = _json.load(_f)
        _w = (_calib.get("best_weights") or {})
        _best_f1 = float(_calib.get("best_f1", -1.0) or -1.0)
        _baseline_f1 = float(((_calib.get("baseline") or {}).get("f1")) or -1.0)
        _margin = float(_os.environ.get("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02") or 0.0)
        _force = (_os.environ.get("DETECTOR_CALIBRATION_FORCE", "0").lower() in ("1","true","yes"))
        _accept_equal = (_os.environ.get("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0").lower() in ("1","true","yes"))
        _improved = False
        try:
            if _best_f1 >= 0 and _baseline_f1 >= 0:
                _improved = (_best_f1 > (_baseline_f1 + _margin)) or (_accept_equal and _best_f1 >= _baseline_f1)
        except Exception:
            _improved = False
        if _force or _improved:
            settings.detector_w_llm = float(_w.get("llm", settings.detector_w_llm))
            settings.detector_w_heur = float(_w.get("heuristic", settings.detector_w_heur))
            settings.detector_w_tox = float(_w.get("toxicity", settings.detector_w_tox))
            settings.detector_threshold = float(_calib.get("best_threshold", settings.detector_threshold))
except Exception:
    pass

# Configure Altair theme
try:
    import altair as alt
    @alt.theme.register("fw_dark", enable=True)
    def _fw_altair_theme():
        return {
            "config": {
                "view": {"stroke": None, "width": None, "height": None},
                "background": "transparent",
                "title": {"anchor": "middle", "color": "#fff"},
                "axis": {"domainColor": "#fff", "gridColor": "#333", "tickColor": "#999"},
                "header": {"labelColor": "#fff", "titleColor": "#fff"},
                "legend": {"labelColor": "#fff", "titleColor": "#fff"},
                "range": {"category": ["#1b9e77", "#d35400", "#eae41b", "#316695", "#675196", "#dd6420"]}
            }
        }
    alt.theme.enable("fw_dark")
except Exception:
    pass

# Set page configuration
st.set_page_config(
    page_title="Flame War Mediation Dashboard",
    page_icon="🔥",
    layout="wide",
)

# Inject global styles
_STYLES_KEY = "_fw_styles_injected"
if not st.session_state.get(_STYLES_KEY):
    st.session_state[_STYLES_KEY] = True
    st.markdown(GLOBAL_CSS, unsafe_allow_html=True)

# Page header
st.title("Flame War Mediation System – Evaluation Console")
st.caption(
    "Run the research pipeline, inspect stage outputs, and monitor system health in one consolidated workspace."
)



_API_THREAD: Optional[threading.Thread] = None
_API_LOCK = threading.Lock()


def _is_api_available() -> bool:
    try:
        import requests

        response = requests.get("http://127.0.0.1:8000/health", timeout=1)
        return response.ok
    except Exception:
        return False


def _run_uvicorn() -> None:
    import uvicorn

    config = uvicorn.Config(
        "src.api.main:app",
        host="127.0.0.1",
        port=8000,
        log_level="warning",
    )
    server = uvicorn.Server(config)
    server.run()


def _get_pipeline_history() -> PipelineHistory:
    """Get pipeline history instance."""
    return PipelineHistory(str(settings.pipeline_history_db_path))


def _ensure_api_running() -> bool:
    try:
        if _is_api_available():
            return True

        global _API_THREAD
        with _API_LOCK:
            if not (_API_THREAD and _API_THREAD.is_alive()):
                try:
                    _API_THREAD = threading.Thread(target=_run_uvicorn, daemon=True)
                    _API_THREAD.start()
                except Exception:
                    return False

        for _ in range(20):
            if _is_api_available():
                return True
            time.sleep(0.2)
        return _is_api_available()
    except Exception:
        return False


def main() -> None:
    """Main application entry point."""
    # Optional: ensure required Ollama models are available when using local provider
    try:
        from src.config.config_settings import config_settings as _settings
        if str(getattr(_settings, "llm_provider", "")).lower() == "ollama":
            # Collect candidate models
            _models: list[str] = []
            for _k in ("OLLAMA_MODEL", "OLLAMA_MEDIATION_MODEL", "OLLAMA_JUDGE_MODEL"):
                _v = str(_os.environ.get(_k, "")).strip()
                if _v:
                    _models.append(_v)
            _byz = str(_os.environ.get("OLLAMA_BYZANTINE_MODELS", "")).strip()
            if _byz:
                try:
                    if _byz.startswith("["):
                        _models.extend([m for m in _json.loads(_byz) if isinstance(m, str)])
                    else:
                        _models.extend([m.strip() for m in _byz.split(",") if m.strip()])
                except Exception:
                    _models.extend([m.strip() for m in _byz.split(",") if m.strip()])
            # Deduplicate while preserving order
            _seen = set()
            _models = [m for m in _models if not (m in _seen or _seen.add(m))]
            # Attempt to pull models (idempotent; no-op if already present)
            if _models:
                try:
                    print(f"... Downloading local Ollama models: {', '.join(_models)}", flush=True)
                except Exception:
                    pass
            _pending: list[str] = []
            for _m in _models:
                if not _m:
                    continue
                try:
                    # Quick presence check to avoid unnecessary pulls
                    _present = False
                    try:
                        _rc = _sp.run(
                            ["ollama", "show", _m],
                            check=False,
                            stdout=_sp.DEVNULL,
                            stderr=_sp.DEVNULL,
                            timeout=2.0,
                        ).returncode
                        _present = (_rc == 0)
                    except Exception:
                        _present = False
                    if _present:
                        try:
                            print(f"  -> Model ready: {_m}", flush=True)
                        except Exception:
                            pass
                        continue
                    # Start non-blocking pull in the background so UI doesn't hang
                    try:
                        print(f"  -> Pulling (background): {_m}", flush=True)
                    except Exception:
                        pass
                    _sp.Popen(["ollama", "pull", _m], stdout=_sp.DEVNULL, stderr=_sp.DEVNULL)
                    _pending.append(_m)
                except Exception:
                    pass
            # Start a lightweight background monitor to print when pulls complete
            if _pending and not st.session_state.get("_ollama_pull_monitor_started"):
                st.session_state["_ollama_pull_monitor_started"] = True
                def _monitor_pulls(models: list[str]) -> None:
                    try:
                        remaining = set(models)
                        notified: set[str] = set()
                        for _ in range(180):  # ~6 minutes at 2s intervals
                            done_now = []
                            for _mm in list(remaining):
                                try:
                                    _rc = _sp.run(
                                        ["ollama", "show", _mm],
                                        check=False,
                                        stdout=_sp.DEVNULL,
                                        stderr=_sp.DEVNULL,
                                        timeout=2.0,
                                    ).returncode
                                    if _rc == 0:
                                        done_now.append(_mm)
                                except Exception:
                                    # Keep waiting silently
                                    pass
                            for _mm in done_now:
                                remaining.discard(_mm)
                                if _mm not in notified:
                                    try:
                                        print(f"  -> Pull complete: {_mm}", flush=True)
                                    except Exception:
                                        pass
                                    notified.add(_mm)
                            if not remaining:
                                try:
                                    print("OK: All Ollama models ready.", flush=True)
                                except Exception:
                                    pass
                                break
                            time.sleep(2.0)
                    except Exception:
                        # Silent guard
                        pass
                try:
                    threading.Thread(target=_monitor_pulls, args=(_pending,), daemon=True).start()
                except Exception:
                    pass
    except Exception:
        pass
    api_ready = _ensure_api_running()
    st.session_state["api_ready"] = api_ready

    # Initialize run manager
    run_manager = RunManager(history=_get_pipeline_history())

    # Configure sidebar
    _configure_sidebar(run_manager)

    # Render data section
    active_result = _render_data_section(run_manager)
    active_result = run_manager.get_active_result() if active_result is None else active_result

    # Create tabs
    overview_tab, threads_tab, detection_tab, emotion_tab, mediation_tab, evaluation_tab, metrics_tab, tests_tab, config_tab, system_tab = st.tabs(
        [
            "Overview",
            "Threads",
            "Detection",
            "Emotion",
            "Mediation",
            "Evaluation",
            "Metrics",
            "Tests",
            "Config",
            "System",
        ]
    )

    # Render tab content
    with overview_tab:
        _render_overview(active_result)
    with threads_tab:
        _render_threads(active_result)
    with detection_tab:
        _render_detection(active_result)
    with emotion_tab:
        _render_emotion(active_result)
    with mediation_tab:
        _render_mediation(active_result)
    with evaluation_tab:
        _render_evaluation(active_result)
    with metrics_tab:
        _render_metrics(active_result)
    with tests_tab:
        _render_tests()
    with config_tab:
        _render_config()
    with system_tab:
        _render_system(run_manager)


# Guard heavy UI execution during unit tests
if __name__ == "__main__" or str(__import__("os").environ.get("STREAMLIT_UNIT_TEST", "")).lower() not in ("1", "true", "yes"):
    try:
        main()
    except Exception as e:
        st.error(f"Application error: {e}")
        import traceback
        st.code(traceback.format_exc())
