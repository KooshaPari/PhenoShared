from datetime import datetime, timezone

from fastapi.testclient import TestClient

from src.api.main import app


def _payload():
    return {
        "community": "r/example",
        "comments": [
            {
                "id": "c1",
                "text": "Let's stay calm",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "c2",
                "text": "This is getting heated",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ],
    }


def test_detect_endpoint_returns_detection_payload():
    client = TestClient(app)
    response = client.post("/detect-flame-war", json=_payload())
    assert response.status_code == 200
    body = response.json()
    assert set(body.keys()) == {"is_flame_war", "score", "signals"}
    assert isinstance(body["is_flame_war"], bool)
    assert isinstance(body["score"], (int, float))
    assert isinstance(body["signals"], dict)


def test_classify_emotion_endpoint_structure():
    client = TestClient(app)
    response = client.post("/classify-emotion", json=_payload())
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body.get("per_comment"), list)
    assert len(body["per_comment"]) == len(_payload()["comments"])
    assert set(["mean_v", "mean_a"]).issubset(body.get("thread_stats", {}).keys())


def test_generate_mediation_endpoint_structure():
    client = TestClient(app)
    response = client.post("/generate-mediation", json=_payload())
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body.get("messages"), list)
    assert "rationale" in body


def test_evaluate_endpoint_structure():
    client = TestClient(app)
    response = client.post("/evaluate", json=_payload())
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body.get("scores"), dict)
    assert "explanation" in body
