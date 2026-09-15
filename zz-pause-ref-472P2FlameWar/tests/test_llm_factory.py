from src.llm.clients import factory
from src.config.config_settings import config_settings as settings


def test_factory_caches_clients(monkeypatch):
    monkeypatch.setattr(settings, "LLM_PROVIDER", "groq")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "sk-test")
    factory.clear_cached_client()

    client1 = factory.get_llm_client()
    client2 = factory.get_llm_client()

    assert client1 is client2
    assert client1.available() is True


def test_provider_has_credentials_variants(monkeypatch):
    monkeypatch.setattr(settings, "OPENROUTER_API_KEY", "")
    monkeypatch.setattr(settings, "GROQ_API_KEY", "sk-groq")
    monkeypatch.setattr(settings, "CEREBRAS_API_KEY", None)

    monkeypatch.setattr(settings, "LLM_PROVIDER", "groq")
    assert factory.provider_has_credentials() is True

    monkeypatch.setattr(settings, "LLM_PROVIDER", "openrouter")
    assert factory.provider_has_credentials() is False

    monkeypatch.setattr(settings, "LLM_PROVIDER", "groq")
    assert factory.provider_has_credentials() is True

    monkeypatch.setattr(settings, "LLM_PROVIDER", "cerebras")
    assert factory.provider_has_credentials() is False

    monkeypatch.setattr(settings, "LLM_PROVIDER", "litellm")
    assert factory.provider_has_credentials() is True
