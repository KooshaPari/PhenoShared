import numpy as np

from rule30_lab.dataset import Run
from rule30_lab.stats import center_column, density_by_step, run_lengths


def test_center_column_and_density_for_known_rows() -> None:
    run = Run(
        metadata={"width": 3, "row_count": 3},
        rows=np.array([[0, 1, 0], [1, 1, 1], [1, 0, 0]], dtype=np.uint8),
    )

    assert center_column(run).tolist() == [1, 1, 0]
    assert density_by_step(run).tolist() == [1 / 3, 1.0, 1 / 3]


def test_run_lengths_handles_zero_and_one_runs() -> None:
    assert run_lengths(np.array([0, 0, 1, 1, 1, 0], dtype=np.uint8)).tolist() == [2, 3, 1]
