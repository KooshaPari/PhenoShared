from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from src.api.main import app
from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator


@pytest.fixture()
def _example_thread():
    return {
        "community": "r/example",
        "comments": [
            {
                "id": "c1",
                "text": "I completely disagree with you",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "c2",
                "text": "Let's keep things respectful, please",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ],
    }


@pytest.mark.xfail(reason="Emotion classifier pending implementation", strict=True)
def test_emotion_endpoint_returns_valence_arousal(_example_thread):
    client = TestClient(app)
    response = client.post("/classify-emotion", json=_example_thread)
    assert response.status_code == 200
    body = response.json()
    assert len(body["per_comment"]) == len(_example_thread["comments"])
    for item in body["per_comment"]:
        assert 0.0 <= item["arousal"] <= 1.0
        assert -1.0 <= item["valence"] <= 1.0
    assert "escalation_score" in body["thread_stats"]


def test_generate_mediation_returns_messages(_example_thread):
    client = TestClient(app)
    response = client.post("/generate-mediation", json=_example_thread)
    assert response.status_code == 200
    body = response.json()
    assert len(body["messages"]) >= 2
    assert all(message.get("text") for message in body["messages"])
    assert body["rationale"] and len(body["rationale"]) > 20


@pytest.mark.xfail(reason="Evaluation module not connected", strict=True)
def test_evaluate_endpoint_returns_judge_scores(_example_thread):
    client = TestClient(app)
    mediation_payload = {
        **_example_thread,
        "mediation": {
            "messages": [
                {"text": "Let's take a breath and restate perspectives"},
                {"text": "Focus on the core disagreement without personal attacks"},
            ]
        },
    }
    response = client.post("/evaluate", json=mediation_payload)
    assert response.status_code == 200
    body = response.json()
    expected_keys = {"empathy", "effectiveness", "neutrality", "constructive"}
    assert expected_keys.issubset(body["scores"].keys())
    for key in expected_keys:
        assert 1.0 <= body["scores"][key] <= 5.0
    assert body["explanation"]


def test_pipeline_run_populates_all_sections(monkeypatch):
    cfg = PipelineConfig(source="sample", limit=1)
    orch = PipelineOrchestrator(cfg)

    thread = {
        "id": "thread-1",
        "community": "r/example",
        "comments": [
            {
                "id": "c1",
                "text": "You are wrong",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "c2",
                "text": "Why so hostile?",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ],
    }

    monkeypatch.setattr(orch, "load_threads", lambda: [thread])

    result = orch.run()
    assert result["count"] == 1
    record = result["results"][0]
    assert record["detection"]["is_flame_war"] is not None
    assert record["emotion"]["per_comment"]
    assert record["mediation"]["messages"]
    assert record["evaluation"]["scores"]
