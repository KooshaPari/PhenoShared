import os
from typing import Any, Dict, Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

# Apply compatibility patches before instantiating the app/test client imports
from ..utils import httpx_compat  # noqa: F401
from prometheus_fastapi_instrumentator import Instrumentator

from .models import (
    ThreadPayload,
    DetectResponse,
    EmotionResponse,
    MediationResponse,
    EvaluateResponse,
)
from ..pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
from ..version import __version__



class PipelineRunRequest(BaseModel):
    """Request model for pipeline runs.

    Supported modes: 'sample', 'hf', 'reddit'
    """
    mode: str = "sample"
    limit: int = 3
    hf_target_comments: int | None = None
    hf_max_comments: int | None = None
    hf_strict_min_comments: bool | None = None
    hf_attempts: int | None = None
    hf_scan_cap: int | None = None





class PipelineRunResponse(BaseModel):
    source: str
    count: int
    ran_at: str
    metrics: Dict[str, Any] | None = None
    results: list


app = FastAPI(title="Flame War Mediation System")
Instrumentator().instrument(app).expose(app)

# Optional: auto-load detector calibration from JSON at startup (with safety guard)
try:
    import json as _json
    from ..config.config_settings import config_settings as _settings
    _calib_path = os.environ.get("DETECTOR_CALIBRATION_JSON")
    if _calib_path and os.path.exists(_calib_path):
        with open(_calib_path, "r", encoding="utf-8") as _f:
            _calib = _json.load(_f)
        _w = (_calib.get("best_weights") or {})
        _best_f1 = float(_calib.get("best_f1", -1.0) or -1.0)
        _baseline = _calib.get("baseline") or {}
        _baseline_f1 = float((_baseline.get("f1") if isinstance(_baseline, dict) else None) or -1.0)
        # Guard: require improvement by margin unless forced
        _margin = float(os.environ.get("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02") or 0.0)
        _force = (os.environ.get("DETECTOR_CALIBRATION_FORCE", "0").lower() in ("1","true","yes"))
        _accept_equal = (os.environ.get("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0").lower() in ("1","true","yes"))
        _improved = False
        try:
            if _best_f1 >= 0 and _baseline_f1 >= 0:
                _improved = (_best_f1 > (_baseline_f1 + _margin)) or (_accept_equal and _best_f1 >= _baseline_f1)
        except Exception:
            _improved = False
        if _force or _improved:
            try:
                _settings.detector_w_llm = float(_w.get("llm", _settings.detector_w_llm))
                _settings.detector_w_heur = float(_w.get("heuristic", _settings.detector_w_heur))
                _settings.detector_w_tox = float(_w.get("toxicity", _settings.detector_w_tox))
                _settings.detector_threshold = float(_calib.get("best_threshold", _settings.detector_threshold))
            except Exception:
                # Non-fatal: ignore malformed calibration file
                pass
        else:
            # No improvement and not forced: skip applying; rely on API or scripts to apply after user confirmation
            pass
except Exception:
    # Non-fatal: ignore issues during optional calibration load
    pass


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/detect-flame-war", response_model=DetectResponse)
def detect_flame_war(payload: ThreadPayload) -> DetectResponse:
    # Use orchestrator's detection to centralize logic
    thread = {
        "id": "api-thread",
        "community": payload.community,
        "comments": [
            {"id": c.id, "text": c.text, "created_at": c.created_at.isoformat(), "parent_id": c.parent_id}
            for c in payload.comments
        ],
    }
    det = PipelineOrchestrator(PipelineConfig(source="sample", limit=1)).detect(thread)
    return DetectResponse(**det)


