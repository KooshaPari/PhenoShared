"""Tests for LiteLLM client adapter."""
from unittest.mock import MagicMock, patch

import pytest


def create_mock_litellm(return_value=None):
    """Helper to create a mock liteLLM module."""
    mock_litellm = MagicMock()
    if return_value:
        mock_litellm.completion.return_value = return_value
    return mock_litellm


def create_mock_response(
    id="test-id",
    content="test content",
    finish_reason="stop",
    prompt_tokens=10,
    completion_tokens=20,
    response_type="object"
):
    """Helper to create mock response objects."""
    usage = {
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "total_tokens": prompt_tokens + completion_tokens
    }

    choice = {
        "message": {"content": content},
        "finish_reason": finish_reason
    }

    if response_type == "object":
        # Mock response as an object
        mock_usage = MagicMock()
        mock_usage.prompt_tokens = prompt_tokens
        mock_usage.completion_tokens = completion_tokens

        mock_message = MagicMock()
        mock_message.content = content

        mock_choice = MagicMock()
        mock_choice.message = mock_message
        mock_choice.finish_reason = finish_reason

        mock_response = MagicMock()
        mock_response.id = id
        mock_response.usage = mock_usage
        mock_response.choices = [mock_choice]
        return mock_response
    else:
        # Return response as a dict
        return {
            "id": id,
            "choices": [choice],
            "usage": usage
        }


@patch("litellm.completion")
@patch("litellm.Router")
def test_initialization_with_router(mock_router_class, mock_completion):
    """Test client initialization with router configuration."""
    with patch("os.path.exists") as mock_exists:
        from src.llm.clients.litellm_client import LiteLLMClient

        # Test successful router initialization
        mock_exists.return_value = True
        mock_router = MagicMock()
        mock_router_class.return_value = mock_router

        client = LiteLLMClient()
        assert client._router == mock_router
        assert client._litellm is not None
        assert client._defaults == {}

        # Test router initialization failure
        mock_router_class.side_effect = ValueError("Router error")
        client = LiteLLMClient()
        assert client._router is None


@patch("litellm.completion")
def test_initialization_without_router(mock_completion):
    """Test client initialization without router configuration."""
    with patch("os.path.exists") as mock_exists:
        from src.llm.clients.litellm_client import LiteLLMClient

        mock_exists.return_value = False
        client = LiteLLMClient(temperature=0.7)
        
        assert client._router is None
        assert client._defaults == {"temperature": 0.7}


@patch("litellm.completion")
def test_initialization_custom_params(mock_completion):
    """Test client initialization with custom parameters."""
    from src.llm.clients.litellm_client import LiteLLMClient

    custom_params = {
        "temperature": 0.8,
        "top_p": 0.95,
        "frequency_penalty": 0.2
    }
    
    client = LiteLLMClient(**custom_params)
    assert client._defaults == custom_params


def test_initialization_missing_litellm():
    """Test client initialization when liteLLM is not installed."""
    with patch.dict("sys.modules", {"litellm": None}):
        from src.llm.clients.litellm_client import LiteLLMClient
        
        with pytest.raises(RuntimeError, match="liteLLM is not installed"):
            LiteLLMClient()


@patch("litellm.completion")
def test_available(mock_completion):
    """Test available() method."""
    from src.llm.clients.litellm_client import LiteLLMClient

    client = LiteLLMClient()
    assert client.available() is True

    client._litellm = None
    assert client.available() is False


@patch("litellm.completion")
def test_send_with_router(mock_completion):
    """Test sending messages using router."""
    from src.llm.clients.litellm_client import LiteLLMClient

    mock_router = MagicMock()
    mock_response = create_mock_response()
    mock_router.completion.return_value = mock_response

    with patch("os.path.exists") as mock_exists:
        mock_exists.return_value = True
        with patch("litellm.Router") as mock_router_class:
            mock_router_class.return_value = mock_router
            
            client = LiteLLMClient()
            messages = [{"role": "user", "content": "test"}]
            response = client.send(messages, model="gpt-4")

            assert response["id"] == "test-id"
            assert response["content"] == "test content"
            assert response["finish_reason"] == "stop"

            mock_router.completion.assert_called_once()
            args = mock_router.completion.call_args[1]
            assert args["messages"] == messages
            assert args["model"] == "gpt-4"


