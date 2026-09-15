"""OpenAI-compatible clients for Cerebras, Groq, and OpenRouter.

These clients implement OpenAI-compatible API directly.
"""
from __future__ import annotations
import os
from typing import Optional, Any, Dict
import httpx
import structlog
from .base import LLMClient

logger = structlog.get_logger(__name__)


class BaseOpenAICompatibleClient(LLMClient):
    """Base client for OpenAI-compatible APIs."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        default_headers: Optional[Dict[str, str]] = None,
        timeout: float = 60.0,
    ):
        self.api_key = api_key
        self.base_url = base_url or "https://api.openai.com/v1"
        self.default_headers = default_headers or {}
        self.timeout = timeout

    def available(self) -> bool:
        """Check if client is available."""
        if not self.api_key:
            return False
        try:
            response = httpx.get(
                f"{self.base_url}/models",
                headers={"Authorization": f"Bearer {self.api_key}", **self.default_headers},
                timeout=5.0,
            )
            return response.status_code == 200
        except Exception:
            return False

    def send(
        self,
        messages: list[dict[str, str]],
        model: str,
        **kwargs,
    ) -> dict[str, Any]:
        """Send a chat completion request."""
        # Normalize kwargs for OpenAI-compatible chat API
        # - Support our boolean 'json' flag by mapping to response_format
        # - Map max_completion_tokens -> max_tokens
        use_json = bool(kwargs.pop("json", False))
        response_format = kwargs.pop("response_format", None)
        max_completion_tokens = kwargs.pop("max_completion_tokens", None)
        if max_completion_tokens is not None and "max_tokens" not in kwargs:
            kwargs["max_tokens"] = max_completion_tokens
        if use_json and response_format is None:
            response_format = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            **self.default_headers,
        }

        data = {
            "model": model,
            "messages": messages,
        }
        if response_format is not None:
            data["response_format"] = response_format
        # Merge remaining kwargs last to allow user overrides but avoid stray 'json' flag
        data.update(kwargs)

        with httpx.Client(timeout=self.timeout) as client:
            response = client.post(
                f"{self.base_url}/chat/completions",
                headers=headers,
                json=data,
            )
            response.raise_for_status()
            return response.json()


class CerebrasClient(BaseOpenAICompatibleClient):
    """OpenAI-compatible client configured for Cerebras Inference."""

    DEFAULT_BASE_URL = "https://api.cerebras.ai/v1"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        **kwargs,
    ):
        # Try to get API key from settings first, then fall back to environment
        try:
            from ...config.secrets_settings import secrets_settings
            key = api_key or secrets_settings.cerebras_api_key
        except Exception:
            key = api_key or os.environ.get("CEREBRAS_API_KEY")
        
        super().__init__(
            api_key=key,
            base_url=base_url or self.DEFAULT_BASE_URL,
            **kwargs,
        )


class GroqClient(BaseOpenAICompatibleClient):
    """OpenAI-compatible client configured for Groq's chat API."""

    DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        **kwargs,
    ):
        # Try to get API key from settings first, then fall back to environment
        try:
            from ...config.secrets_settings import secrets_settings
            key = api_key or secrets_settings.groq_api_key
        except Exception:
            key = api_key or os.environ.get("GROQ_API_KEY")
        
        super().__init__(
            api_key=key,
            base_url=base_url or self.DEFAULT_BASE_URL,
            **kwargs,
        )


class OpenRouterClient(BaseOpenAICompatibleClient):
    """OpenAI-compatible client configured for OpenRouter."""

    DEFAULT_BASE_URL = "https://openrouter.ai/api/v1"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        site_url: Optional[str] = None,
        app_name: Optional[str] = None,
        **kwargs,
    ):
        # Try to get API key from settings first, then fall back to environment
        try:
            from ...config.secrets_settings import secrets_settings
            key = api_key or secrets_settings.openrouter_api_key
        except Exception:
            key = api_key or os.environ.get("OPENROUTER_API_KEY")
        
        headers: dict[str, str] = {}
        if site_url:
            headers["HTTP-Referer"] = site_url
        if app_name:
            headers["X-Title"] = app_name

        super().__init__(
            api_key=key,
            base_url=base_url or self.DEFAULT_BASE_URL,
            default_headers=headers,
            **kwargs,
        )