@app.post("/classify-emotion", response_model=EmotionResponse)
def classify_emotion(payload: ThreadPayload) -> EmotionResponse:
    # Use orchestrator's emotion classification
    thread = {
        "id": "api-thread",
        "community": payload.community,
        "comments": [
            {"id": c.id, "text": c.text, "created_at": c.created_at.isoformat(), "parent_id": c.parent_id}
            for c in payload.comments
        ],
    }
    emo = PipelineOrchestrator(PipelineConfig(source="sample", limit=1)).classify_emotion(thread)
    return EmotionResponse(**emo)


@app.get("/health/details")
def health_details():
    from ..config.secrets_settings import SecretsSettings

    secrets = SecretsSettings()
    return {
        "status": "ok",
        "version": __version__,
        "env": {
            "OPENROUTER_API_KEY": bool(secrets.openrouter_api_key),
            "GROQ_API_KEY": bool(secrets.groq_api_key),
            "ANTHROPIC_API_KEY": bool(os.environ.get("ANTHROPIC_API_KEY")),
        },
    }



class PipelineConfigModel(BaseModel):
    detector_mode: Literal["heuristic","llm_if_available"]
    mediator_mode: Literal["heuristic","llm_if_available"]
    groq_model: str
    has_groq_key: bool
    detector_w_llm: float
    detector_w_heur: float
    detector_w_tox: float
    detector_threshold: float
    detector_min_toxic_comments: int
    detector_toxic_comment_threshold: float
    debug_log_prompt_excerpts: bool
    hf_strict_min_comments_default: bool
    hf_attempts_default: int
    hf_scan_cap_default: int
    hf_dataset_name: str
    hf_streaming_available: bool | None


@app.get("/pipeline/config", response_model=PipelineConfigModel)
def get_pipeline_config() -> PipelineConfigModel:
    from ..config.config_settings import config_settings as settings
    from ..config.secrets_settings import SecretsSettings
    from ..data.adapters.hf_reddit import _HF_STREAMING_AVAILABLE as HF_AVAIL
    secrets = SecretsSettings()
    # HF defaults resolved from settings (runtime-configurable), falling back to PipelineConfig
    defaults = PipelineConfig()
    hf_strict = bool(getattr(settings, "hf_strict_min_comments_default", defaults.hf_strict_min_comments))
    hf_attempts = int(getattr(settings, "hf_attempts_default", defaults.hf_attempts))
    hf_scan_cap = int(getattr(settings, "hf_scan_cap_default", defaults.hf_scan_cap))
    return PipelineConfigModel(
        detector_mode=settings.detector_mode,
        mediator_mode=settings.mediator_mode,
        groq_model=settings.groq_model,
        has_groq_key=bool(secrets.groq_api_key),
        detector_w_llm=float(getattr(settings, "detector_w_llm", 0.7)),
        detector_w_heur=float(getattr(settings, "detector_w_heur", 0.3)),
        detector_w_tox=float(getattr(settings, "detector_w_tox", 0.0)),
        detector_threshold=float(getattr(settings, "detector_threshold", 0.6)),
        detector_min_toxic_comments=int(getattr(settings, "detector_min_toxic_comments", 0)),
        detector_toxic_comment_threshold=float(getattr(settings, "detector_toxic_comment_threshold", 0.6)),
        debug_log_prompt_excerpts=bool(getattr(settings, "debug_log_prompt_excerpts", False)),
        hf_strict_min_comments_default=hf_strict,
        hf_attempts_default=hf_attempts,
        hf_scan_cap_default=hf_scan_cap,
        hf_dataset_name=str(getattr(settings, "hf_dataset_name", "fddemarco/pushshift-reddit-comments")),
        hf_streaming_available=HF_AVAIL,
    )


class PipelineConfigUpdate(BaseModel):
    detector_mode: Literal["heuristic","llm_if_available"] | None = None
    mediator_mode: Literal["heuristic","llm_if_available"] | None = None
    detector_w_llm: float | None = None
    detector_w_heur: float | None = None
    detector_w_tox: float | None = None
    detector_threshold: float | None = None
    detector_min_toxic_comments: int | None = None
    detector_toxic_comment_threshold: float | None = None
    debug_log_prompt_excerpts: bool | None = None
    # HF defaults (UI hints)
    hf_strict_min_comments_default: bool | None = None
    hf_attempts_default: int | None = None
    hf_scan_cap_default: int | None = None
    hf_dataset_name: str | None = None


