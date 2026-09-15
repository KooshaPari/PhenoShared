import importlib
import json
from pathlib import Path

import pytest


@pytest.fixture
def reset_settings():
    # Ensure settings are reset to defaults before each scenario
    from src.config.config_settings import config_settings as settings
    settings.detector_w_llm = 0.3
    settings.detector_w_heur = 0.5
    settings.detector_w_tox = 0.2
    settings.detector_threshold = 0.35
    yield
    # Restore defaults after
    settings.detector_w_llm = 0.3
    settings.detector_w_heur = 0.5
    settings.detector_w_tox = 0.2
    settings.detector_threshold = 0.35


def _write_calib(tmp_path: Path, best_f1: float, baseline_f1: float, weights=(0.0, 0.0, 1.0), thr=0.2) -> str:
    p = tmp_path / "calib.json"
    data = {
        "n": 10,
        "include_llm": False,
        "best_weights": {"llm": weights[0], "heuristic": weights[1], "toxicity": weights[2]},
        "best_threshold": thr,
        "best_f1": best_f1,
        "baseline": {
            "weights": {"llm": 0.3, "heuristic": 0.5, "toxicity": 0.2},
            "threshold": 0.35,
            "f1": baseline_f1,
        },
    }
    p.write_text(json.dumps(data), encoding="utf-8")
    return str(p)


def _reload_api_module():
    # Reload the module to trigger auto-load block
    import src.api.main as api_main
    importlib.reload(api_main)
    return api_main


def _snapshot_settings():
    from src.config.config_settings import config_settings as settings
    return (
        float(settings.detector_w_llm),
        float(settings.detector_w_heur),
        float(settings.detector_w_tox),
        float(settings.detector_threshold),
    )


def test_autoload_applies_when_improved(tmp_path, monkeypatch, reset_settings):
    calib = _write_calib(tmp_path, best_f1=0.95, baseline_f1=0.90, weights=(0.1, 0.2, 0.7), thr=0.4)
    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", calib)
    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02")
    monkeypatch.setenv("DETECTOR_CALIBRATION_FORCE", "0")
    monkeypatch.setenv("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0")

    _reload_api_module()
    w = _snapshot_settings()
    assert w == (0.1, 0.2, 0.7, 0.4)


def test_autoload_skips_when_not_improved_without_force(tmp_path, monkeypatch, reset_settings):
    calib = _write_calib(tmp_path, best_f1=0.91, baseline_f1=0.90, weights=(0.1, 0.2, 0.7), thr=0.4)
    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", calib)
    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02")
    monkeypatch.setenv("DETECTOR_CALIBRATION_FORCE", "0")
    monkeypatch.setenv("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0")

    _reload_api_module()
    w = _snapshot_settings()
    # unchanged defaults
    assert w == (0.3, 0.5, 0.2, 0.35)


def test_autoload_accepts_equal_when_flag_set(tmp_path, monkeypatch, reset_settings):
    calib = _write_calib(tmp_path, best_f1=0.90, baseline_f1=0.90, weights=(0.11, 0.22, 0.67), thr=0.33)
    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", calib)
    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02")
    monkeypatch.setenv("DETECTOR_CALIBRATION_FORCE", "0")
    monkeypatch.setenv("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "1")

    _reload_api_module()
    w = _snapshot_settings()
    assert w == (0.11, 0.22, 0.67, 0.33)


def test_autoload_forced_override(tmp_path, monkeypatch, reset_settings):
    calib = _write_calib(tmp_path, best_f1=0.85, baseline_f1=0.90, weights=(0.2, 0.3, 0.5), thr=0.25)
    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", calib)
    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.05")
    monkeypatch.setenv("DETECTOR_CALIBRATION_FORCE", "1")
    monkeypatch.setenv("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0")

    _reload_api_module()
    w = _snapshot_settings()
    assert w == (0.2, 0.3, 0.5, 0.25)

