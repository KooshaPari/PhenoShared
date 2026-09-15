from __future__ import annotations

from collections import OrderedDict
from copy import deepcopy
from functools import lru_cache
from typing import Any, Optional, Tuple
import logging
import time
import threading
import hashlib
import json

from ...config.settings import settings
from ...config.secrets_settings import secrets_settings
from .base import LLMClient
from .openai_compatible import OpenRouterClient, GroqClient, CerebrasClient
from .litellm_client import LiteLLMClient
from .ollama_client import OllamaClient
from .minifying_client import create_minifying_client

logger = logging.getLogger(__name__)

try:
    from ...utils.metrics import metrics
except Exception:
    metrics = None

# Provider cooldown tracking (thread-safe)
_provider_cooldowns: dict[str, float] = {}
_cooldown_lock = threading.Lock()

# Prompt cache (thread-safe ordered dict for simple LRU semantics)
_prompt_cache: "OrderedDict[str, Tuple[float, dict[str, Any], dict[str, Any]]]" = OrderedDict()
_prompt_cache_lock = threading.Lock()


_MODEL_ATTR_BY_PROVIDER = {
    # Map to ConfigSettings field names (lowercase)
    'openrouter': 'openrouter_model',
    'groq': 'groq_model',
    'cerebras': 'cerebras_model',
    'litellm': 'litellm_model',
    'ollama': 'ollama_model',  # optional/nonexistent; callers often pass explicit model
}


# Updated Oct 2025: Prioritize free models (Cerebras, Groq, OpenRouter) before paid
_FALLBACK_PRIORITY = ['ollama', 'cerebras', 'groq', 'openrouter', 'litellm']
_RATE_LIMIT_MARKERS = (
    'rate limit',
    '429',
    'too many requests',
    'quota',
    'capacity',
    'overloaded',
    'unavailable',
    'timeout',
)


def _normalise_provider(name: Optional[str]) -> str:
    if not name:
        return "cerebras"
    return name.strip().lower()



def get_active_model_name(provider: Optional[str] = None) -> str:
    name = _normalise_provider(provider or settings.llm_provider)
    # Special-case Ollama: never fall back to Cerebras model; prefer explicit env
    if name == "ollama":
        try:
            import os as _os
            # Prefer ConfigSettings if present, otherwise env vars
            candidate = getattr(settings, "ollama_model", None) or _os.environ.get("OLLAMA_MODEL") or _os.environ.get("OLLAMA_MEDIATION_MODEL")
            if isinstance(candidate, str) and candidate.strip():
                return candidate.strip()
        except Exception:
            pass
        return "qwen3:4b"
    attr = _MODEL_ATTR_BY_PROVIDER.get(name, 'cerebras_model')
    candidate = getattr(settings, attr, None)
    if isinstance(candidate, str) and candidate.strip():
        return candidate.strip()
    fallback = getattr(settings, 'cerebras_model', '')
    if isinstance(fallback, str) and fallback.strip():
        return fallback.strip()
    return 'llama-3.3-70b'


def _provider_priority(primary: Optional[str] = None, *, model_hint: Optional[str] = None) -> list[str]:
    overrides = getattr(settings, "llm_model_provider_overrides", {}) or {}
    primary_candidate = primary or settings.llm_provider
    if model_hint and overrides.get(model_hint):
        primary_candidate = overrides[model_hint]

    primary_norm = _normalise_provider(primary_candidate)
    # Respect explicit primary; only force LiteLLM when not explicitly provided
    if primary is None and getattr(settings, "llm_router_use_litellm", False) and primary_norm != "litellm":
        primary_norm = "litellm"

    order: list[str] = [primary_norm]

    configured_priority = getattr(settings, "llm_provider_priority", None)
    fallback_source = configured_priority if configured_priority else _FALLBACK_PRIORITY

    # Ensure override providers are available
    for provider in overrides.values():
        norm = _normalise_provider(provider)
        if norm not in order:
            order.append(norm)

    for provider in fallback_source:
        norm = _normalise_provider(provider)
        if norm not in order:
            order.append(norm)
    return order


def _set_provider_cooldown(provider: str, duration_seconds: float) -> None:
    """Set a cooldown period for a provider after rate limit."""
    with _cooldown_lock:
        _provider_cooldowns[provider] = time.time() + duration_seconds
        logger.info("Provider %s on cooldown for %.1fs", provider, duration_seconds)