@app.post("/pipeline/config", response_model=PipelineConfigModel)
def set_pipeline_config(update: PipelineConfigUpdate) -> PipelineConfigModel:
    from ..config.config_settings import config_settings as settings
    if update.detector_mode is not None:
        settings.detector_mode = update.detector_mode
    if update.mediator_mode is not None:
        settings.mediator_mode = update.mediator_mode
    # Ensemble knobs
    if update.detector_w_llm is not None:
        settings.detector_w_llm = float(update.detector_w_llm)
    if update.detector_w_heur is not None:
        settings.detector_w_heur = float(update.detector_w_heur)
    if update.detector_w_tox is not None:
        settings.detector_w_tox = float(update.detector_w_tox)
    if update.detector_threshold is not None:
        settings.detector_threshold = float(update.detector_threshold)
    # Guardrail knobs
    if update.detector_min_toxic_comments is not None:
        settings.detector_min_toxic_comments = int(update.detector_min_toxic_comments)
    if update.detector_toxic_comment_threshold is not None:
        settings.detector_toxic_comment_threshold = float(update.detector_toxic_comment_threshold)
    if update.debug_log_prompt_excerpts is not None:
        settings.debug_log_prompt_excerpts = bool(update.debug_log_prompt_excerpts)
    # HF defaults (UI hints only)
    if update.hf_strict_min_comments_default is not None:
        settings.hf_strict_min_comments_default = bool(update.hf_strict_min_comments_default)
    if update.hf_attempts_default is not None:
        settings.hf_attempts_default = int(update.hf_attempts_default)
    if update.hf_scan_cap_default is not None:
        settings.hf_scan_cap_default = int(update.hf_scan_cap_default)
    if update.hf_dataset_name is not None:
        settings.hf_dataset_name = str(update.hf_dataset_name)
    return get_pipeline_config()




@app.post("/generate-mediation", response_model=MediationResponse)
def generate_mediation(payload: ThreadPayload) -> MediationResponse:
    # Use orchestrator: detect first, then mediate
    thread = {
        "id": "api-thread",
        "community": payload.community,
        "comments": [
            {"id": c.id, "text": c.text, "created_at": c.created_at.isoformat(), "parent_id": c.parent_id}
            for c in payload.comments
        ],
    }
    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    det = orch.detect(thread)
    med = orch.mediate(thread, det)
    return MediationResponse(**med)


@app.post("/evaluate", response_model=EvaluateResponse)
def evaluate(payload: ThreadPayload) -> EvaluateResponse:
    thread = {
        "id": "api-thread",
        "community": payload.community,
        "comments": [
            {"id": c.id, "text": c.text, "created_at": c.created_at.isoformat(), "parent_id": c.parent_id}
            for c in payload.comments
        ],
    }
    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    det = orch.detect(thread)
    med = orch.mediate(thread, det)
    evl = orch.evaluate(thread, med)
    return EvaluateResponse(**evl)



