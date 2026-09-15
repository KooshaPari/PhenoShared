"""Tests for LLM client factory."""
import time
from unittest.mock import patch, MagicMock

import pytest

from src.llm.clients.factory import (
    get_llm_client,
    get_active_model_name,
    provider_has_credentials,
    send_with_fallback,
    clear_cached_client,
    clear_prompt_cache,
    _normalise_provider,
    _provider_priority,
    _should_try_fallback,
    _cache_enabled,
    _normalise_params,
    _make_cache_key,
    _cache_lookup,
    _cache_store,
    _set_provider_cooldown,
    _is_provider_on_cooldown
)


def test_normalise_provider():
    """Test provider name normalization."""
    assert _normalise_provider(None) == "groq"
    assert _normalise_provider("") == "groq"
    assert _normalise_provider("Groq") == "groq"
    assert _normalise_provider(" GROQ ") == "groq"
    assert _normalise_provider("OpenRouter") == "openrouter"


def test_get_active_model_name():
    """Test active model name resolution."""
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "OPENAI_MODEL": "gpt-4",
        "OPENROUTER_MODEL": "meta/llama",
        "GROQ_MODEL": "mixtral-8x7b",
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        # Test default provider
        assert get_active_model_name() == "gpt-4"
        
        # Test specific providers
        assert get_active_model_name("openai") == "gpt-4"
        assert get_active_model_name("openrouter") == "meta/llama"
        assert get_active_model_name("groq") == "mixtral-8x7b"
        
        # Test fallback to default model
        assert get_active_model_name("unknown") == "gpt-4"


def test_provider_priority():
    """Test provider priority ordering."""
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "LLM_ROUTER_USE_LITELLM": False,
        "LLM_MODEL_PROVIDER_OVERRIDES": {
            "gpt-4": "openai",
            "llama": "openrouter"
        }
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        # Test default priority
        priority = _provider_priority()
        assert priority[0] == "openai"
        assert "openrouter" in priority
        assert "litellm" in priority
        
        # Test with specific primary provider
        priority = _provider_priority("openrouter")
        assert priority[0] == "openrouter"
        
        # Test with model hint
        priority = _provider_priority(model_hint="llama")
        assert priority[0] == "openrouter"
        
        # Test with LiteLLM router enabled
        settings_mock["LLM_ROUTER_USE_LITELLM"] = True
        priority = _provider_priority()
        assert priority[0] == "litellm"


def test_provider_cooldown():
    """Test provider cooldown functionality."""
    _set_provider_cooldown("test", 1.0)
    assert _is_provider_on_cooldown("test") is True
    
    time.sleep(1.1)  # Wait for cooldown to expire
    assert _is_provider_on_cooldown("test") is False
    
    assert _is_provider_on_cooldown("nonexistent") is False


