"""Smoke tests for the phenotype_request_id FastAPI middleware in Venture.

Verifies the middleware is wired into the Venture Control Plane API and
that it propagates / generates ``X-Request-Id`` correctly.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from venture.api.main import app

client = TestClient(app)


def test_health_endpoint_propagates_inbound_request_id() -> None:
    """GET /health with an inbound X-Request-Id header echoes it back."""
    inbound_id = "venture-req-id-test-001"
    response = client.get("/health", headers={"X-Request-Id": inbound_id})
    assert response.status_code == 200
    assert response.headers.get("X-Request-Id") == inbound_id


def test_health_endpoint_generates_request_id_when_missing() -> None:
    """GET /health without an X-Request-Id header still returns one on the response."""
    response = client.get("/health")
    assert response.status_code == 200
    rid = response.headers.get("X-Request-Id")
    assert rid is not None
    assert len(rid) >= 16  # uuid4 hex form, with or without dashes
