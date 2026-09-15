"""
Calibration system for detector component weights and thresholds.

This package provides tools for calibrating the FWMS detector by:
- Loading and parsing labeled data
- Computing component scores (heuristic, toxicity, LLM)
- Optimising weight combinations with Optuna
- Evaluating performance metrics

Modules:
- data_loader: Load calibration data from JSONL or SQLite
- evaluator: Compute evaluation metrics (F1, confusion matrix)
- scorer: Score threads using detector components
- grid_search: Optimize weights and threshold via Optuna search
"""

from src.detection.calibration.data_loader import load_data, parse_thread
from src.detection.calibration.evaluator import confusion, f1_score, evaluate_parameters
from src.detection.calibration.scorer import ComponentScorer
from src.detection.calibration.grid_search import GridSearchOptimizer

__all__ = [
    "load_data",
    "parse_thread",
    "confusion",
    "f1_score",
    "evaluate_parameters",
    "ComponentScorer",
    "GridSearchOptimizer",
]
