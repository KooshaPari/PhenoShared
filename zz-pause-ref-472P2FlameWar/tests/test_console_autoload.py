import importlib
import json


def test_console_detect_autoload(tmp_path, monkeypatch):
    # Prepare calibration and env
    calib = tmp_path / "calib.json"
    calib.write_text(json.dumps({
        "best_weights": {"llm": 0.0, "heuristic": 0.0, "toxicity": 1.0},
        "best_threshold": 0.2,
        "best_f1": 0.95,
        "baseline": {"f1": 0.90}
    }), encoding="utf-8")

    monkeypatch.setenv("DETECTOR_CALIBRATION_JSON", str(calib))
    monkeypatch.setenv("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.01")

    # Reset defaults
    from src.config.config_settings import config_settings as settings
    settings.detector_w_llm = 0.3
    settings.detector_w_heur = 0.5
    settings.detector_w_tox = 0.2
    settings.detector_threshold = 0.35

    # Import the CLI module to trigger auto-load
    import scripts.console_detect as console
    importlib.reload(console)

    assert (float(settings.detector_w_llm), float(settings.detector_w_heur), float(settings.detector_w_tox), float(settings.detector_threshold)) == (0.0, 0.0, 1.0, 0.2)

