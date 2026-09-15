"""Main calibration runner logic."""

from __future__ import annotations

import json
from typing import Any, Dict, Optional

from src.detection.calibration.scorer import ComponentScorer
from src.detection.calibration.grid_search import GridSearchOptimizer
from src.config.settings import settings
from src.utils.logger import setup_logger

from .loader import load_data

logger = setup_logger(__name__)


def determine_llm_usage(include_llm: Optional[bool]) -> bool:
    """
    Determine whether to use LLM detector.

    Args:
        include_llm: Explicit user choice (None = auto-detect)

    Returns:
        True if LLM should be used
    """
    if include_llm is not None:
        return include_llm

    # Auto-detect based on credentials
    try:
        from src.llm.clients.factory import provider_has_credentials
        has_creds = bool(provider_has_credentials())
        if has_creds:
            logger.info("LLM provider '%s' available", settings.llm_provider)
        return has_creds

    except Exception:
        return False


def get_baseline_performance(
    components: list,
    folds: list
) -> Dict[str, Any]:
    """
    Evaluate current settings as baseline.

    Args:
        components: Scored dataset
        folds: K-fold indices

    Returns:
        Dict with baseline weights, threshold, F1, confusion matrix
    """
    from src.detection.calibration.evaluator import evaluate_parameters

    w_llm = float(getattr(settings, "detector_w_llm", 0.3))
    w_heur = float(getattr(settings, "detector_w_heur", 0.5))
    w_tox = float(getattr(settings, "detector_w_tox", 0.2))
    threshold = float(getattr(settings, "detector_threshold", 0.35))

    f1_score, cm = evaluate_parameters(
        components, folds, w_llm, w_heur, w_tox, threshold
    )

    return {
        "weights": {
            "llm": w_llm,
            "heuristic": w_heur,
            "toxicity": w_tox
        },
        "threshold": threshold,
        "f1": round(f1_score, 4),
        "confusion": cm
    }


def run(
    data_path: str,
    mode: str = "sample",
    folds: int = 5,
    weight_step: float = 0.1,
    include_llm: Optional[bool] = None,
    cache_path: Optional[str] = None,
    cache_sqlite: Optional[str] = None,
    out_path: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """
    Run calibration to find optimal detector parameters.

    Args:
        data_path: Path to labeled data (.jsonl or .db)
        mode: Data format mode (sample|hf|reddit)
        folds: Number of cross-validation folds
        weight_step: Grid search step size for weights
        include_llm: Whether to use LLM detector (None = auto-detect)
        cache_path: Path to JSON cache file
        cache_sqlite: Path to SQLite cache file
        out_path: Path to save results JSON

    Returns:
        Calibration results dict with best/baseline performance
    """
    logger.info(
        "Starting detector calibration | path=%s | mode=%s | folds=%d | step=%.2f",
        data_path, mode, folds, weight_step
    )

    # Load dataset
    dataset = load_data(data_path)
    if not dataset:
        logger.warning("No calibration data loaded from %s", data_path)
        return None

    logger.info("Loaded %d examples from %s", len(dataset), data_path)

    # Determine LLM usage
    include_llm = determine_llm_usage(include_llm)
    logger.info("LLM detector enabled: %s", include_llm)

    # Score components
    scorer = ComponentScorer(
        include_llm=include_llm,
        cache_path=cache_path,
        cache_sqlite=cache_sqlite
    )
    components = scorer.score_dataset(dataset, show_progress=True)

    if not components:
        logger.error("Component scoring produced no results")
        return None

    # Prepare k-fold indices
    n = len(components)
    folds = max(2, int(folds))
    indices = list(range(n))
    fold_buckets = [indices[i::folds] for i in range(folds)]

    logger.info("Using %d-fold cross-validation", folds)

    # Perform grid search
    optimizer = GridSearchOptimizer(
        components=components,
        folds=fold_buckets,
        cache_path=cache_sqlite
    )

    best = optimizer.optimize(
        weight_step=weight_step,
        threshold_min=0.2,
        threshold_max=0.9,
        threshold_step=0.05,
        show_progress=True
    )

    # Get baseline performance
    baseline: Dict[str, Any] = get_baseline_performance(components, fold_buckets)

    # Format results
    results: Dict[str, Any] = {
        "n": n,
        "include_llm": include_llm,
        "best_weights": {
            "llm": float(best.weights[0]),
            "heuristic": float(best.weights[1]),
            "toxicity": float(best.weights[2])
        },
        "best_threshold": best.threshold,
        "best_f1": round(best.f1, 4),
        "best_confusion": best.cm,
        "baseline": baseline,
        "grid_search": {
            "computed": best.computed,
            "cached": best.cached
        }
    }

    # Save results
    if out_path:
        try:
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(results, f, ensure_ascii=False, indent=2)
            logger.info("Saved calibration results to %s", out_path)
        except Exception as e:
            logger.warning("Failed to write output file: %s", e)

    # Log summary
    logger.info(
        "Calibration complete | n=%d | best_weights=(llm=%.2f, heur=%.2f, tox=%.2f) | "
        "best_threshold=%.2f | best_f1=%.4f | baseline_f1=%.4f",
        n,
        results["best_weights"]["llm"],
        results["best_weights"]["heuristic"],
        results["best_weights"]["toxicity"],
        results["best_threshold"],
        results["best_f1"],
        baseline["f1"]
    )

    return results
