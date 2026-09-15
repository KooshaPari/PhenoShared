from __future__ import annotations

from typing import Any, Dict, List, Optional
import logging
import time
import os

from .base import LLMClient, LLMResponse

logger = logging.getLogger(__name__)


def record_usage_metrics(*args: Any, **kwargs: Any) -> None:
    """Dummy function for compatibility."""
    pass


class LiteLLMClient(LLMClient):
    """Adapter that delegates to LiteLLM for provider-agnostic access."""

    def __init__(self, **default_params: Any) -> None:
        try:
            import litellm
        except Exception as exc:  # pragma: no cover - import guard
            raise RuntimeError("liteLLM is not installed") from exc

        self._litellm = litellm
        self._defaults = dict(default_params)

        # Load router configuration if exists
        router_path = os.path.join("config", "litellm_router.yaml")
        if os.path.exists(router_path):
            try:
                from litellm import Router
                import yaml

                def _resolve_env_refs(obj: Any) -> Any:
                    # Recursively replace os.env strings w/ env values.
                    if isinstance(obj, dict):
                        return {k: _resolve_env_refs(v) for k, v in obj.items()}
                    if isinstance(obj, list):
                        return [_resolve_env_refs(v) for v in obj]
                    if isinstance(obj, str) and obj.startswith("os.environ/"):
                        key = obj.split("/", 1)[1].strip()
                        return os.environ.get(key, "")
                    return obj

                with open(router_path, 'r', encoding='utf-8') as f:
                    data = yaml.safe_load(f)

                router = None
                if isinstance(data, dict) and "model_list" in data:
                    ml_raw = data.get("model_list") or []
                    ml = _resolve_env_refs(ml_raw)
                    # Some configs include non-list types, gaurd.
                    if not isinstance(ml, list):
                        raise ValueError("router config 'model_list' must be a list")
                    try:
                        router = Router(model_list=ml)
                    except TypeError:
                        rs = data.get("router_settings") or {}
                        if isinstance(rs, dict):
                            router = Router(model_list=ml, **rs)
                        else:
                            router = Router(model_list=ml)
                elif isinstance(data, list):
                    ml = _resolve_env_refs(data)
                    router = Router(model_list=ml)
                else:
                    # Pass config directly.
                    try:
                        router = Router(router_config_path=router_path)
                    except Exception:
                        raise ValueError("Unsupported router config format")

                self._router = router
                logger.info("LiteLLM router loaded (%s entries) from %s", len(getattr(self._router, "model_list", []) or []), router_path)
            except Exception as e:
                logger.info("LiteLLM router unavailable: %s", e)
                self._router = None
        else:
            self._router = None

        # Suppress verbose logging
        if hasattr(self._litellm, "set_verbose"):
            try:
                self._litellm.set_verbose = False  # Set attribute instead of calling
            except Exception:
                pass
        if hasattr(self._litellm, "_logging_handlers"):
            try:
                self._litellm._logging_handlers = []
            except Exception:
                pass
        for name in ("LiteLLM", "litellm", "LiteLLM Router", "LiteLLM Router Utils"):
            logging.getLogger(name).setLevel(logging.WARNING)

    def available(self) -> bool:
        return self._litellm is not None

    def send(self, messages: List[Dict[str, str]], model: str, **params: Any) -> LLMResponse:
        kwargs: Dict[str, Any] = {**self._defaults}
        kwargs.update({k: v for k, v in params.items() if v is not None})
        kwargs["model"] = model
        kwargs["messages"] = messages

        if kwargs.pop("json", False):
            kwargs["response_format"] = {"type": "json_object"}

        # Normalise token parameters for LiteLLM (use OpenAI-style max_tokens)
        max_completion_tokens = kwargs.pop("max_completion_tokens", None)
        max_tokens = kwargs.pop("max_tokens", None)
        if max_completion_tokens is not None and max_tokens is None:
            kwargs["max_tokens"] = max_completion_tokens
        elif max_tokens is not None:
            kwargs["max_tokens"] = max_tokens

        attempts = 0
        start = time.perf_counter()
        # Pre-call log (mirror other clients)
        try:
            logger.info(
                "LLM call start provider=%s alias=%s json=%s",
                "litellm/router" if self._router else "litellm",
                str(model),
                bool(kwargs.get("response_format")) and (kwargs.get("response_format") or {}).get("type") == "json_object",
            )
        except Exception:
            pass
        try:
            attempts += 1
            # Use router if available for smart routing
            if self._router:
                resp = self._router.completion(**kwargs)
            else:
                resp = self._litellm.completion(**kwargs)
        except Exception:  # pragma: no cover - bubble to caller
            raise

        duration = time.perf_counter() - start

        usage = getattr(resp, "usage", None)
        if usage is None and isinstance(resp, dict):  # fallback when dict-like
            usage = resp.get("usage")  # type: ignore[arg-type]

        prompt_tokens: Optional[int] = None
        completion_tokens: Optional[int] = None
        if usage is not None:
            try:
                prompt_tokens = int(
                    getattr(usage, "prompt_tokens", 0)
                    or (usage.get("prompt_tokens", 0) if isinstance(usage, dict) else 0)
                )
                completion_tokens = int(
                    getattr(usage, "completion_tokens", 0)
                    or (usage.get("completion_tokens", 0) if isinstance(usage, dict) else 0)
                )
            except Exception:
                pass

        choices = getattr(resp, "choices", None)
        if choices is None and isinstance(resp, dict):
            # Explicitly handle dict access
            if "choices" in resp:
                choices = resp["choices"]
            else:
                choices = []
        if not choices:
            raise RuntimeError("liteLLM returned no choices")
        choice0 = choices[0]
        content = getattr(choice0, "message", None)
        if content is None and isinstance(choice0, dict):
            content = choice0.get("message")
        finish_reason = getattr(choice0, "finish_reason", None)
        if finish_reason is None and isinstance(choice0, dict):
            finish_reason = choice0.get("finish_reason")

        message_content = None
        if content is not None:
            message_content = getattr(content, "content", None)
            if message_content is None and isinstance(content, dict):
                message_content = content.get("content")

        logger.debug(
            "litellm.chat.completions model=%s attempts=%d duration=%.3fs prompt_tokens=%s completion_tokens=%s finish_reason=%s",
            model,
            attempts or 1,
            duration,
            prompt_tokens if prompt_tokens is not None else "n/a",
            completion_tokens if completion_tokens is not None else "n/a",
            finish_reason or "n/a",
        )

        record_usage_metrics(
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            duration=duration,
            attempts=attempts,
        )

        resp_id = getattr(resp, "id", None)
        if resp_id is None and isinstance(resp, dict):
            # Explicitly handle dict access
            if "id" in resp:
                resp_id = resp["id"]
            else:
                resp_id = "litellm-response"

        # Try to expose resolved model if present on the response
        resolved_model = None
        try:
            resolved_model = getattr(resp, "model", None)
            if resolved_model is None and isinstance(resp, dict):
                resolved_model = resp.get("model")
        except Exception:
            resolved_model = None

        try:
            logger.info(
                "LLM call ok provider=%s alias=%s resolved_model=%s duration=%.3fs",
                "litellm/router" if self._router else "litellm",
                str(model),
                str(resolved_model) if resolved_model else str(model),
                duration,
            )
        except Exception:
            pass

        return LLMResponse(
            id=resp_id or "litellm-response",
            content=message_content or "",
            finish_reason=finish_reason or "stop"
        )
