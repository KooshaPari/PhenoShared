"""Scoring functions for thread labeling."""

from __future__ import annotations

from typing import Any, Dict, Optional, Tuple

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


def detect_score(thread: Dict[str, Any], *, include_llm: bool, byzantine: bool = False) -> Tuple[float, bool, Optional[Dict]]:
    """
    Score a thread for labeling.

    IMPORTANT: Uses LLM-only scores when include_llm=True to avoid circular dependency
    in calibration. The calibration will then find optimal weights to combine LLM + heuristic + toxicity.

    If you use ensemble scores here, calibration becomes circular (toxicity predicts labels it created).

    Args:
        byzantine: If True, use Byzantine ensemble (queries multiple providers)

    Returns:
        (score, is_flame_war, metadata) where metadata contains consensus info if byzantine=True
    """
    metadata = None

    if include_llm:
        if byzantine:
            # Byzantine ensemble: Query multiple providers for robust consensus
            from src.llm.ensemble.byzantine_scorer import ByzantineEnsemble
            from src.config.settings import settings

            # Get providers from settings or use defaults
            providers = getattr(settings, "BYZANTINE_ENSEMBLE_PROVIDERS", None)
            if not providers:
                providers = ['cerebras', 'groq']

            mode = getattr(settings, "BYZANTINE_ENSEMBLE_MODE", "adaptive")

            ensemble = ByzantineEnsemble(
                providers=providers,
                mode=mode,
                min_agreement=0.6,
                outlier_threshold=2.0,
                timeout=10.0
            )

            score, flag, metadata = ensemble.score_thread(thread)
        else:
            # Single LLM score for labeling (breaks circular dependency)
            from src.detection.llm_detector import detect_thread_llm
            det = detect_thread_llm(thread)
            score = float(det.get("score", 0.0))
            flag = bool(det.get("is_flame_war", False))
    else:
        # Use heuristic-only detection
        from src.detection.heuristics import detect_thread as detect_heuristic
        det = detect_heuristic(thread)
        score = float(det.get("score", 0.0))
        flag = bool(det.get("is_flame_war", False))

    return score, flag, metadata


def _score_one(t: Dict[str, Any], include_llm: bool, cache: Any) -> Tuple[Dict[str, Any], float, Optional[Dict[str, Any]]]:
    """Score a single thread and return (thread, score, cache_meta)."""
    # Check cache first
    if cache:
        cached = cache.get(t)
        if cached:
            return t, cached["score"], cached

    # Score the thread
    score, _, _ = detect_score(t, include_llm=include_llm)
    return t, score, None
