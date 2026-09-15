"""
Evaluation metrics for calibration.

Provides functions to:
- Compute confusion matrix from predictions
- Calculate F1 score from confusion matrix
- Evaluate parameter combinations using cross-validation
"""

from __future__ import annotations

from typing import Any, Dict, List, Tuple

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


def confusion(y_true: List[int], y_pred: List[int]) -> Dict[str, int]:
    """
    Compute confusion matrix from ground truth and predictions.

    Args:
        y_true: Ground truth labels (0 or 1)
        y_pred: Predicted labels (0 or 1)

    Returns:
        Dict with keys: tp, tn, fp, fn (true/false positive/negative)

    Example:
        >>> cm = confusion([1, 0, 1, 0], [1, 0, 0, 0])
        >>> cm
        {'tp': 1, 'tn': 2, 'fp': 0, 'fn': 1}
    """
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)

    return {"tp": tp, "tn": tn, "fp": fp, "fn": fn}


def f1_score(tp: int, fp: int, fn: int) -> float:
    """
    Compute F1 score from confusion matrix components.

    F1 = 2 * (precision * recall) / (precision + recall)
    where precision = tp / (tp + fp), recall = tp / (tp + fn)

    Args:
        tp: True positives
        fp: False positives
        fn: False negatives

    Returns:
        F1 score (0.0 to 1.0)

    Example:
        >>> f1_score(tp=10, fp=5, fn=2)
        0.6896551724137931
    """
    if tp == 0:
        return 0.0

    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)

    return 2 * precision * recall / max(1e-9, precision + recall)


def evaluate_parameters(
    components: List[Dict[str, Any]],
    folds: List[List[int]],
    w_llm: float,
    w_heur: float,
    w_tox: float,
    threshold: float
) -> Tuple[float, Dict[str, int]]:
    """
    Evaluate a parameter combination using k-fold cross-validation.

    For each fold:
    1. Use fold indices as validation set
    2. Compute weighted score: (w_llm*l + w_heur*h + w_tox*t) / (w_llm + w_heur + w_tox)
    3. Predict label based on threshold
    4. Accumulate predictions and ground truth

    Args:
        components: List of scored examples, each with keys:
            - label: Ground truth (0 or 1)
            - h: Heuristic score (0.0 to 1.0)
            - t: Toxicity score (0.0 to 1.0)
            - l: LLM score (0.0 to 1.0)
        folds: List of index lists, one per fold
        w_llm: Weight for LLM component
        w_heur: Weight for heuristic component
        w_tox: Weight for toxicity component
        threshold: Classification threshold

    Returns:
        (f1_score, confusion_matrix) tuple

    Example:
        >>> components = [
        ...     {"label": 1, "h": 0.8, "t": 0.7, "l": 0.6},
        ...     {"label": 0, "h": 0.2, "t": 0.1, "l": 0.3}
        ... ]
        >>> folds = [[0], [1]]
        >>> f1, cm = evaluate_parameters(components, folds, 0.3, 0.5, 0.2, 0.5)
        >>> f1 >= 0.0
        True
    """
    y_true: List[int] = []
    y_pred: List[int] = []

    # Aggregate predictions across all folds
    for fold_indices in folds:
        fold_set = set(fold_indices)

        for i, comp in enumerate(components):
            if i not in fold_set:
                continue

            # Compute weighted score
            total_weight = w_llm + w_heur + w_tox
            if total_weight < 1e-9:
                total_weight = 1e-9

            score = (
                w_llm * comp["l"] +
                w_heur * comp["h"] +
                w_tox * comp["t"]
            ) / total_weight

            # Record prediction
            y_true.append(int(comp["label"]))
            y_pred.append(1 if score >= threshold else 0)

    # Compute metrics
    cm = confusion(y_true, y_pred)
    f1 = f1_score(cm["tp"], cm["fp"], cm["fn"])

    return f1, cm
