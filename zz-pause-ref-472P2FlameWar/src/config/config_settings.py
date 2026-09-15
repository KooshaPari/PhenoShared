"""Configuration settings for Flame War Mediation System."""

from __future__ import annotations

from pathlib import Path
from typing import Literal, Any
import json as _json

try:
    # Load env from both config/.env and project root .env before settings parsing
    from dotenv import load_dotenv as _load_dotenv
    _BASE_DIR = Path(__file__).resolve().parents[2]
    _load_dotenv(_BASE_DIR / "config" / ".env")
    _load_dotenv(_BASE_DIR / ".env", override=True)
except Exception:
    # dotenv is optional; ignore if unavailable
    pass

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict





class ConfigSettings(BaseSettings):
    """Non-sensitive application configuration settings."""
    
    model_config = SettingsConfigDict(
        env_file=str((_BASE_DIR / "config" / ".env") if "_BASE_DIR" in globals() else "config/.env"),
        env_file_encoding="utf-8",
        env_nested_delimiter="__",
        extra="ignore",
        case_sensitive=False,
    )

    # === LLM Provider Settings ===
    llm_provider: str = Field(
        default="cerebras", 
        description="Primary provider (cerebras, groq, openrouter, litellm)"
    )

    # Provider Models (no keys)

    groq_model: str = Field(default="llama-3.3-70b-versatile", description="Groq model name")
    groq_base_url: str = Field(default="https://api.groq.com/openai/v1", description="Groq base URL")

    cerebras_model: str = Field(default="llama-3.3-70b", description="Cerebras model name")
    cerebras_base_url: str = Field(default="https://api.cerebras.ai/v1", description="Cerebras base URL")

    openrouter_model: str = Field(
        default="anthropic/claude-3.5-sonnet", 
        description="OpenRouter model name"
    )
    openrouter_base_url: str = Field(
        default="https://openrouter.ai/api/v1", 
        description="OpenRouter base URL"
    )
    openrouter_site_url: str | None = Field(default=None, description="OpenRouter site URL")
    openrouter_app_name: str | None = Field(default=None, description="OpenRouter app name")

    # LiteLLM Configuration
    litellm_model: str | None = Field(default=None, description="LiteLLM model identifier")
    litellm_adapter_options: dict[str, Any] | None = Field(
        default=None, description="LiteLLM adapter options"
    )

    # === Cache & Router Controls ===
    llm_cache_enabled: bool = Field(default=True, description="Enable LLM response caching")
    llm_cache_ttl_seconds: int = Field(
        default=900, description="Cache TTL in seconds (15 minutes)"
    )
    llm_cache_max_items: int = Field(default=512, description="Maximum cache entries")
    llm_router_use_litellm: bool = Field(
        default=False, description="Use LiteLLM for provider routing"
    )
    llm_provider_priority: list[str] | None = Field(
        default=None, description="Provider priority order (CSV string or list)"
    )
    llm_model_provider_overrides: dict[str, str] | None = Field(
        default=None, description="Override provider for specific models"
    )

    # === Pipeline Configuration ===
    pipeline_history_db_path: Path = Field(
        default=Path("data/pipeline_history.db"), 
        description="Path to pipeline history database"
    )

    @field_validator("llm_provider_priority", mode="before")
    @classmethod
    def parse_provider_priority(cls, v: Any) -> list[str] | None:
        """Parse provider priority from CSV string or list."""
        if v is None:
            return None
        if isinstance(v, str):
            return [s.strip() for s in v.split(",") if s.strip()]
        if isinstance(v, list):
            return v
        raise ValueError("Provider priority must be a string or list")

    @field_validator("byzantine_ensemble_providers", mode="before")
    @classmethod
    def parse_byzantine_providers(cls, v: Any) -> list[str] | None:
        """Parse BYZANTINE_ENSEMBLE_PROVIDERS from JSON array, CSV string, or list."""
        if v is None:
            return None
        if isinstance(v, list):
            return v
        if isinstance(v, str):
            s = v.strip()
            if not s:
                return None
            if s.startswith("["):
                try:
                    arr = _json.loads(s)
                    if isinstance(arr, list):
                        return [str(x).strip() for x in arr if str(x).strip()]
                except Exception:
                    pass
            return [p.strip() for p in s.split(",") if p.strip()]
        raise ValueError("BYZANTINE_ENSEMBLE_PROVIDERS must be a string or list")



    # === Detection & Mediation Modes ===
    detector_mode: Literal["heuristic", "llm_if_available"] = Field(
        default="llm_if_available", description="Detection mode"
    )
    mediator_mode: Literal["heuristic", "llm_if_available", "byzantine_ensemble"] = Field(
        default="llm_if_available", description="Mediation mode"
    )
    emotion_mode: Literal["rule", "goemotions", "auto"] = Field(
        default="rule", description="Emotion analysis mode"
    )

    # === Byzantine Ensemble Configuration ===
    byzantine_ensemble_providers: list[str] = Field(
        default_factory=lambda: ["cerebras", "groq"],
        description="Providers for Byzantine ensemble"
    )
    byzantine_ensemble_mode: Literal["majority", "byzantine", "adaptive"] = Field(
        default="adaptive", description="Byzantine ensemble mode"
    )
    byzantine_ensemble_min_agreement: float = Field(
        default=0.6, ge=0.0, le=1.0, description="Minimum agreement threshold"
    )
    byzantine_ensemble_outlier_threshold: float = Field(
        default=2.0, ge=0.0, description="Outlier detection threshold"
    )
    byzantine_ensemble_timeout: float = Field(
        default=10.0, ge=0.0, description="Ensemble timeout in seconds"
    )

    # === Detection Weights & Thresholds ===
    detector_w_llm: float = Field(default=0.3, ge=0.0, le=1.0, description="LLM detection weight")
    detector_w_heur: float = Field(default=0.5, ge=0.0, le=1.0, description="Heuristic detection weight")
    detector_w_tox: float = Field(default=0.2, ge=0.0, le=1.0, description="Toxicity detection weight")
    detector_threshold: float = Field(
        default=0.35, ge=0.0, le=1.0, description="Overall detection threshold"
    )

    # === Guardrail Configuration ===
    detector_min_toxic_comments: int = Field(
        default=3, ge=0, description="Minimum toxic comments for detection"
    )
    detector_toxic_comment_threshold: float = Field(
        default=0.6, ge=0.0, le=1.0, description="Toxicity comment threshold"
    )

    # === HuggingFace Configuration ===
    hf_strict_min_comments_default: bool = Field(
        default=True, description="Default strict minimum comments setting"
    )
    hf_attempts_default: int = Field(default=3, ge=1, description="Default HF attempts")
    hf_scan_cap_default: int = Field(default=20000, ge=1, description="Default HF scan cap")
    hf_dataset_name: str = Field(
        default="fddemarco/pushshift-reddit-comments", 
        description="HF dataset name"
    )

    # === LLM Detection Runtime Controls ===
    detector_llm_max_tokens: int = Field(
        default=12000, ge=1, description="Max tokens for LLM detection"
    )
    detector_llm_retry_on_length: bool = Field(
        default=True, description="Retry on token limit exceeded"
    )
    detector_llm_retry_boost_tokens: int = Field(
        default=2000, ge=0, description="Additional tokens on retry"
    )

    # === Heuristic Configuration ===
    heuristic_targeted_threshold: float = Field(
        default=1.0 / 3.0, ge=0.0, le=1.0, 
        description="Threshold for targeted comment detection"
    )
    heuristic_length_weight: float = Field(
        default=0.05, ge=0.0, description="Length factor weight"
    )
    heuristic_sustained_coeff: float = Field(
        default=0.12, ge=0.0, description="Sustained pairs coefficient"
    )
    heuristic_sustained_cap: float = Field(
        default=0.25, ge=0.0, le=1.0, description="Sustained pairs cap"
    )
    heuristic_targeted_coeff: float = Field(
        default=0.10, ge=0.0, description="Targeted comments coefficient"
    )
    heuristic_targeted_cap: float = Field(
        default=0.30, ge=0.0, le=1.0, description="Targeted comments cap"
    )



    # === Debug Settings ===
    debug_log_prompt_excerpts: bool = Field(
        default=False, description="Log prompt excerpts for debugging"
    )
    debug_enabled: bool = Field(default=False, description="Enable debug mode")
    
    # === Application Settings ===
    app_name: str = Field(default="Flame War Mediation", description="Application name")
    app_version: str = Field(default="0.1.0", description="Application version")
    log_level: str = Field(default="INFO", description="Logging level")
    
    # === Paths ===
    data_dir: Path = Field(default=Path("data"), description="Data directory")
    config_dir: Path = Field(default=Path("config"), description="Configuration directory")
    logs_dir: Path = Field(default=Path("logs"), description="Logs directory")


# Global config settings instance
config_settings = ConfigSettings()
