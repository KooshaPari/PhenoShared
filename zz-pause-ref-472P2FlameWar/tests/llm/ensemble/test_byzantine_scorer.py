"""Tests for Byzantine fault-tolerant LLM ensemble."""
from unittest.mock import MagicMock, patch
import pytest

from src.llm.ensemble.byzantine_scorer import ByzantineEnsemble
from src.llm.clients.base import BaseLLMClient


class MockLLMClient(BaseLLMClient):
    """Mock LLM client for testing."""
    def __init__(self, available=True, response=None, error=None):
        self._available = available
        self._response = response or {"content": "{\"score\": 0.5, \"is_flame_war\": false}"}
        self._error = error
        
    def available(self):
        return self._available
        
    def send(self, messages, model, json=False, max_tokens=None, temperature=None):
        if self._error:
            raise self._error
        return self._response


def test_initialization():
    """Test ensemble initialization with different modes."""
    # Test default params
    ensemble = ByzantineEnsemble(providers=["p1", "p2", "p3"])
    assert ensemble.mode == "majority"
    assert ensemble.min_agreement == 0.6
    assert ensemble.timeout == 10.0
    
    # Test custom params
    ensemble = ByzantineEnsemble(
        providers=["p1", "p2", "p3", "p4", "p5"],
        mode="byzantine",
        min_agreement=0.8,
        timeout=5.0
    )
    assert ensemble.mode == "byzantine"
    assert ensemble.min_agreement == 0.8
    assert ensemble.timeout == 5.0


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_query_provider_success(mock_get_model, mock_get_client):
    """Test successful provider query."""
    mock_client = MockLLMClient()
    mock_get_client.return_value = mock_client
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(providers=["test"])
    provider, response, duration, error = ensemble.query_provider(
        "test",
        messages=[{"role": "user", "content": "test"}]
    )
    
    assert provider == "test"
    assert response == {"score": 0.5, "is_flame_war": False}
    assert duration >= 0
    assert error is None


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_query_provider_unavailable(mock_get_model, mock_get_client):
    """Test query with unavailable provider."""
    mock_client = MockLLMClient(available=False)
    mock_get_client.return_value = mock_client
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(providers=["test"])
    provider, response, duration, error = ensemble.query_provider(
        "test",
        messages=[{"role": "user", "content": "test"}]
    )
    
    assert provider == "test"
    assert response is None
    assert duration == 0.0
    assert error == "unavailable"


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_query_provider_error(mock_get_model, mock_get_client):
    """Test query with provider error."""
    mock_client = MockLLMClient(error=ValueError("test error"))
    mock_get_client.return_value = mock_client
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(providers=["test"])
    provider, response, duration, error = ensemble.query_provider(
        "test",
        messages=[{"role": "user", "content": "test"}]
    )
    
    assert provider == "test"
    assert response is None
    assert duration >= 0
    assert error == "test error"


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_query_provider_invalid_json(mock_get_model, mock_get_client):
    """Test query with invalid JSON response."""
    mock_client = MockLLMClient(response={"content": "invalid json"})
    mock_get_client.return_value = mock_client
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(providers=["test"])
    provider, response, duration, error = ensemble.query_provider(
        "test",
        messages=[{"role": "user", "content": "test"}]
    )
    
    assert provider == "test"
    assert response is None
    assert duration >= 0
    assert error == "invalid_json"


def test_byzantine_consensus_simple():
    """Test Byzantine consensus with simple majority."""
    ensemble = ByzantineEnsemble(providers=["p1", "p2", "p3"])
    
    responses = [
        {"score": 0.8, "is_flame_war": True},
        {"score": 0.7, "is_flame_war": True},
        {"score": 0.6, "is_flame_war": False}
    ]
    providers = ["p1", "p2", "p3"]
    
    result = ensemble.byzantine_consensus(responses, providers)
    
    assert result["score"] == 0.7  # median
    assert result["is_flame_war"] is True  # 2/3 majority
    assert result["metadata"]["providers_queried"] == 3
    assert result["metadata"]["providers_valid"] == 3
    assert result["metadata"]["vote_agreement"] == 2/3


def test_byzantine_consensus_outliers():
    """Test Byzantine consensus with outlier detection."""
    ensemble = ByzantineEnsemble(
        providers=["p1", "p2", "p3", "p4", "p5"],
        outlier_threshold=1.0
    )
    
    responses = [
        {"score": 0.7, "is_flame_war": True},
        {"score": 0.6, "is_flame_war": True},
        {"score": 0.8, "is_flame_war": True},
        {"score": 0.0, "is_flame_war": False},  # outlier
        {"score": 2.0, "is_flame_war": True}    # outlier
    ]
    providers = ["p1", "p2", "p3", "p4", "p5"]
    
    result = ensemble.byzantine_consensus(responses, providers)
    
    assert result["score"] == 0.7  # median of non-outliers
    assert result["is_flame_war"] is True
    assert result["metadata"]["outliers_rejected"] == 2


