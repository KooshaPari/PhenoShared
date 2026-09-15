from datetime import datetime, timezone

from fastapi.testclient import TestClient
from src.api.main import app


def test_classify_emotion_returns_values():
    client = TestClient(app)
    payload = {
        "community": "r/test",
        "comments": [
            {
                "id": "c1",
                "text": "I think this is great!",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "c2",
                "text": "This is stupid.",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ],
    }
    r = client.post("/classify-emotion", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data.get("per_comment"), list)
    assert len(data["per_comment"]) == 2
    assert "thread_stats" in data
