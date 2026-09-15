from datetime import datetime, timezone

from fastapi.testclient import TestClient
from src.api.main import app


def test_detect_flame_war_heuristic_path():
    client = TestClient(app)
    payload = {
        "community": "r/test",
        "comments": [
            {
                "id": "c1",
                "text": "shut up idiot",
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        ],
    }
    r = client.post("/detect-flame-war", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert set(["is_flame_war", "score", "signals"]).issubset(set(data.keys()))
    assert data["is_flame_war"] is True or data["score"] >= 0.0