def test_provider_availability():
    """Test provider availability checks."""
    settings_mock = {
        "OPENAI_API_KEY": "test-key",
        "OPENROUTER_API_KEY": "test-key",
        "GROQ_API_KEY": "",
        "CEREBRAS_API_KEY": None,
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        # Test provider with credentials
        assert provider_has_credentials("openai") is True
        assert provider_has_credentials("openrouter") is True
        
        # Test provider without credentials
        assert provider_has_credentials("groq") is False
        assert provider_has_credentials("cerebras") is False
        
        # Test LiteLLM (always considered available)
        assert provider_has_credentials("litellm") is True


def test_should_try_fallback():
    """Test fallback condition detection."""
    # Test rate limit markers
    assert _should_try_fallback(Exception("Rate limit exceeded")) is True
    assert _should_try_fallback(Exception("429 Too Many Requests")) is True
    assert _should_try_fallback(Exception("Service temporarily unavailable")) is True
    assert _should_try_fallback(Exception("Quota exceeded")) is True
    
    # Test non-fallback errors
    assert _should_try_fallback(Exception("Invalid request")) is False
    assert _should_try_fallback(Exception("Authentication failed")) is False


def test_cache_functionality():
    """Test prompt cache operations."""
    settings_mock = {
        "LLM_CACHE_ENABLED": True,
        "LLM_CACHE_TTL_SECONDS": 60,
        "LLM_CACHE_MAX_ITEMS": 2
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        assert _cache_enabled() is True
        
        messages = [{"role": "user", "content": "test"}]
        params = {"temperature": 0.7}
        response = {"content": "response"}
        meta = {"latency": 0.5}
        
        # Test cache store and lookup
        _cache_store("openai", "gpt-4", messages, params, response, meta)
        cached = _cache_lookup("openai", "gpt-4", messages, params)
        assert cached is not None
        cached_response, cached_meta = cached
        assert cached_response == response
        assert cached_meta == meta
        
        # Test cache key generation
        key1 = _make_cache_key("openai", "gpt-4", messages, params)
        key2 = _make_cache_key("openai", "gpt-4", messages, {"temperature": 0.8})
        assert key1 != key2  # Different params should produce different keys
        
        # Test cache max items
        _cache_store("openai", "gpt-4", messages, {"temperature": 0.8}, response, meta)
        _cache_store("openai", "gpt-4", messages, {"temperature": 0.9}, response, meta)
        # First entry should be evicted
        assert _cache_lookup("openai", "gpt-4", messages, params) is None
        
        # Test cache clearing
        clear_prompt_cache()
        assert _cache_lookup("openai", "gpt-4", messages, params) is None


def test_normalise_params():
    """Test parameter normalization for caching."""
    # Test basic types
    params = {
        "str": "value",
        "int": 42,
        "float": 0.7,
        "bool": True,
        "none": None
    }
    normalized = _normalise_params(params)
    assert normalized == params
    
    # Test complex types
    complex_params = {
        "list": [1, 2, 3],
        "dict": {"key": "value"},
        "object": object()
    }
    normalized = _normalise_params(complex_params)
    assert normalized["list"] == [1, 2, 3]
    assert normalized["dict"] == {"key": "value"}
    assert isinstance(normalized["object"], str)  # Should be converted to string repr


@patch("src.llm.clients.factory.get_llm_client")
def test_send_with_fallback(mock_get_client):
    """Test message sending with fallback behavior."""
    mock_client1 = MagicMock()
    mock_client1.available.return_value = True
    mock_client1.send.side_effect = Exception("Rate limit exceeded")
    
    mock_client2 = MagicMock()
    mock_client2.available.return_value = True
    mock_client2.send.return_value = {"content": "success"}
    
    mock_get_client.side_effect = [mock_client1, mock_client2]
    
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "LLM_PROVIDER_PRIORITY": ["openai", "openrouter"],
        "OPENAI_API_KEY": "test-key",
        "OPENROUTER_API_KEY": "test-key",
        "OPENAI_MODEL": "gpt-4",
        "OPENROUTER_MODEL": "meta/llama",
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        messages = [{"role": "user", "content": "test"}]
        response, meta = send_with_fallback(messages, allow_fallback=True)
        
        assert response == {"content": "success"}
        assert meta["provider"] == "openrouter"
        assert meta["cache"] == "miss"


@patch("src.llm.clients.factory.get_llm_client")
def test_send_with_fallback_no_fallback(mock_get_client):
    """Test message sending with fallback disabled."""
    mock_client = MagicMock()
    mock_client.available.return_value = True
    mock_client.send.side_effect = Exception("Rate limit exceeded")
    mock_get_client.return_value = mock_client
    
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "OPENAI_API_KEY": "test-key",
        "OPENAI_MODEL": "gpt-4",
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        messages = [{"role": "user", "content": "test"}]
        with pytest.raises(Exception, match="Rate limit exceeded"):
            send_with_fallback(messages, allow_fallback=False)


def test_get_llm_client():
    """Test LLM client initialization."""
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "OPENAI_API_KEY": "test-key",
        "OPENROUTER_API_KEY": "test-key",
        "GROQ_API_KEY": "test-key",
        "CEREBRAS_API_KEY": "test-key",
        "OPENAI_MODEL": "gpt-4",
        "OPENROUTER_BASE_URL": "https://custom.openrouter.ai",
        "OPENROUTER_SITE_URL": "https://myapp.com",
        "OPENROUTER_APP_NAME": "MyApp",
        "GROQ_BASE_URL": "https://api.groq.com",
        "CEREBRAS_BASE_URL": "https://api.cerebras.com",
        "LITELLM_ADAPTER_OPTIONS": {"option": "value"},
        "OLLAMA_MODEL": "llama2",
        "OLLAMA_BASE_URL": "http://localhost:11434"
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        # Test different providers
        client = get_llm_client("openai")
        assert client.__class__.__name__ == "MinifyingClient"
        assert client._client.__class__.__name__ == "OpenAIClient"
        
        client = get_llm_client("openrouter")
        assert client._client.__class__.__name__ == "OpenRouterClient"
        
        client = get_llm_client("groq")
        assert client._client.__class__.__name__ == "GroqClient"
        
        client = get_llm_client("cerebras")
        assert client._client.__class__.__name__ == "CerebrasClient"
        
        client = get_llm_client("litellm")
        assert client._client.__class__.__name__ == "LiteLLMClient"
        
        client = get_llm_client("ollama")
        assert client._client.__class__.__name__ == "OllamaClient"
        
        # Test unknown provider fallback
        client = get_llm_client("unknown")
        assert client._client.__class__.__name__ == "OpenAIClient"


def test_clear_cached_client():
    """Test client cache clearing."""
    settings_mock = {
        "LLM_PROVIDER": "openai",
        "OPENAI_API_KEY": "test-key",
        "OPENAI_MODEL": "gpt-4"
    }
    
    with patch("src.llm.clients.factory.settings", settings_mock):
        client1 = get_llm_client("openai")
        client2 = get_llm_client("openai")
        assert client1 is client2  # Same instance due to caching
        
        clear_cached_client()
        client3 = get_llm_client("openai")
        assert client1 is not client3  # New instance after cache clear