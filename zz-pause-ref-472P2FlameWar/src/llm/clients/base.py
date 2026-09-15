from __future__ import annotations
from abc import ABC, abstractmethod
from typing import Any, Dict, List


class LLMResponse(Dict[str, Any]):
    """Typed alias for chat completion responses."""
    pass


class BaseLLMClient(ABC):
    """Abstract base class for concrete LLM transport clients."""

    @abstractmethod
    def send(self, messages: List[Dict[str, str]], model: str, **params: Any) -> LLMResponse:
        """Send a chat-completion style request."""

    def available(self) -> bool:
        return False


# Backwards-compatible alias exported historically as LLMClient
LLMClient = BaseLLMClient

__all__ = ["BaseLLMClient", "LLMClient", "LLMResponse"]
