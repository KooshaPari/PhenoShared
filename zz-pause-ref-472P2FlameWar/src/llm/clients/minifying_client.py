from __future__ import annotations

from typing import Any, Dict, List, Optional
import logging

from .base import LLMClient, LLMResponse
from ...utils.json_minify import (
    minify_for_prompt,
    extract_and_prettify_json,
    estimate_token_savings,
)

logger = logging.getLogger(__name__)


class MinifyingLLMClient(LLMClient):
    """
    Wrapper around any LLM client that applies minification to prompts.
    
    Automatically:
    - Minifies messages before sending to LLM (saves tokens)
    - Extracts and prettifies JSON from responses (for human readability)
    - Logs token savings metrics
    
    Usage:
        base_client = GroqClient(api_key="...")
        client = MinifyingLLMClient(base_client, enable_minify=True)
        response = client.send(messages, model="llama-3.3-70b-versatile")
    """
    
    def __init__(
        self, 
        base_client: LLMClient, 
        enable_minify: bool = True,
        enable_prettify: bool = True,
        log_savings: bool = True
    ):
        """
        Initialize minifying wrapper.
        
        Args:
            base_client: The underlying LLM client to wrap
            enable_minify: Whether to minify outgoing messages (default: True)
            enable_prettify: Whether to prettify JSON responses (default: True)
            log_savings: Whether to log token savings metrics (default: True)
        """
        self.base_client = base_client
        self.enable_minify = enable_minify
        self.enable_prettify = enable_prettify
        self.log_savings = log_savings
    
    def available(self) -> bool:
        """Delegate availability check to base client."""
        return self.base_client.available()
    
    def send(self, messages: List[Dict[str, str]], model: str, **params: Any) -> LLMResponse:
        """
        Send messages with automatic minification and response prettification.
        
        Args:
            messages: Chat messages to send
            model: Model identifier
            **params: Additional parameters for the LLM call
            
        Returns:
            LLM response with prettified JSON content (if applicable)
        """
        original_messages = messages
        minified_messages = messages
        
        # Minify messages if enabled
        if self.enable_minify:
            minified_messages = self._minify_messages(messages)
            
            # Log savings if enabled
            if self.log_savings:
                self._log_token_savings(original_messages, minified_messages)
        
        # Send to base client
        response = self.base_client.send(minified_messages, model, **params)
        
        # Prettify response if enabled and JSON was requested
        if self.enable_prettify and params.get("json", False):
            response = self._prettify_response(response)
        
        return response
    
    def _minify_messages(self, messages: List[Dict[str, str]]) -> List[Dict[str, str]]:
        """
        Minify each message in the list.
        
        System and user messages are minified. Assistant messages (few-shots)
        are left mostly intact to preserve response format examples.
        """
        minified = []
        
        for msg in messages:
            role = msg.get("role", "user")
            content = msg.get("content", "")
            
            if role in ("system", "user"):
                # Minify system and user prompts aggressively
                minified_content = minify_for_prompt(content)
                minified.append({"role": role, "content": minified_content})
            else:
                # Keep assistant messages mostly intact (they're examples)
                # But still compact unnecessary whitespace
                minified.append({"role": role, "content": content.strip()})
        
        return minified
    
    def _prettify_response(self, response: LLMResponse) -> LLMResponse:
        """
        Extract and prettify JSON from response content.
        
        Handles various response formats and returns prettified version
        for human consumption.
        """
        content = response.get("content")
        if not content:
            # Try to derive content from OpenAI-compatible shape (choices[0].message.content)
            try:
                choices = response.get("choices")
                if isinstance(choices, list) and choices:
                    first = choices[0] or {}
                    msg = first.get("message") or {}
                    derived = msg.get("content") or first.get("text") or ""
                    if isinstance(derived, str) and derived.strip():
                        content = derived
                        response["content"] = derived
            except Exception:
                content = None
        if not content:
            return response
        
        try:
            prettified, parsed = extract_and_prettify_json(content)
            
            # If we successfully extracted and parsed JSON, use prettified version
            if parsed is not None:
                response["content"] = prettified
                # Optionally store parsed JSON for easy access
                response["parsed_json"] = parsed
            
        except Exception as e:
            logger.debug("Failed to prettify response: %s", e)
            # Return original response on failure
        
        return response
    
    def _log_token_savings(
        self, 
        original: List[Dict[str, str]], 
        minified: List[Dict[str, str]]
    ) -> None:
        """
        Log estimated token savings from minification.
        """
        try:
            # Concatenate all content for comparison
            original_text = "\n".join(m.get("content", "") for m in original)
            minified_text = "\n".join(m.get("content", "") for m in minified)
            
            savings = estimate_token_savings(original_text, minified_text)
            
            if savings["char_savings"] > 0:
                logger.info(
                    "Minification savings: %d chars (%.1f%%), est. %d tokens",
                    savings["char_savings"],
                    savings["savings_percentage"],
                    savings["estimated_token_savings"]
                )
        except Exception as e:
            logger.debug("Failed to calculate token savings: %s", e)


def create_minifying_client(
    base_client: LLMClient,
    enabled: Optional[bool] = None,
    log_savings: bool = True
) -> LLMClient:
    """
    Factory function to create a minifying client with smart defaults.
    
    Args:
        base_client: The base LLM client to wrap
        enabled: Whether to enable minification (None = check env var)
        log_savings: Whether to log token savings
        
    Returns:
        MinifyingLLMClient if enabled, otherwise the original client
        
    Example:
        >>> from src.llm.clients.openai_compatible import GroqClient
        >>> base = GroqClient(api_key="...")
        >>> client = create_minifying_client(base)
    """
    import os
    
    # Check environment variable if not explicitly set
    if enabled is None:
        enabled = os.getenv("ENABLE_LLM_MINIFICATION", "true").lower() in ("1", "true", "yes")
    
    if enabled:
        return MinifyingLLMClient(
            base_client, 
            enable_minify=True, 
            enable_prettify=True,
            log_savings=log_savings
        )
    
    return base_client
