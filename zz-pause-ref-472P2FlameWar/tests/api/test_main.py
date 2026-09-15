"""Tests for FastAPI endpoints."""
from datetime import datetime, timezone
from unittest.mock import patch
import json
import os
import tempfile

import pytest
from fastapi.testclient import TestClient

from src.api.main import app
from src.api.models import ThreadPayload, Comment


@pytest.fixture
def client():
    """Create a test client."""
    return TestClient(app)


@pytest.fixture
def sample_thread():
    """Create a sample thread for testing."""
    return ThreadPayload(
        community="test",
        comments=[
            Comment(
                id="1",
                text="First comment",
                created_at=datetime.now(timezone.utc),
                parent_id=None
            ),
            Comment(
                id="2",
                text="Second comment",
                created_at=datetime.now(timezone.utc),
                parent_id="1"
            )
        ]
    )


def test_health_check(client):
    """Test basic health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_details(client):
    """Test detailed health check endpoint."""
    with patch.dict(os.environ, {
        "OPENAI_API_KEY": "test",
        "OPENROUTER_API_KEY": "test",
        "ANTHROPIC_API_KEY": "test"
    }):
        response = client.get("/health/details")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "version" in data
        assert data["env"]["OPENAI_API_KEY"] is True
        assert data["env"]["OPENROUTER_API_KEY"] is True
        assert data["env"]["ANTHROPIC_API_KEY"] is True


def test_metrics(client):
    """Prometheus metrics endpoint responds with text format."""
    response = client.get("/metrics")
    assert response.status_code == 200
    body = response.text
    assert "http_requests_total" in body
    assert body.startswith("# HELP")


def test_detect_flame_war(client, sample_thread):
    """Test flame war detection endpoint."""
    response = client.post("/detect-flame-war", json=sample_thread.model_dump())
    assert response.status_code == 200
    data = response.json()
    assert "score" in data
    assert "is_flame_war" in data
    assert "signals" in data


def test_classify_emotion(client, sample_thread):
    """Test emotion classification endpoint."""
    response = client.post("/classify-emotion", json=sample_thread.model_dump())
    assert response.status_code == 200
    data = response.json()
    assert "emotions" in data
    assert "predominant" in data


def test_generate_mediation(client, sample_thread):
    """Test mediation generation endpoint."""
    response = client.post("/generate-mediation", json=sample_thread.model_dump())
    assert response.status_code == 200
    data = response.json()
    assert "messages" in data
    assert "rationale" in data


def test_evaluate(client, sample_thread):
    """Test evaluation endpoint."""
    response = client.post("/evaluate", json=sample_thread.model_dump())
    assert response.status_code == 200
    data = response.json()
    assert "ratings" in data
    assert "feedback" in data
    assert "score" in data


def test_get_pipeline_config(client):
    """Test getting pipeline configuration."""
    response = client.get("/pipeline/config")
    assert response.status_code == 200
    data = response.json()
    
    # Check required fields
    assert "detector_mode" in data
    assert "mediator_mode" in data
    assert "openai_model" in data
    assert "has_openai_key" in data
    assert "detector_w_llm" in data
    assert "detector_w_heur" in data
    assert "detector_w_tox" in data
    assert "detector_threshold" in data
    assert "detector_min_toxic_comments" in data
    assert "detector_toxic_comment_threshold" in data
    assert "debug_log_prompt_excerpts" in data
    assert "hf_strict_min_comments_default" in data
    assert "hf_attempts_default" in data
    assert "hf_scan_cap_default" in data
    assert "hf_dataset_name" in data
    assert "hf_streaming_available" in data


def test_set_pipeline_config(client):
    """Test updating pipeline configuration."""
    update = {
        "detector_mode": "heuristic",
        "mediator_mode": "heuristic",
        "detector_w_llm": 0.8,
        "detector_w_heur": 0.2,
        "detector_w_tox": 0.0,
        "detector_threshold": 0.7,
        "detector_min_toxic_comments": 2,
        "detector_toxic_comment_threshold": 0.5,
        "debug_log_prompt_excerpts": True,
        "hf_strict_min_comments_default": True,
        "hf_attempts_default": 5,
        "hf_scan_cap_default": 10000,
        "hf_dataset_name": "test/dataset"
    }
    
    response = client.post("/pipeline/config", json=update)
    assert response.status_code == 200
    data = response.json()
    
    # Verify updates were applied
    for key, value in update.items():
        assert data[key] == value


def test_run_pipeline(client):
    """Test running the pipeline."""
    request = {
        "mode": "sample",
        "limit": 2,
        "hf_target_comments": 5,
        "hf_max_comments": 10,
        "hf_strict_min_comments": True,
        "hf_attempts": 3,
        "hf_scan_cap": 1000,
        "mastodon_keywords": ["test"],
        "mastodon_per_tag": 5,
        "mastodon_since_days": 7,
        "mastodon_max_comments": 10,
        "mastodon_strict": True,
        "mastodon_randomize_keywords": True,
        "mastodon_keyword_count": 2
    }
    
    response = client.post("/pipeline/run", json=request)
    assert response.status_code == 200
    data = response.json()
    assert "source" in data
    assert "count" in data
    assert "ran_at" in data
    assert "results" in data


def test_run_pipeline_error(client):
    """Test pipeline run error handling."""
    with patch("src.api.main.PipelineOrchestrator") as mock_orch:
        mock_orch.return_value.run.side_effect = RuntimeError("Test error")
        
        response = client.post("/pipeline/run", json={"mode": "hf", "limit": 1})
        assert response.status_code == 400
        assert "HF data error" in response.json()["detail"]
        
        response = client.post("/pipeline/run", json={"mode": "mastodon", "limit": 1})
        assert response.status_code == 400
        assert "Mastodon data error" in response.json()["detail"]


@pytest.mark.parametrize("mode,lines,text,include_debug", [
    ("heuristic", ["line1", "line2"], None, False),
    ("llm", None, "line1\nline2", True),
    ("both", ["line1", "line2"], None, True)
])
def test_detect_console(client, mode, lines, text, include_debug):
    """Test console detection endpoint."""
    request = {
        "mode": mode,
        "lines": lines,
        "text": text,
        "include_debug": include_debug
    }
    
    response = client.post("/detect/console", json=request)
    assert response.status_code == 200
    data = response.json()
    
    if mode in ("heuristic", "both"):
        assert "heuristic" in data
    if mode in ("llm", "both"):
        assert "llm_only" in data
    if mode == "both":
        assert "auto" in data


def test_detect_console_llm_error(client):
    """Test console detection with LLM error."""
    with patch("src.api.main.detect_thread_llm", side_effect=Exception("LLM error")):
        response = client.post("/detect/console", json={
            "mode": "llm",
            "lines": ["test"]
        })
        assert response.status_code == 200
        data = response.json()
        assert data["llm_only"]["error"] == "LLM error"


@pytest.mark.parametrize("mode,lines,text,include_debug", [
    ("heuristic", ["line1", "line2"], None, False),
    ("llm", None, "line1\nline2", True),
    ("both", ["line1", "line2"], None, True)
])
def test_detect_console_signals(client, mode, lines, text, include_debug):
    """Test console signals detection endpoint."""
    request = {
        "mode": mode,
        "lines": lines,
        "text": text,
        "include_debug": include_debug
    }
    
    response = client.post("/detect/console-signals", json=request)
    assert response.status_code == 200
    data = response.json()
    
    if mode in ("heuristic", "both"):
        assert "heuristic" in data
    if mode in ("llm", "both"):
        assert "llm_only" in data
    if mode == "both":
        assert "auto" in data


def test_detect_console_signals_llm_error(client):
    """Test console signals detection with LLM error."""
    with patch("src.api.main.detect_thread_llm", side_effect=Exception("LLM error")):
        response = client.post("/detect/console-signals", json={
            "mode": "llm",
            "lines": ["test"]
        })
        assert response.status_code == 200
        data = response.json()
        assert data["llm_only"]["error"] == "LLM error"


def test_calibration_autoload():
    """Test detector calibration auto-loading."""
    calibration_json = {
        "best_weights": {
            "llm": 0.8,
            "heuristic": 0.2,
            "toxicity": 0.0
        },
        "best_threshold": 0.7,
        "best_f1": 0.9,
        "baseline": {
            "f1": 0.8
        }
    }
    
    with tempfile.NamedTemporaryFile(mode="w", suffix=".json") as f:
        json.dump(calibration_json, f)
        f.flush()
        
        with patch.dict(os.environ, {
            "DETECTOR_CALIBRATION_JSON": f.name,
            "DETECTOR_CALIBRATION_MIN_IMPROVEMENT": "0.02"
        }):
            with patch("src.api.main.settings") as mock_settings:
                # Import module to trigger calibration loading
                from src.api.main import app  # noqa
                
                # Verify settings were updated
                assert mock_settings.detector_w_llm == 0.8
                assert mock_settings.detector_w_heur == 0.2
                assert mock_settings.detector_w_tox == 0.0
                assert mock_settings.detector_threshold == 0.7


def test_calibration_autoload_no_improvement():
    """Test detector calibration auto-loading with no improvement."""
    calibration_json = {
        "best_weights": {
            "llm": 0.8,
            "heuristic": 0.2,
            "toxicity": 0.0
        },
        "best_threshold": 0.7,
        "best_f1": 0.8,  # Same as baseline
        "baseline": {
            "f1": 0.8
        }
    }
    
    with tempfile.NamedTemporaryFile(mode="w", suffix=".json") as f:
        json.dump(calibration_json, f)
        f.flush()
        
        with patch.dict(os.environ, {
            "DETECTOR_CALIBRATION_JSON": f.name,
            "DETECTOR_CALIBRATION_MIN_IMPROVEMENT": "0.02",
            "DETECTOR_CALIBRATION_FORCE": "0"
        }):
            with patch("src.api.main.settings") as mock_settings:
                mock_settings.detector_w_llm = 0.7
                mock_settings.detector_w_heur = 0.3
                mock_settings.detector_w_tox = 0.0
                mock_settings.detector_threshold = 0.6
                
                # Import module to trigger calibration loading
                from src.api.main import app  # noqa
                
                # Verify settings were NOT updated
                assert mock_settings.detector_w_llm == 0.7
                assert mock_settings.detector_w_heur == 0.3
                assert mock_settings.detector_w_tox == 0.0
                assert mock_settings.detector_threshold == 0.6