def test_byzantine_consensus_no_responses():
    """Test Byzantine consensus with no responses."""
    ensemble = ByzantineEnsemble(providers=["p1", "p2", "p3"])
    
    with pytest.raises(ValueError, match="No valid responses for consensus"):
        ensemble.byzantine_consensus([], [])


def test_byzantine_consensus_low_agreement():
    """Test Byzantine consensus with low agreement."""
    ensemble = ByzantineEnsemble(
        providers=["p1", "p2", "p3"],
        min_agreement=0.8
    )
    
    responses = [
        {"score": 0.7, "is_flame_war": True},
        {"score": None, "is_flame_war": None},  # invalid
        {"score": 0.8, "is_flame_war": True}
    ]
    providers = ["p1", "p2", "p3"]
    
    with pytest.raises(ValueError, match="Agreement too low"):
        ensemble.byzantine_consensus(responses, providers)


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_score_thread_majority(mock_get_model, mock_get_client):
    """Test thread scoring with majority mode."""
    mock_clients = [
        MockLLMClient(response={"content": "{\"score\": 0.7, \"is_flame_war\": true}"}),
        MockLLMClient(response={"content": "{\"score\": 0.8, \"is_flame_war\": true}"}),
        MockLLMClient(response={"content": "{\"score\": 0.6, \"is_flame_war\": false}"})
    ]
    mock_get_client.side_effect = mock_clients
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(
        providers=["p1", "p2", "p3"],
        mode="majority"
    )
    
    score, is_flame_war, metadata = ensemble.score_thread({"text": "test thread"})
    
    assert score == 0.7  # median
    assert is_flame_war is True  # 2/3 majority
    assert metadata["providers_queried"] == 3
    assert metadata["providers_valid"] == 3


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_score_thread_adaptive(mock_get_model, mock_get_client):
    """Test thread scoring with adaptive mode."""
    mock_clients = [
        MockLLMClient(response={"content": "{\"score\": 0.9, \"is_flame_war\": true}"}),
        MockLLMClient(response={"content": "{\"score\": 0.3, \"is_flame_war\": false}"}),
        MockLLMClient(response={"content": "{\"score\": 0.8, \"is_flame_war\": true}"}),
        MockLLMClient(response={"content": "{\"score\": 0.7, \"is_flame_war\": true}"}),
        MockLLMClient(response={"content": "{\"score\": 0.75, \"is_flame_war\": true}"})
    ]
    mock_get_client.side_effect = mock_clients
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(
        providers=["p1", "p2", "p3", "p4", "p5"],
        mode="adaptive"
    )
    
    score, is_flame_war, metadata = ensemble.score_thread({"text": "test thread"})
    
    # Should have queried additional providers due to disagreement
    assert metadata["providers_queried"] >= 3
    assert score == 0.75  # median of all responses
    assert is_flame_war is True  # majority vote


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_score_thread_all_failed(mock_get_model, mock_get_client):
    """Test thread scoring when all providers fail."""
    mock_clients = [
        MockLLMClient(error=ValueError("error1")),
        MockLLMClient(error=ValueError("error2")),
        MockLLMClient(error=ValueError("error3"))
    ]
    mock_get_client.side_effect = mock_clients
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(providers=["p1", "p2", "p3"])
    
    with pytest.raises(RuntimeError, match="All providers failed"):
        ensemble.score_thread({"text": "test thread"})


@patch("src.llm.ensemble.byzantine_scorer.get_llm_client")
@patch("src.llm.ensemble.byzantine_scorer.get_active_model_name")
def test_score_thread_timeout(mock_get_model, mock_get_client):
    """Test thread scoring with provider timeout."""
    def slow_client(*args, **kwargs):
        import time
        time.sleep(2)
        return {"content": "{\"score\": 0.5, \"is_flame_war\": false}"}
        
    mock_client = MockLLMClient()
    mock_client.send = MagicMock(side_effect=slow_client)
    mock_get_client.return_value = mock_client
    mock_get_model.return_value = "gpt-4"
    
    ensemble = ByzantineEnsemble(
        providers=["p1"],
        timeout=1.0  # Short timeout
    )
    
    with pytest.raises(RuntimeError, match="All providers failed"):
        ensemble.score_thread({"text": "test thread"})