from __future__ import annotations
import concurrent.futures
import threading
from typing import Any, Callable, Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime, timezone
import time
from contextlib import nullcontext

try:
    from tqdm.auto import tqdm
except Exception:  # pragma: no cover - optional dependency guard
    tqdm = None  # type: ignore[assignment]

try:  # pragma: no cover - optional dependency
    from streamlit.runtime.scriptrunner import add_script_run_ctx, get_script_run_ctx
except Exception:  # pragma: no cover - streamlit optional
    add_script_run_ctx = None  # type: ignore[assignment]
    get_script_run_ctx = None  # type: ignore[assignment]

from ..data.adapters.hf_reddit import get_threads_hf
from ..detection.heuristics import detect_thread as detect_heuristic
from ..detection.llm_detector import detect_thread_llm
from ..detection.toxicity import score_thread_toxicity
from ..emotion.rule_based import classify_thread as classify_emotion_rule
# Optional GoEmotions classifier
try:  # pragma: no cover - optional dependency
    from ..emotion.goemotions import GoEmotions
except Exception:  # pragma: no cover
    GoEmotions: Any = None
from ..mediation.strategies.llm_mediator import mediate_llm
from ..mediation.strategies.byzantine_mediator import ByzantineMediationEnsemble
from ..evaluation.llm_judge import evaluate_llm
from ..config.config_settings import config_settings as settings
from ..config.secrets_settings import secrets_settings
from ..utils.logger import setup_logger
from .rate_limiter import NoopRateLimiter, TokenBucketRateLimiter

logger = setup_logger(__name__)


@dataclass
class PipelineConfig:
    """Configuration for pipeline orchestrator.

    Supported sources: 'hf', 'reddit'
    Manual upload: JSON files via UI
    """
    source: str = "hf"
    limit: int = 3
    # HuggingFace Reddit config
    hf_target_comments: int = 10
    hf_max_comments: int = 20
    hf_strict_min_comments: bool = True
    hf_attempts: int = 3
    hf_scan_cap: int = 20000
    # Concurrency & rate limiting
    max_concurrency: int = 4
    rate_limit_per_minute: Optional[int] = 60
    rate_limit_burst: Optional[int] = None
    # Progress tracking
    show_progress: bool = False
    progress_desc: Optional[str] = None


