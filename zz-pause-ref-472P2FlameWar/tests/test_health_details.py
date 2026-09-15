from fastapi.testclient import TestClient
from src.api.main import app


def test_health_details_ok():
    client = TestClient(app)
    r = client.get("/health/details")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert "version" in data
    assert isinstance(data["env"], dict)

