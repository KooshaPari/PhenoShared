from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
from fastapi.testclient import TestClient
from src.api.main import app

def test_min_toxic_guardrail_forces_true(monkeypatch):
    client = TestClient(app)
    # Configure guardrail to trip on >=1 toxic comment at threshold 0.1
    r = client.post("/pipeline/config", json={
        "detector_min_toxic_comments": 1,
        "detector_toxic_comment_threshold": 0.1
    })
    assert r.status_code == 200

    # Monkeypatch toxicity to return per_comment_scores with one value >= 0.1
    from src.pipeline import orchestrator as orch_mod
    def fake_tox(thread):
        return {"score": 0.2, "signals": {"per_comment_scores": [0.0, 0.15, 0.0]}}
    monkeypatch.setattr(orch_mod, "score_thread_toxicity", fake_tox)

    # LLM score low; heuristic low; but min-toxic should trip
    monkeypatch.setattr(orch_mod, "detect_thread_llm", lambda t: {"is_flame_war": False, "score": 0.0, "signals": {}})
    monkeypatch.setattr(orch_mod, "detect_heuristic", lambda t: {"is_flame_war": False, "score": 0.2, "signals": {}})

    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    result = orch.detect({"comments": [{"text": "A: hello"}, {"text": "B: rude"}]})
    assert result["is_flame_war"] is True

