from fastapi.testclient import TestClient
from src.api.main import app


def test_metrics_counts_increase():
    client = TestClient(app)
    d0 = client.get("/metrics").json()
    client.get("/health")
    d1 = client.get("/metrics").json()
    assert d1["requests_total"] >= d0.get("requests_total", 0) + 1
    assert d1["per_path"].get("/health", 0) >= d0.get("per_path", {}).get("/health", 0) + 1