@patch("litellm.completion")
def test_send_with_direct_completion(mock_completion):
    """Test sending messages using direct completion."""
    from src.llm.clients.litellm_client import LiteLLMClient

    mock_response = create_mock_response()
    mock_completion.return_value = mock_response

    client = LiteLLMClient()
    messages = [{"role": "user", "content": "test"}]
    response = client.send(messages, model="gpt-4")

    assert response["id"] == "test-id"
    assert response["content"] == "test content"
    assert response["finish_reason"] == "stop"

    mock_completion.assert_called_once()
    args = mock_completion.call_args[1]
    assert args["messages"] == messages
    assert args["model"] == "gpt-4"


@patch("litellm.completion")
def test_send_with_json_response_format(mock_completion):
    """Test sending messages with JSON response format."""
    from src.llm.clients.litellm_client import LiteLLMClient

    mock_response = create_mock_response()
    mock_completion.return_value = mock_response

    client = LiteLLMClient()
    messages = [{"role": "user", "content": "test"}]
    client.send(messages, model="gpt-4", json=True)

    mock_completion.assert_called_once()
    args = mock_completion.call_args[1]
    assert args["response_format"] == {"type": "json_object"}


@patch("litellm.completion")
def test_send_with_token_parameters(mock_completion):
    """Test sending messages with different token parameters."""
    from src.llm.clients.litellm_client import LiteLLMClient

    mock_response = create_mock_response()
    mock_completion.return_value = mock_response

    client = LiteLLMClient()
    messages = [{"role": "user", "content": "test"}]

    # Test max_completion_tokens
    client.send(messages, model="gpt-4", max_completion_tokens=100)
    args = mock_completion.call_args[1]
    assert args["max_output_tokens"] == 100

    # Test max_tokens fallback
    client.send(messages, model="gpt-4", max_tokens=50)
    args = mock_completion.call_args[1]
    assert args["max_output_tokens"] == 50


@patch("litellm.completion")
def test_send_with_dict_response(mock_completion):
    """Test sending messages with dictionary-style response."""
    from src.llm.clients.litellm_client import LiteLLMClient

    mock_response = create_mock_response(response_type="dict")
    mock_completion.return_value = mock_response

    client = LiteLLMClient()
    messages = [{"role": "user", "content": "test"}]
    response = client.send(messages, model="gpt-4")

    assert response["id"] == "test-id"
    assert response["content"] == "test content"
    assert response["finish_reason"] == "stop"


@patch("litellm.completion")
def test_send_error_handling(mock_completion):
    """Test error handling in send method."""
    from src.llm.clients.litellm_client import LiteLLMClient

    # Test no choices error
    mock_response = MagicMock()
    mock_response.choices = []
    mock_completion.return_value = mock_response

    client = LiteLLMClient()
    messages = [{"role": "user", "content": "test"}]

    with pytest.raises(RuntimeError, match="liteLLM returned no choices"):
        client.send(messages, model="gpt-4")

    # Test API error
    mock_completion.side_effect = ValueError("API Error")
    with pytest.raises(ValueError, match="API Error"):
        client.send(messages, model="gpt-4")


@patch("litellm.completion")
def test_send_usage_metrics_recording(mock_completion):
    """Test that usage metrics are properly recorded."""
    from src.llm.clients.litellm_client import LiteLLMClient
    
    mock_response = create_mock_response(
        prompt_tokens=50,
        completion_tokens=30
    )
    mock_completion.return_value = mock_response

    with patch("src.llm.clients.litellm_client.record_usage_metrics") as mock_metrics:
        client = LiteLLMClient()
        messages = [{"role": "user", "content": "test"}]
        client.send(messages, model="gpt-4")

        mock_metrics.assert_called_once()
        args = mock_metrics.call_args[1]
        assert args["model"] == "gpt-4"
        assert args["prompt_tokens"] == 50
        assert args["completion_tokens"] == 30
        assert isinstance(args["duration"], (int, float))
        assert args["attempts"] == 1


@patch("litellm.completion")
def test_send_with_missing_usage_info(mock_completion):
    """Test handling of missing usage information."""
    from src.llm.clients.litellm_client import LiteLLMClient

    # Create response without usage info
    mock_response = create_mock_response()
    mock_response.usage = None
    mock_completion.return_value = mock_response

    with patch("src.llm.clients.litellm_client.record_usage_metrics") as mock_metrics:
        client = LiteLLMClient()
        messages = [{"role": "user", "content": "test"}]
        client.send(messages, model="gpt-4")

        mock_metrics.assert_called_once()
        args = mock_metrics.call_args[1]
        assert args["prompt_tokens"] is None
        assert args["completion_tokens"] is None