@app.post("/pipeline/run", response_model=PipelineRunResponse)
def run_pipeline(req: PipelineRunRequest) -> PipelineRunResponse:
    defaults = PipelineConfig()
    cfg = PipelineConfig(
        source=req.mode,
        limit=req.limit,
        hf_target_comments=(req.hf_target_comments if req.hf_target_comments is not None else defaults.hf_target_comments),
        hf_max_comments=(req.hf_max_comments if req.hf_max_comments is not None else defaults.hf_max_comments),
        hf_strict_min_comments=(req.hf_strict_min_comments if req.hf_strict_min_comments is not None else defaults.hf_strict_min_comments),
        hf_attempts=(req.hf_attempts if req.hf_attempts is not None else defaults.hf_attempts),
        hf_scan_cap=(req.hf_scan_cap if req.hf_scan_cap is not None else defaults.hf_scan_cap),
    )
    orchestrator = PipelineOrchestrator(cfg)
    try:
        result = orchestrator.run()
    except RuntimeError as e:
        # Likely strict mode failure or data streaming issue
        prefix = "HF data error" if req.mode == "hf" else "Data source error"
        raise HTTPException(status_code=400, detail=f"{prefix}: {e}. Adjust source-specific parameters (e.g., strict mode, attempts, scan limits).")
    return PipelineRunResponse(**result)



class ConsoleDetectRequest(BaseModel):
    mode: str = "both"  # heuristic|llm|both
    lines: list[str] | None = None
    text: str | None = None
    include_debug: bool | None = None


@app.post("/detect/console")
def detect_console(req: ConsoleDetectRequest):
    # Build thread from either raw lines or multi-line text
    lines: list[str] = req.lines or []
    if not lines and req.text:
        lines = [ln for ln in req.text.splitlines() if ln.strip()]
    comments = [{"id": f"c{i+1}", "text": ln, "created_at": ""} for i, ln in enumerate(lines)]
    thread = {"id": "manual", "community": "manual", "comments": comments}

    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    out: dict = {}
    if req.mode in ("heuristic", "both"):
        # Orchestrator.detect already prefers LLM if available. Force heuristic by temporarily overriding.
        from ..config.config_settings import config_settings as _settings
        prev = _settings.detector_mode
        try:
            _settings.detector_mode = "heuristic"
            out["heuristic"] = orch.detect(thread)
        finally:
            _settings.detector_mode = prev
    if req.mode in ("llm", "both"):
        try:
            from ..detection.llm_detector import detect_thread_llm
            out["llm_only"] = detect_thread_llm(thread, include_debug=bool(req.include_debug))
        except Exception as e:
            out["llm_only"] = {"error": str(e)}
    if req.mode == "both":
        out["auto"] = orch.detect(thread)

    return out

class ConsoleSignalsResponse(BaseModel):
    heuristic: Dict[str, Any] | None = None
    llm_only: Dict[str, Any] | None = None
    auto: Dict[str, Any] | None = None


@app.post("/detect/console-signals", response_model=ConsoleSignalsResponse)
def detect_console_signals(req: ConsoleDetectRequest) -> ConsoleSignalsResponse:
    # Build thread from either raw lines or multi-line text
    lines: list[str] = req.lines or []
    if not lines and req.text:
        lines = [ln for ln in req.text.splitlines() if ln.strip()]
    comments = [{"id": f"c{i+1}", "text": ln, "created_at": ""} for i, ln in enumerate(lines)]
    thread = {"id": "manual", "community": "manual", "comments": comments}

    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    out: Dict[str, Any] = {}

    if req.mode in ("heuristic", "both"):
        from ..config.config_settings import config_settings as _settings
        prev = _settings.detector_mode
        try:
            _settings.detector_mode = "heuristic"
            det = orch.detect(thread)
            out["heuristic"] = det.get("signals", {}) if isinstance(det, dict) else None
        finally:
            _settings.detector_mode = prev

    if req.mode in ("llm", "both"):
        try:
            from ..detection.llm_detector import detect_thread_llm
            llm_res = detect_thread_llm(thread, include_debug=bool(req.include_debug))
            out["llm_only"] = (llm_res.get("signals") if isinstance(llm_res, dict) else None) or None
        except Exception as e:
            out["llm_only"] = {"error": str(e)}

    if req.mode == "both":
        auto_res = orch.detect(thread)
        out["auto"] = auto_res.get("signals", {}) if isinstance(auto_res, dict) else None

    return ConsoleSignalsResponse(**out)
