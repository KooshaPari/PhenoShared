from fastapi.testclient import TestClient

from src.api.main import app


def test_pipeline_config_defaults_and_hf_status():
    client = TestClient(app)
    r = client.get("/pipeline/config")
    assert r.status_code == 200
    body = r.json()
    # Basic fields
    assert isinstance(body.get("detector_mode"), str)
    assert isinstance(body.get("mediator_mode"), str)
    assert isinstance(body.get("openai_model"), str)
    assert isinstance(body.get("has_openai_key"), bool)
    # Ensemble knobs
    assert isinstance(body.get("detector_w_llm"), float)
    assert isinstance(body.get("detector_w_heur"), float)
    assert isinstance(body.get("detector_w_tox"), float)
    assert isinstance(body.get("detector_threshold"), float)
    # HF defaults and availability
    assert isinstance(body.get("hf_strict_min_comments_default"), bool)
    assert isinstance(body.get("hf_attempts_default"), int)
    assert isinstance(body.get("hf_scan_cap_default"), int)
    assert body.get("hf_strict_min_comments_default") is True
    # availability can be None on first call
    assert body.get("hf_streaming_available") in (None, True, False)




def test_pipeline_config_update_guardrail_and_hf_defaults(monkeypatch):
    client = TestClient(app)
    r = client.post("/pipeline/config", json={
        "detector_min_toxic_comments": 2,
        "detector_toxic_comment_threshold": 0.5,
        "debug_log_prompt_excerpts": True,
        "hf_strict_min_comments_default": False,
        "hf_attempts_default": 5,
        "hf_scan_cap_default": 12345,
    })
    assert r.status_code == 200
    body = r.json()
    assert body["detector_min_toxic_comments"] == 2
    assert body["detector_toxic_comment_threshold"] == 0.5
    assert body["debug_log_prompt_excerpts"] is True
    assert body["hf_strict_min_comments_default"] is False
    assert body["hf_attempts_default"] == 5
    assert body["hf_scan_cap_default"] == 12345
