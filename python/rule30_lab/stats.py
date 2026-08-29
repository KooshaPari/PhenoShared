"""Pure numerical statistics for validated Rule 30 runs."""

import numpy as np

from rule30_lab.dataset import Run


def center_column(run: Run) -> np.ndarray:
    return run.rows[:, run.rows.shape[1] // 2]


def density_by_step(run: Run) -> np.ndarray:
    return run.rows.mean(axis=1)


def run_lengths(values: np.ndarray) -> np.ndarray:
    if values.ndim != 1:
        raise ValueError("run lengths require a one-dimensional array")
    if values.size == 0:
        return np.array([], dtype=np.int64)
    boundaries = np.flatnonzero(values[1:] != values[:-1]) + 1
    return np.diff(np.concatenate(([0], boundaries, [values.size]))).astype(np.int64)


def lag_autocorrelation(values: np.ndarray, lag: int) -> float:
    if values.ndim != 1 or lag <= 0 or lag >= values.size:
        raise ValueError("lag must be positive and shorter than a one-dimensional series")
    left = values[:-lag].astype(float)
    right = values[lag:].astype(float)
    if np.std(left) == 0 or np.std(right) == 0:
        return float("nan")
    return float(np.corrcoef(left, right)[0, 1])
