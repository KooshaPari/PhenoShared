from fastapi.testclient import TestClient
from src.api.main import app

def test_pipeline_run_sample():
    client = TestClient(app)
    r = client.post("/pipeline/run", json={"mode": "sample", "limit": 2})
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "sample"
    assert data["count"] == 2
    assert isinstance(data.get("results"), list)

