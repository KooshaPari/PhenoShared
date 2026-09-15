"""Tests for OpenRouter client."""
from unittest.mock import patch
import os


from src.llm.clients.openrouter_client import OpenRouterClient


def test_init_with_explicit_key():
    """Test initialization with explicitly provided API key."""
    client = OpenRouterClient(api_key="test-key")
    assert client._key == "test-key"
    assert client._base_url == "https://openrouter.ai/api/v1"


def test_init_from_env():
    """Test initialization from environment variable."""
    with patch.dict(os.environ, {"OPENROUTER_API_KEY": "env-key"}):
        client = OpenRouterClient()
        assert client._key == "env-key"


def test_init_with_site_url():
    """Test initialization with site URL."""
    client = OpenRouterClient(
        api_key="test-key",
        site_url="https://myapp.com"
    )
    assert "HTTP-Referer" in client._headers
    assert client._headers["HTTP-Referer"] == "https://myapp.com"


def test_init_with_app_name():
    """Test initialization with app name."""
    client = OpenRouterClient(
        api_key="test-key",
        app_name="MyApp"
    )
    assert "X-Title" in client._headers
    assert client._headers["X-Title"] == "MyApp"


def test_init_with_custom_headers():
    """Test initialization with custom headers."""
    custom_headers = {
        "Custom-Header": "value",
        "Another-Header": "another-value"
    }
    client = OpenRouterClient(
        api_key="test-key",
        default_headers=custom_headers
    )
    
    for key, value in custom_headers.items():
        assert client._headers[key] == value


def test_init_with_all_options():
    """Test initialization with all options."""
    client = OpenRouterClient(
        api_key="test-key",
        base_url="https://custom.openrouter.com",
        site_url="https://myapp.com",
        app_name="MyApp",
        default_headers={"Custom-Header": "value"}
    )
    
    assert client._key == "test-key"
    assert client._base_url == "https://custom.openrouter.com"
    assert client._headers["HTTP-Referer"] == "https://myapp.com"
    assert client._headers["X-Title"] == "MyApp"
    assert client._headers["Custom-Header"] == "value"


def test_init_with_headers_precedence():
    """Test header precedence when conflicting headers are provided."""
    custom_headers = {
        "HTTP-Referer": "should-not-override",
        "X-Title": "should-not-override",
        "Custom-Header": "should-keep"
    }
    
    client = OpenRouterClient(
        api_key="test-key",
        site_url="https://myapp.com",
        app_name="MyApp",
        default_headers=custom_headers
    )
    
    assert client._headers["HTTP-Referer"] == "https://myapp.com"
    assert client._headers["X-Title"] == "MyApp"
    assert client._headers["Custom-Header"] == "should-keep"


@patch("src.llm.clients.openrouter_client.OpenAIClient.send")
def test_send_inherited_from_openai(mock_send):
    """Test that send method is properly inherited from OpenAI client."""
    mock_send.return_value = {"test": "response"}
    
    client = OpenRouterClient(api_key="test-key")
    response = client.send(
        messages=[{"role": "user", "content": "test"}],
        model="test-model"
    )
    
    assert response == {"test": "response"}
    mock_send.assert_called_once_with(
        messages=[{"role": "user", "content": "test"}],
        model="test-model"
    )