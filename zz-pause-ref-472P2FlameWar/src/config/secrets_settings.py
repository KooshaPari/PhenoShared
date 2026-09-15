"""Secrets configuration for Flame War Mediation System."""

from __future__ import annotations


from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class SecretsSettings(BaseSettings):
    """Sensitive application configuration settings (API keys, etc.)."""
    
    model_config = SettingsConfigDict(
        env_file="config/.env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # === API Keys ===
    groq_api_key: str | None = Field(default=None, description="Groq API key")
    cerebras_api_key: str | None = Field(default=None, description="Cerebras API key")
    openrouter_api_key: str | None = Field(default=None, description="OpenRouter API key")

    def has_key_for_provider(self, provider: str) -> bool:
        """Check if we have an API key for the given provider."""
        key_attrs = {
            "groq": "groq_api_key",
            "cerebras": "cerebras_api_key",
            "openrouter": "openrouter_api_key",
        }
        
        if provider not in key_attrs:
            return False
            
        key_value = getattr(self, key_attrs[provider], None)
        return bool(key_value and key_value.strip())

    @property
    def llm_provider_keys(self) -> dict[str, str | None]:
        """Get all LLM provider keys as a dictionary."""
        return {
            "groq": self.groq_api_key,
            "cerebras": self.cerebras_api_key,
            "openrouter": self.openrouter_api_key,
        }


# Global secrets settings instance
secrets_settings = SecretsSettings()
