"""Optuna-backed optimizer replacing legacy grid search."""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import optuna

from src.detection.calibration.evaluator import evaluate_parameters
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


@dataclass
class OptimizationResult:
    weights: Tuple[float, float, float]
    threshold: float
    f1: float
    cm: Dict[str, int]
    computed: int
    cached: int = 0


class GridSearchOptimizer:
    """Wrapper around Optuna to keep the public API stable."""

    def __init__(
        self,
        components: List[Dict[str, Any]],
        folds: List[List[int]],
        cache_path: Optional[str] = None,
    ) -> None:
        self.components = components
        self.folds = folds
        self.cache_path = cache_path or self._default_storage_path()
        storage_url = f"sqlite:///{self.cache_path}"
        try:
            self._study = optuna.create_study(
                study_name="detector_calibration",
                storage=storage_url,
                load_if_exists=True,
                direction="maximize",
            )
        except Exception:
            logger.debug("Optuna persistent storage unavailable, using in-memory study.", exc_info=True)
            self._study = optuna.create_study(direction="maximize")

    def _dataset_signature(self) -> str:
        hasher = hashlib.sha256()
        for comp in self.components:
            hasher.update(f"{int(comp.get('label', 0))}|".encode())
            hasher.update(f"{round(float(comp.get('h', 0.0)), 3)}|".encode())
            hasher.update(f"{round(float(comp.get('t', 0.0)), 3)}|".encode())
            hasher.update(f"{round(float(comp.get('l', 0.0)), 3)}\n".encode())
        return hasher.hexdigest()[:16]

    def _default_storage_path(self) -> str:
        sig = self._dataset_signature()
        return str(Path(f".optuna_calibration_{sig}.db"))

    def _objective_factory(
        self,
        weight_step: float,
        threshold_min: float,
        threshold_max: float,
        threshold_step: float,
    ):
        def objective(trial: optuna.Trial) -> float:
            # Generate three numbers that sum to 1 using suggest_float
            w1 = trial.suggest_float("w1", 0.0, 1.0)
            w2 = trial.suggest_float("w2", 0.0, 1.0 - w1)
            w3 = 1.0 - w1 - w2
            raw_weights = [w1, w2, w3]
            if weight_step > 0:
                snapped = [round(w / weight_step) * weight_step for w in raw_weights]
                if sum(snapped) <= 0:
                    snapped = raw_weights
                weights = [w / sum(snapped) for w in snapped]
            else:
                weights = raw_weights

            w_llm, w_heur, w_tox = weights

            threshold = trial.suggest_float(
                "threshold",
                threshold_min,
                threshold_max,
                step=threshold_step if threshold_step > 0 else None,
            )

            f1, cm = evaluate_parameters(
                self.components,
                self.folds,
                w_llm,
                w_heur,
                w_tox,
                threshold,
            )
            trial.set_user_attr("weights", weights)
            trial.set_user_attr("confusion_matrix", cm)
            trial.set_user_attr("threshold", threshold)
            return f1

        return objective

    def optimize(
        self,
        weight_step: float = 0.1,
        threshold_min: float = 0.2,
        threshold_max: float = 0.9,
        threshold_step: float = 0.05,
        show_progress: bool = True,
        n_trials: Optional[int] = None,
    ) -> Dict[str, Any]:
        objective = self._objective_factory(weight_step, threshold_min, threshold_max, threshold_step)
        trials = n_trials or max(50, len(self.components) * 2)
        logger.info("Starting Optuna study with %d trials", trials)
        self._study.optimize(objective, n_trials=trials, show_progress_bar=show_progress)

        best = self._study.best_trial
        weights = tuple(best.user_attrs.get("weights", [1.0, 0.0, 0.0]))
        threshold = float(best.user_attrs.get("threshold", 0.5))
        cm = best.user_attrs.get("confusion_matrix", {"tp": 0, "fp": 0, "fn": 0, "tn": 0})

        result = OptimizationResult(
            weights=weights, threshold=threshold, f1=best.value, cm=cm, computed=len(self._study.trials)
        )
        logger.info(
            "Optuna best trial | f1=%.4f | weights=(llm=%.2f, heur=%.2f, tox=%.2f) | threshold=%.2f",
            result.f1,
            result.weights[0],
            result.weights[1],
            result.weights[2],
            result.threshold,
        )
        return {
            "weights": result.weights,
            "threshold": result.threshold,
            "f1": result.f1,
            "cm": result.cm,
            "computed": result.computed,
            "cached": result.cached,
        }