def _is_provider_on_cooldown(provider: str) -> bool:
    """Check if provider is currently in cooldown period."""
    with _cooldown_lock:
        cooldown_until = _provider_cooldowns.get(provider, 0)
        if cooldown_until > time.time():
            cooldown_until - time.time()
            return True
        return False


def _provider_is_available(provider: str) -> bool:
    # Check cooldown first
    if _is_provider_on_cooldown(provider):
        return False
    if provider != 'litellm' and not provider_has_credentials(provider):
        return False
    try:
        client = get_llm_client(provider)
        return client.available()
    except Exception:  # pragma: no cover - import/config errors
        return False


def _should_try_fallback(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(marker in msg for marker in _RATE_LIMIT_MARKERS)


def _cache_enabled() -> bool:
    if not getattr(settings, "llm_cache_enabled", False):
        return False
    ttl = getattr(settings, "llm_cache_ttl_seconds", 0)
    return bool(ttl and ttl > 0)


def _normalise_params(params: dict) -> dict[str, Any]:
    simple: dict[str, Any] = {}
    for key, value in params.items():
        if value is None or isinstance(value, (str, int, float, bool)):
            simple[key] = value
        elif isinstance(value, (list, dict)):
            try:
                json.dumps(value)
                simple[key] = value
            except TypeError:
                simple[key] = repr(value)
        else:
            simple[key] = repr(value)
    return simple


def _make_cache_key(provider: str, model: str, messages: list[dict[str, Any]], params: dict[str, Any]) -> str:
    payload = {
        "provider": provider,
        "model": model,
        "messages": messages,
        "params": _normalise_params(params),
    }
    try:
        raw = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    except TypeError:
        raw = json.dumps(json.loads(json.dumps(str(payload), ensure_ascii=False)), ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8", errors="ignore")).hexdigest()


def _cache_lookup(provider: str, model: str, messages: list[dict[str, Any]], params: dict[str, Any]) -> Optional[Tuple[dict[str, Any], dict[str, Any]]]:
    if not _cache_enabled():
        return None
    key = _make_cache_key(provider, model, messages, params)
    ttl = max(0, int(getattr(settings, "llm_cache_ttl_seconds", 0)))
    now = time.time()
    with _prompt_cache_lock:
        entry = _prompt_cache.get(key)
        if not entry:
            return None
        created_at, response, meta = entry
        if ttl and (now - created_at) > ttl:
            _prompt_cache.pop(key, None)
            return None
        # Refresh LRU order
        _prompt_cache.move_to_end(key)
        logger.debug("LLM cache hit provider=%s model=%s key=%s", provider, model, key[:12])
        return deepcopy(response), deepcopy(meta)


def _cache_store(
    provider: str,
    model: str,
    messages: list[dict[str, Any]],
    params: dict[str, Any],
    response: dict[str, Any],
    meta: dict[str, Any],
) -> None:
    if not _cache_enabled():
        return
    key = _make_cache_key(provider, model, messages, params)
    max_items = max(0, int(getattr(settings, "LLM_CACHE_MAX_ITEMS", 0))) or 1
    max_items = max_items if isinstance(max_items, int) else 1
    payload = (time.time(), deepcopy(response), deepcopy(meta))
    with _prompt_cache_lock:
        _prompt_cache[key] = payload
        _prompt_cache.move_to_end(key)
        while len(_prompt_cache) > max_items:
            _prompt_cache.popitem(last=False)
    logger.debug("LLM cache store provider=%s model=%s key=%s", provider, model, key[:12])


def send_with_fallback(
    messages: list[dict[str, str]],
    *,
    preferred_provider: Optional[str] = None,
    allow_fallback: bool = True,
    **params,
):
    """Send a chat request with automatic provider fallback."""
    # Extract common override params that might also be present in **params to avoid
    # passing duplicate keywords to the client layer (e.g., model, provider)
    # - model: explicit model selection for the first/primary provider
    # - provider: maps to preferred_provider
    explicit_model = params.pop("model", None)
    provider_override = params.pop("provider", None)

    last_exc: Optional[Exception] = None
    first = _normalise_provider(preferred_provider or provider_override or settings.llm_provider)
    # Respect explicit preferred_provider; only force LiteLLM when not explicitly set
    if preferred_provider is None and getattr(settings, "llm_router_use_litellm", False) and first != "litellm":
        first = "litellm"
    tried_providers = []

    # Cooldown durations per provider (in seconds)
    cooldown_config = {
        'cerebras': 120.0,  # 2 minutes (very strict limits: 1 req/min)
        'groq': 10.0,      # 10 seconds
        'openrouter': 20.0, # 20 seconds
        'litellm': 15.0,   # 15 seconds
    }

    skipped_preferred = False
    skipped_reason = None

    provider_order = _provider_priority(first)
    for provider in provider_order:
        # Pre-emptively set short cooldown for cerebras before trying
        # This prevents concurrent workers from hammering it simultaneously
        if provider == "cerebras" and not _is_provider_on_cooldown(provider):
            with _cooldown_lock:
                # Check again inside lock to avoid race
                if provider not in _provider_cooldowns or _provider_cooldowns[provider] <= time.time():
                    # Set 2-second "claim" cooldown to serialize cerebras attempts
                    _provider_cooldowns[provider] = time.time() + 2.0

        if not _provider_is_available(provider):
            if _is_provider_on_cooldown(provider):
                logger.info("⏸️  Skipping %s (on cooldown)", provider)
                if provider == first:
                    skipped_preferred = True
                    skipped_reason = "rate_limit"
            continue

        # Skip Cerebras if it's not the preferred provider and we've already tried others
        # This helps avoid cascading rate limits
        if provider == "cerebras" and tried_providers and provider != first:
            logger.debug("Skipping Cerebras fallback to avoid rate limits")
            continue

        model_name = get_active_model_name(provider)
        # If an explicit model override was provided, prefer it for the primary provider
        # (and for Ollama use-cases in particular). This avoids conflicting 'model'
        # kwargs being forwarded to the client while still honoring overrides.
        if isinstance(explicit_model, str) and explicit_model.strip():
            if provider == first or provider == "ollama":
                model_name = explicit_model.strip()
        overrides = getattr(settings, "llm_model_provider_overrides", {}) or {}
        forced_provider = overrides.get(model_name)
        if forced_provider and _normalise_provider(forced_provider) != provider:
            logger.debug(
                "Skipping provider %s for model %s due to override (%s)",
                provider,
                model_name,
                forced_provider,
            )
            continue
        # If using LiteLLM, ensure model is provider-prefixed for the underlying backend
        if provider == "litellm" and isinstance(model_name, str) and "/" not in model_name:
            try:
                # Heuristic: infer underlying provider by matching configured model names
                inferred_provider: str | None = None
                try:
                    if model_name == getattr(settings, "cerebras_model", None):
                        inferred_provider = "cerebras"
                    elif model_name == getattr(settings, "groq_model", None):
                        inferred_provider = "groq"
                    elif model_name == getattr(settings, "openrouter_model", None):
                        inferred_provider = "openrouter"
                except Exception:
                    inferred_provider = None
                # Respect explicit overrides first
                if forced_provider:
                    inferred_provider = _normalise_provider(str(forced_provider))
                if inferred_provider:
                    model_name = f"{inferred_provider}/{model_name}"
                    logger.debug("LiteLLM inferred model -> %s", model_name)
            except Exception:
                # Non-fatal: let LiteLLM surface a helpful error if still invalid
                pass
        cache_hit = _cache_lookup(provider, model_name, messages, params)
        if cache_hit:
            resp_copy, meta_copy = cache_hit
            meta = {**meta_copy, "provider": provider, "model": model_name, "cache": "hit"}
            try:
                logger.info(
                    "LLM call (cache hit) provider=%s model=%s json=%s",
                    provider,
                    model_name,
                    bool(params.get("json", False)),
                )
            except Exception:
                pass
            return resp_copy, meta
        client = get_llm_client(provider)
        try:
            _t0 = time.perf_counter()
            try:
                logger.info(
                    "LLM call start provider=%s model=%s json=%s",
                    provider,
                    model_name,
                    bool(params.get("json", False)),
                )
            except Exception:
                pass
            resp = client.send(messages=messages, model=model_name, **params)
            _dt = time.perf_counter() - _t0
            # Record successful fallback
            if metrics:
                if tried_providers:
                    reason = "rate_limit" if last_exc and _should_try_fallback(last_exc) else "error"
                    try:
                        metrics.record_provider_fallback(tried_providers[-1], provider, reason)
                        logger.info("Provider fallback: %s → %s (reason: %s)", tried_providers[-1], provider, reason)
                    except Exception:
                        pass
                elif skipped_preferred and first != provider:
                    try:
                        metrics.record_provider_fallback(first, provider, skipped_reason or "rate_limit")
                        logger.info("Provider fallback (skipped preferred): %s → %s (reason: %s)", first, provider, skipped_reason or "rate_limit")
                    except Exception:
                        pass
            meta = {"provider": provider, "model": model_name, "cache": "miss"}
            _cache_store(provider, model_name, messages, params, resp, meta)
            try:
                logger.info(
                    "LLM call ok provider=%s model=%s json=%s duration=%.3fs",
                    provider,
                    model_name,
                    bool(params.get("json", False)),
                    _dt,
                )
            except Exception:
                pass
            return resp, meta
        except Exception as exc:  # pragma: no cover - network dependent
            last_exc = exc
            tried_providers.append(provider)

            # Set cooldown for rate-limited providers
            if _should_try_fallback(exc):
                cooldown_duration = cooldown_config.get(provider, 15.0)
                _set_provider_cooldown(provider, cooldown_duration)
                logger.warning("Provider %s rate limited (%s), cooldown for %.0fs",
                             provider, str(exc)[:80], cooldown_duration)

            if not allow_fallback:
                raise
            if provider == first and _should_try_fallback(exc):
                # Brief pause before fallback to avoid hammering APIs
                time.sleep(0.1)
                continue
            if provider != first and _should_try_fallback(exc):
                time.sleep(0.1)
                continue
            raise
    if last_exc:
        raise last_exc
    raise RuntimeError("No LLM provider available")


@lru_cache(maxsize=4)
def get_llm_client(overrides_provider: Optional[str] = None) -> LLMClient:
    provider = _normalise_provider(overrides_provider or settings.llm_provider)

    # Create base client
    base_client: LLMClient
    if provider == "openrouter":
        base_client = OpenRouterClient(
            secrets_settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            site_url=settings.openrouter_site_url,
            app_name=settings.openrouter_app_name,
        )
    elif provider == "groq":
        base_client = GroqClient(secrets_settings.groq_api_key, base_url=settings.groq_base_url)
    elif provider == "cerebras":
        base_client = CerebrasClient(secrets_settings.cerebras_api_key, base_url=settings.cerebras_base_url)
    elif provider == "litellm":
        defaults = {}
        if settings.litellm_adapter_options:
            defaults.update(settings.litellm_adapter_options)
        base_client = LiteLLMClient(**defaults)
    elif provider == "ollama":
        import os as _os
        model = getattr(settings, "ollama_model", None) or _os.environ.get("OLLAMA_MODEL", "qwen3:4b")
        base_url = getattr(settings, "ollama_base_url", None) or _os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
        base_client = OllamaClient(model=model, base_url=base_url)
    else:
        logger.warning("Unknown LLM provider '%s', defaulting to Cerebras", provider)
        base_client = CerebrasClient(secrets_settings.cerebras_api_key, base_url=settings.cerebras_base_url)
    
    # Wrap with minification if enabled
    return create_minifying_client(base_client)


def clear_cached_client() -> None:
    get_llm_client.cache_clear()
    clear_prompt_cache()


def provider_has_credentials(provider: Optional[str] = None) -> bool:
    name = _normalise_provider(provider or settings.llm_provider)
    if name == "openrouter":
        return bool(secrets_settings.openrouter_api_key)
    if name == "groq":
        return bool(secrets_settings.groq_api_key)
    if name == "cerebras":
        return bool(secrets_settings.cerebras_api_key)
    if name == "litellm":
        # LiteLLM can draw credentials from env/provider configs; assume available.
        return True
    if name == "ollama":
        # Ollama is local, check if server is reachable
        from .ollama_client import is_ollama_available
        return is_ollama_available()
    return False


def clear_prompt_cache() -> None:
    with _prompt_cache_lock:
        _prompt_cache.clear()
