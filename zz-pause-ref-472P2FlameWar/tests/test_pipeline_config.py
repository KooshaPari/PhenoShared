from fastapi.testclient import TestClient
from src.api.main import app


def test_pipeline_config_get_and_set():
    client = TestClient(app)
    r = client.get("/pipeline/config")
    assert r.status_code == 200
    data = r.json()
    assert set(["detector_mode", "mediator_mode", "openai_model", "has_openai_key"]).issubset(data)

    # Update modes
    r2 = client.post("/pipeline/config", json={"detector_mode": "heuristic", "mediator_mode": "heuristic"})
    assert r2.status_code == 200
    data2 = r2.json()
    assert data2["detector_mode"] == "heuristic"
    assert data2["mediator_mode"] == "heuristic"