class PipelineOrchestrator:
    def __init__(self, cfg: Optional[PipelineConfig] = None) -> None:
        self.cfg = cfg or PipelineConfig()
        self._max_concurrency = max(1, int(getattr(self.cfg, "max_concurrency", 1)))
        self._rate_limiter = self._build_rate_limiter()
        self._show_progress = bool(getattr(self.cfg, "show_progress", False)) and tqdm is not None
        self._script_ctx = None
        if get_script_run_ctx is not None:
            try:
                self._script_ctx = get_script_run_ctx()
            except Exception:
                self._script_ctx = None

    def _build_rate_limiter(self):
        per_minute = getattr(self.cfg, "rate_limit_per_minute", None) or 0
        if per_minute > 0:
            rate_per_sec = per_minute / 60.0
            burst = getattr(self.cfg, "rate_limit_burst", None)
            capacity = int(max(1, burst if burst else max(self._max_concurrency * 2, 1)))
            return TokenBucketRateLimiter(rate_per_sec, capacity)
        return NoopRateLimiter()

    def _rate_acquire(self, tokens: float = 1.0) -> None:
        self._rate_limiter.acquire(tokens)

    def _has_llm_access(self) -> bool:
        return bool(secrets_settings.groq_api_key)

    def _progress_bar(self, total: int, desc: Optional[str] = None):
        if not self._show_progress or not total:
            return nullcontext(None)
        bar_desc = desc or getattr(self.cfg, "progress_desc", None) or "Pipeline"
        return tqdm(total=total, desc=bar_desc, unit="step", leave=False)

    def load_threads(self) -> List[Dict[str, Any]]:
        # Returns a small set of pseudo-threads depending on source
        if self.cfg.source == "hf":
            try:
                return get_threads_hf(
                    self.cfg.limit,
                    max_comments=self.cfg.hf_max_comments,
                    target_comments=self.cfg.hf_target_comments,
                    strict=self.cfg.hf_strict_min_comments,
                    attempts=self.cfg.hf_attempts,
                    scan_cap=self.cfg.hf_scan_cap,
                )
            except TypeError:
                # Back-compat for tests that monkeypatch simpler signature
                return get_threads_hf(self.cfg.limit)

        if self.cfg.source == "reddit":
            # TODO: plug into real crawler later
            return []
        
        raise ValueError(f"Unsupported source: {self.cfg.source}. Use 'hf' or 'reddit'. Manual upload via UI.")

    def detect(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        # Ensemble: combine LLM and heuristic when available; exact fallback object if LLM fails
        h = detect_heuristic(thread)
        if getattr(settings, "DETECTOR_MODE", "llm_if_available") == "heuristic":
            return h  # preserve identity for tests

        # Try LLM path
        if self._has_llm_access():
            self._rate_acquire()
        try:
            llm_score = detect_thread_llm(thread)
        except Exception:
            return h  # preserve identity for tests

        # Include toxicity in ensemble if configured
        tox = score_thread_toxicity(thread)

        # Weighted ensemble (return a new dict). Normalize weights to be safe.
        w_llm = float(getattr(settings, "detector_w_llm", 0.7))
        w_heur = float(getattr(settings, "detector_w_heur", 0.3))
        w_tox = float(getattr(settings, "detector_w_tox", 0.0))
        sum_w = max(1e-9, w_llm + w_heur + w_tox)
        final_score = (
            w_llm * float(llm_score.get("score", 0.0)) +
            w_heur * float(h.get("score", 0.0)) +
            w_tox * float(tox.get("score", 0.0))
        ) / sum_w
        # Never allow ensemble weighting to downplay a decisive heuristic flag
        final_score = max(final_score, float(h.get("score", 0.0)))

        thresh = float(getattr(settings, "detector_threshold", 0.6))
        final_signals = dict(h.get("signals", {}))
        final_signals.update({
            "heuristic_score": h.get("score", 0.0),
            "llm_score": llm_score.get("score", 0.0),
            "toxicity_score": tox.get("score", 0.0),
            "final_score": round(final_score, 3),
        })
        # Guardrail: avoid obvious false negatives when LLM lowballs
        guardrail_flame = (float(h.get("score", 0.0)) >= 0.5) or (float(tox.get("score", 0.0)) >= 0.6)
        # Optional min-comments toxic guardrail (configurable)
        try:
            min_toxic = int(getattr(settings, "detector_min_toxic_comments", 0))
            tox_thresh = float(getattr(settings, "detector_toxic_comment_threshold", 0.6))
            tox_scores = (tox.get("signals", {}) or {}).get("per_comment_scores", [])
            if min_toxic > 0 and tox_scores:
                toxic_count = sum(1 for s in tox_scores if (s or 0.0) >= tox_thresh)
                if toxic_count >= min_toxic:
                    guardrail_flame = True
                    final_signals["guardrail_min_toxic"] = {"count": toxic_count, "threshold": tox_thresh}
        except Exception:
            pass
        is_flame = (final_score >= thresh) or guardrail_flame
        return {
            "is_flame_war": is_flame,
            "score": round(final_score, 3),
            "signals": final_signals,
        }

    def classify_emotion(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        # Choose emotion system based on settings; fallback to rule-based
        mode = getattr(settings, "EMOTION_MODE", "rule")
        if mode in ("goemotions", "auto") and GoEmotions is not None:
            try:
                # Use default cache path; can be made configurable later
                ge = GoEmotions()
                return ge.classify_thread(thread)
            except Exception:
                pass
        return classify_emotion_rule(thread)

    def mediate(self, thread: Dict[str, Any], detection: Dict[str, Any]) -> Dict[str, Any]:
        # Prefer Byzantine ensemble if configured, then LLM, then heuristic
        fallback = {
            "messages": [
                {
                    "text": "Let's pause and focus on the concrete points. Could each of you clarify what you agree on first?",
                    "style": "neutral",
                }
            ],
            "rationale": "heuristic",
        }

        mediator_mode = getattr(settings, "MEDIATOR_MODE", "llm_if_available")

        # Try Byzantine ensemble first if enabled
        if mediator_mode == "byzantine_ensemble":
            try:
                # Dynamic provider selection:
                # - If priority is ollama-only, use Ollama-only ensemble (local multi-model via OLLAMA_BYZANTINE_MODELS)
                # - Else prefer remote APIs per BYZANTINE_ENSEMBLE_PROVIDERS or fall back to priority order (excluding typos/duplicates)
                pri = getattr(settings, "llm_provider_priority", None) or []
                norm = []
                for p in pri if isinstance(pri, list) else []:
                    pp = str(p).strip().lower()
                    if pp in ("ollama", "cerebras", "groq", "openrouter", "litellm", "openai"):
                        if pp not in norm:
                            norm.append(pp)
                if norm and set(norm) == {"ollama"}:
                    providers = ["ollama"]
                else:
                    env_providers = getattr(settings, "byzantine_ensemble_providers", None)
                    if isinstance(env_providers, list) and env_providers:
                        # Respect explicit config
                        providers = [str(p).strip().lower() for p in env_providers if str(p).strip()]
                    else:
                        # Derive from priority minus ollama; default to common remotes
                        remotes = [p for p in norm if p != "ollama"]
                        providers = remotes if remotes else ["cerebras", "groq", "openrouter"]
                ensemble = ByzantineMediationEnsemble(providers, mode="adaptive")
                return ensemble.mediate(thread, detection)
            except Exception as e:
                logger.debug("Byzantine mediation failed, falling back: %s", e)
                # Fall through to regular LLM

        # Try regular LLM
        if mediator_mode in ("llm_if_available", "byzantine_ensemble"):
            try:
                if self._has_llm_access():
                    self._rate_acquire()
                response = mediate_llm(thread, detection)
                messages = []
                if isinstance(response, dict):
                    messages = response.get("messages") or []
                if messages:
                    return response
            except Exception:
                pass

        return fallback

    def evaluate(self, thread: Dict[str, Any], mediation: Dict[str, Any]) -> Dict[str, Any]:
        # Prefer LLM if available; otherwise a simple heuristic judge
        try:
            if self._has_llm_access():
                self._rate_acquire()
            return evaluate_llm(thread, mediation)
        except Exception:
            # Heuristic: basic scoring from message presence and neutrality
            msgs = mediation.get("messages", []) if isinstance(mediation, dict) else []
            count = len(msgs)
            neutrality = 1.0 if all((m.get("style") in (None, "neutral", "empathetic")) for m in msgs) else 0.5
            clarity = 1.0 if all(len((m.get("text") or "").strip()) > 0 for m in msgs) else 0.0
            scores = {"usefulness": min(1.0, 0.3 + 0.1*count), "civility": neutrality, "clarity": clarity}
            return {"scores": scores, "explanation": "heuristic"}

    def run(
        self,
        status_cb: Optional[Callable[[str], None]] = None,
        progress_cb: Optional[Callable[[int], None]] = None,
    ) -> Dict[str, Any]:
        def emit(message: str) -> None:
            if status_cb:
                status_cb(message)

        t0 = time.perf_counter()
        emit(f"Loading threads from source '{self.cfg.source}'...")
        threads = self.load_threads()[: self.cfg.limit]
        emit(f"Loaded {len(threads)} thread(s); beginning processing.")
        ordered_results: List[Optional[Dict[str, Any]]] = [None] * len(threads)

        steps_per_thread = 4  # detect, emotion, mediate, evaluate
        total_steps = len(threads) * steps_per_thread
        with self._progress_bar(total_steps) as pbar:

            def progress_step(inc: int = 1) -> None:
                if inc > 0:
                    if progress_cb:
                        progress_cb(inc)
                    if pbar is not None:
                        pbar.update(inc)

            if threads:
                if self._max_concurrency <= 1 or len(threads) <= 1:
                    for idx, thread in enumerate(threads):
                        ordered_results[idx] = self._process_thread(
                            thread,
                            progress_cb=progress_step,
                            status_cb=emit,
                        )
                else:
                    max_workers = min(self._max_concurrency, len(threads))
                    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
                        process_fn = self._process_thread
                        if add_script_run_ctx is not None and self._script_ctx is not None:
                            def process_fn_with_ctx(thread_obj, progress_cb, status_cb):
                                try:
                                    add_script_run_ctx(threading.current_thread(), ctx=self._script_ctx)
                                except Exception:
                                    pass
                                return self._process_thread(thread_obj, progress_cb, status_cb)

                            process_fn = process_fn_with_ctx
                        future_to_idx = {
                            executor.submit(
                                process_fn,
                                thread,
                                progress_step,
                                emit,
                            ): idx
                            for idx, thread in enumerate(threads)
                        }
                        for future in concurrent.futures.as_completed(future_to_idx):
                            idx = future_to_idx[future]
                            ordered_results[idx] = future.result()

        results = [res for res in ordered_results if res is not None]
        duration = time.perf_counter() - t0
        ran_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        # Record metrics
        try:
            from ..utils.metrics import metrics as _metrics
            _metrics.record_pipeline_run(duration)
        except Exception:
            pass
        return {
            "source": self.cfg.source,
            "count": len(results),
            "ran_at": ran_at,
            "metrics": {"duration_s": round(duration, 3)},
            "results": results,
        }

    def _process_thread(
        self,
        thread: Dict[str, Any],
        progress_cb: Optional[Callable[[int], None]] = None,
        status_cb: Optional[Callable[[str], None]] = None,
    ) -> Dict[str, Any]:
        progress = progress_cb or (lambda inc=1: None)

        def emit(stage: str) -> None:
            if status_cb:
                status_cb(stage)

        thread_id = thread.get("id") or "thread"
        emit(f"[{thread_id}] Detecting flame war signals...")
        det = self.detect(thread)
        progress(1)

        emit(f"[{thread_id}] Classifying emotional trajectory...")
        emo = self.classify_emotion(thread)
        progress(1)

        emit(f"[{thread_id}] Generating mediation response...")
        med = self.mediate(thread, det)
        progress(1)

        emit(f"[{thread_id}] Evaluating mediation quality...")
        evl = self.evaluate(thread, med)
        progress(1)

        emit(f"[{thread_id}] Processing complete.")
        return {
            "thread_id": thread.get("id"),
            "thread": self._serialize_thread(thread),
            "detection": det,
            "emotion": emo,
            "mediation": med,
            "evaluation": evl,
        }

    def _serialize_thread(self, thread: Dict[str, Any]) -> Dict[str, Any]:
        comments = thread.get("comments", []) or []
        serialized_comments: List[Dict[str, Any]] = []
        for c in comments:
            serialized_comments.append(
                {
                    "id": c.get("id"),
                    "text": c.get("text"),
                    "created_at": c.get("created_at"),
                    "author": c.get("author"),
                    "parent_id": c.get("parent_id"),
                }
            )
        return {
            "id": thread.get("id"),
            "community": thread.get("community"),
            "comment_count": len(comments),
            "comments": serialized_comments,
        }
