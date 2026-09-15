"""Ollama client for local model inference (<20B params)."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import logging
import time
import os
import subprocess

from .base import LLMClient, LLMResponse

logger = logging.getLogger(__name__)

# Optional dependency
try:
    import ollama
    _OLLAMA_AVAILABLE = True
except ImportError:
    _OLLAMA_AVAILABLE = False


class OllamaClient(LLMClient):
    """
    Client for local Ollama models.

    Recommended models (<20B params):
    - phi-4-mini-reasoning (~4B) - Best reasoning SLM
    - qwen3:4b - Multilingual, 119 languages
    - qwen3:8b - Stronger reasoning
    - qwen3:14b - Maximum local capability
    - gemma3:4b - Multimodal
    - gemma3:12b - Stronger multimodal
    - deepseek-r1:7b - Advanced reasoning
    - deepseek-r1:14b - Maximum reasoning
    - smollm2:1.7b - Ultra-efficient
    """

    def __init__(
        self,
        model: str = "qwen3:4b",
        base_url: str = "http://localhost:11434",
        **default_params: Any
    ):
        """
        Initialize Ollama client.

        Args:
            model: Model name (use <20B for local)
            base_url: Ollama server URL
            default_params: Default parameters for requests
        """
        self.model = model
        self.base_url = base_url
        self._defaults = dict(default_params)

        if not _OLLAMA_AVAILABLE:
            logger.warning("ollama-python not installed. Install with: pip install ollama-python")
            self._client = None
        else:
            try:
                # Ensure server is up (optionally auto-start)
                if not ensure_ollama_ready(base_url):
                    logger.warning("Ollama server not ready at %s", base_url)
                    self._client = None
                else:
                    self._client = ollama.Client(host=base_url)
                    # Test connection
                    self._client.list()
                    logger.info("Ollama client initialized: model=%s, url=%s", model, base_url)
            except Exception as e:
                logger.warning("Ollama server not reachable at %s: %s", base_url, e)
                self._client = None

    def available(self) -> bool:
        """Check if Ollama is available."""
        return _OLLAMA_AVAILABLE and self._client is not None

    def send(self, messages: List[Dict[str, str]], model: str, **params: Any) -> LLMResponse:
        """
        Send request to Ollama.

        Args:
            messages: Chat messages
            model: Model name (overrides default)
            **params: Additional parameters

        Returns:
            LLM response
        """
        if not self.available():
            # Attempt late init if allowed
            if ensure_ollama_ready(self.base_url):
                try:
                    self._client = ollama.Client(host=self.base_url)
                except Exception:
                    pass
        if not self.available():
            raise RuntimeError("Ollama not available")

        kwargs = {**self._defaults}
        kwargs.update({k: v for k, v in params.items() if v is not None})

        # Ollama-specific parameter mapping
        if kwargs.pop("json", False):
            kwargs["format"] = "json"

        # Map parameters into Ollama 'options' dict (per ollama-python API)
        max_tokens = kwargs.pop("max_tokens", None) or kwargs.pop("max_completion_tokens", None)
        temperature = kwargs.pop("temperature", None)
        options: Dict[str, Any] = kwargs.pop("options", {}) or {}
        if max_tokens is not None:
            try:
                options["num_predict"] = int(max_tokens)
            except Exception:
                pass
        if temperature is not None:
            try:
                options["temperature"] = float(temperature)
            except Exception:
                pass
        # Determine output format
        json_flag = bool(kwargs.pop("json", False))
        fmt = "json" if json_flag else kwargs.pop("format", None)

        # Use specified model or default
        model_to_use = model if model else self.model
        # Ensure model is present (optionally auto-pull)
        self._ensure_model_present(model_to_use)

        attempts = 0
        start = time.perf_counter()

        try:
            attempts += 1
            if self._client is None:
                raise RuntimeError("Ollama client not initialized")
            # Call chat with a strict whitelist of kwargs to avoid unexpected arguments
            if options and fmt:
                response = self._client.chat(
                    model=model_to_use,
                    messages=messages,
                    stream=False,
                    options=options,
                    format=fmt,
                )
            elif options:
                response = self._client.chat(
                    model=model_to_use,
                    messages=messages,
                    stream=False,
                    options=options,
                )
            elif fmt:
                response = self._client.chat(
                    model=model_to_use,
                    messages=messages,
                    stream=False,
                    format=fmt,
                )
            else:
                response = self._client.chat(
                    model=model_to_use,
                    messages=messages,
                    stream=False,
                )

            duration = time.perf_counter() - start

            # Extract content
            content = response.get('message', {}).get('content', '')

            # Ollama doesn't provide token counts by default
            # Estimate based on content length
            prompt_tokens = sum(len(m.get('content', '').split()) for m in messages)
            completion_tokens = len(content.split())

            logger.info(
                "ollama.chat model=%s attempts=%d duration=%.3fs est_prompt_tokens=%d est_completion_tokens=%d",
                model_to_use, attempts, duration, prompt_tokens, completion_tokens
            )

            return LLMResponse(
                id=f"ollama-{model_to_use}",
                content=content or "",
                finish_reason="stop"
            )

        except Exception as e:
            duration = time.perf_counter() - start
            logger.error("Ollama request failed: model=%s duration=%.3fs error=%s",
                        model_to_use, duration, e)
            raise

    def _ensure_model_present(self, model_name: str) -> None:
        """Ensure the specified model is available; optionally auto-pull."""
        try:
            if self._client is None:
                return
            need_pull = True
            try:
                listing = self._client.list()
                names: list[str] = []
                if hasattr(listing, "models"):
                    names = [m.model for m in listing.models]
                elif isinstance(listing, dict):
                    names = [m.get("name") for m in listing.get("models", [])]
                if any(n == model_name for n in names):
                    need_pull = False
            except Exception:
                # Could not list; attempt pull if allowed
                pass
            if need_pull and os.environ.get("OLLAMA_AUTO_PULL", "").strip().lower() in ("1", "true", "yes"):
                logger.info("Pulling missing Ollama model: %s", model_name)
                try:
                    # Prefer client.pull to respect base_url
                    self._client.pull(model=model_name, stream=False)  # type: ignore[attr-defined]
                except Exception:
                    # Fallback to module-level pull
                    ollama.pull(model=model_name, stream=False)  # type: ignore[arg-type]
        except Exception as e:
            logger.warning("Auto-pull skipped for %s: %s", model_name, e)


def is_ollama_available() -> bool:
    """Check if Ollama is available."""
    if not _OLLAMA_AVAILABLE:
        return False

    try:
        host = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
        client = ollama.Client(host=host)
        client.list()
        return True
    except Exception:
        # Attempt auto-start if allowed
        return ensure_ollama_ready(os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434"))


def ensure_ollama_ready(base_url: Optional[str] = None) -> bool:
    """Ensure the Ollama server is running; optionally auto-start."""
    if not _OLLAMA_AVAILABLE:
        return False
    host = base_url or os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
    # Quick probe
    try:
        c = ollama.Client(host=host)
        c.list()
        return True
    except Exception:
        pass
    # Auto-start if enabled
    if os.environ.get("OLLAMA_AUTO_START", "").strip().lower() not in ("1", "true", "yes"):
        return False
    try:
        logger.info("Auto-starting Ollama server...")
        # Launch 'ollama serve' detached
        creationflags = 0
        # On Windows, CREATE_NO_WINDOW = 0x08000000, but it's optional; avoid requiring pywin32
        try:
            if os.name == "nt":
                creationflags = 0x08000000  # CREATE_NO_WINDOW
        except Exception:
            creationflags = 0
        subprocess.Popen(
            ["ollama", "serve"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags
        )
        # Wait until responsive or timeout
        timeout_s = int(os.environ.get("OLLAMA_START_TIMEOUT", "25"))
        deadline = time.time() + max(5, timeout_s)
        while time.time() < deadline:
            try:
                c = ollama.Client(host=host)
                c.list()
                logger.info("Ollama server is ready at %s", host)
                return True
            except Exception:
                time.sleep(0.25)
        logger.warning("Timed out waiting for Ollama server to start at %s", host)
    except Exception as e:
        logger.warning("Failed to auto-start Ollama: %s", e)
    return False


def list_ollama_models() -> List[str]:
    """List available Ollama models."""
    if not _OLLAMA_AVAILABLE:
        return []

    try:
        client = ollama.Client()
        response = client.list()
        # Handle different response formats
        if hasattr(response, 'models'):
            return [m.model for m in response.models]
        elif isinstance(response, dict):
            return [m['name'] for m in response.get('models', [])]
        else:
            return []
    except Exception as e:
        logger.error("Failed to list Ollama models: %s", e)
        return []
