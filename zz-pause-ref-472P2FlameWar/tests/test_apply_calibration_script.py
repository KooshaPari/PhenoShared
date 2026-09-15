import json
import sys
from pathlib import Path



def write_calib(tmp_path: Path, best_f1=0.90, baseline_f1=0.80):
    p = tmp_path / "calib.json"
    data = {
        "best_weights": {"llm": 0.1, "heuristic": 0.2, "toxicity": 0.7},
        "best_threshold": 0.4,
        "best_f1": best_f1,
        "baseline": {"f1": baseline_f1},
    }
    p.write_text(json.dumps(data), encoding="utf-8")
    return str(p)


def test_apply_api_yes(monkeypatch, tmp_path):
    # Arrange
    calib = write_calib(tmp_path, best_f1=0.90, baseline_f1=0.90)  # equal -> will prompt
    import scripts.apply_calibration as app

    class DummyResp:
        def read(self):
            return b"{}"
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False

    captured = {}
    def fake_urlopen(req, timeout=15):  # type: ignore
        captured['url'] = req.full_url
        captured['data'] = req.data
        return DummyResp()

    import urllib.request as _urlreq
    monkeypatch.setattr(_urlreq, "urlopen", fake_urlopen)  # type: ignore
    monkeypatch.setenv("PYTHONPATH", ".")

    # Act: use -y to bypass prompt
    argv = ["apply_calibration.py", calib, "--mode", "api", "--api-base", "http://localhost:8000", "-y"]
    monkeypatch.setattr(sys, "argv", argv)
    rc = app.main()

    # Assert
    assert rc == 0
    assert captured.get("url") == "http://localhost:8000/pipeline/config"
    body = json.loads((captured.get("data") or b"{}").decode("utf-8"))
    assert set(body.keys()) == {"detector_w_llm", "detector_w_heur", "detector_w_tox", "detector_threshold"}


def test_apply_env_prompt_no(monkeypatch, tmp_path):
    calib = write_calib(tmp_path, best_f1=0.85, baseline_f1=0.90)  # worse -> prompt
    envp = tmp_path / ".env"

    import scripts.apply_calibration as app

    # Simulate user typing 'n' to decline
    monkeypatch.setattr("builtins.input", lambda _: "n")

    argv = ["apply_calibration.py", calib, "--mode", "env", "--env-path", str(envp)]
    monkeypatch.setattr(sys, "argv", argv)
    rc = app.main()
    assert rc == 0
    assert envp.exists() is False or envp.read_text() == ""


def test_apply_json_copy_force(monkeypatch, tmp_path):
    calib = write_calib(tmp_path, best_f1=0.80, baseline_f1=0.90)
    target = tmp_path / "calibration.json"
    import scripts.apply_calibration as app

    argv = ["apply_calibration.py", calib, "--mode", "json", "--json-target", str(target), "--force"]
    monkeypatch.setattr(sys, "argv", argv)
    rc = app.main()
    assert rc == 0
    assert target.exists()
    assert json.loads(target.read_text())['best_threshold'] == 0.4

