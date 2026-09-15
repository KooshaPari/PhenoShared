"""Tests for provider fallback functionality."""
from src.llm.clients import factory
from src.utils.metrics import metrics


def test_provider_fallback_records_switch(monkeypatch):
    """Test that provider fallback is recorded in metrics."""
    metrics.reset()

    call_count = {"count": 0}

    def fake_get_client(provider):
        """Mock client that fails on first provider, succeeds on second."""
        class FakeClient:
            def __init__(self, provider_name):
                self.provider = provider_name

            def available(self):
                return True

            def send(self, messages, model, **kwargs):
                call_count["count"] += 1
                if self.provider == "openai" and call_count["count"] == 1:
                    raise Exception("rate limit exceeded - 429")
                return {"content": "success"}

        return FakeClient(provider)

    def fake_has_creds(provider=None):
        return provider in ["openai", "groq"]

    def fake_get_model(provider=None):
        return "test-model"

    monkeypatch.setattr(factory, "get_llm_client", fake_get_client)
    monkeypatch.setattr(factory, "provider_has_credentials", fake_has_creds)
    monkeypatch.setattr(factory, "get_active_model_name", fake_get_model)

    # This should trigger fallback from openai to groq
    resp, meta = factory.send_with_fallback(
        messages=[{"role": "user", "content": "test"}],
        preferred_provider="openai",
        allow_fallback=True
    )

    assert resp["content"] == "success"
    assert meta["provider"] in ["groq", "cerebras", "litellm"]  # Fallback provider

    # Check metrics recorded the fallback
    snap = metrics.snapshot()
    fb = snap.get("provider_fallback", {})
    assert fb.get("total_fallbacks", 0) >= 1
    last_switch = fb.get("last_switch")
    assert last_switch is not None
    assert last_switch["from"] == "openai"
    assert last_switch["reason"] in ["rate_limit", "error"]


def test_provider_fallback_no_switch_on_success(monkeypatch):
    """Test that no fallback is recorded when first provider succeeds."""
    metrics.reset()

    def fake_get_client(provider):
        class FakeClient:
            def available(self):
                return True

            def send(self, messages, model, **kwargs):
                return {"content": "success"}

        return FakeClient()

    def fake_has_creds(provider=None):
        return True

    def fake_get_model(provider=None):
        return "test-model"

    monkeypatch.setattr(factory, "get_llm_client", fake_get_client)
    monkeypatch.setattr(factory, "provider_has_credentials", fake_has_creds)
    monkeypatch.setattr(factory, "get_active_model_name", fake_get_model)

    # Clear any existing cooldowns
    factory._provider_cooldowns.clear()

    resp, meta = factory.send_with_fallback(
        messages=[{"role": "user", "content": "test"}],
        preferred_provider="openai",
        allow_fallback=True
    )

    assert resp["content"] == "success"
    # Will use first available provider in priority order
    assert meta["provider"] in ["groq", "openai", "openrouter"]

    # No fallback should be recorded (first provider succeeded)
    snap = metrics.snapshot()
    fb = snap.get("provider_fallback", {})
    assert fb.get("total_fallbacks", 0) == 0


def test_metrics_provider_stats():
    """Test that metrics track per-provider stats correctly."""
    metrics.reset()

    metrics.record_provider_fallback("openai", "groq", "rate_limit")
    metrics.record_provider_fallback("openai", "cerebras", "error")
    metrics.record_provider_fallback("groq", "cerebras", "rate_limit")

    snap = metrics.snapshot()
    fb = snap["provider_fallback"]

    assert fb["total_fallbacks"] == 3

    pp = fb["per_provider"]
    assert pp["openai"]["failed"] == 2
    assert pp["groq"]["used"] == 1
    assert pp["groq"]["failed"] == 1
    assert pp["cerebras"]["used"] == 2
