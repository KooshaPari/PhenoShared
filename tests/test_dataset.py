from pathlib import Path
import subprocess

from rule30_lab.dataset import load_run


def test_loader_validates_a_rust_created_run(tmp_path: Path) -> None:
    subprocess.run(
        [
            "cargo",
            "run",
            "-p",
            "rule30-cli",
            "--",
            "generate",
            "--width",
            "9",
            "--steps",
            "3",
            "--boundary",
            "fixed-zero",
            "--seed-index",
            "4",
            "--out",
            str(tmp_path),
        ],
        check=True,
    )

    run = load_run(tmp_path)

    assert run.rows.tolist() == [
        [0, 0, 0, 0, 1, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 0, 0, 0],
        [0, 0, 1, 1, 0, 0, 1, 0, 0],
        [0, 1, 1, 0, 1, 1, 1, 1, 0],
    ]
