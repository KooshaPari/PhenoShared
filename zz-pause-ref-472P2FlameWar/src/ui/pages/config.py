"""Configuration page for settings display."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Sequence, Union, get_args, get_origin

import streamlit as st

try:
    import requests
except ImportError:
    requests = None  # type: ignore[type]

from src.config.config_settings import config_settings as runtime_settings
from src.config.secrets_settings import SecretsSettings


def _is_optional(annotation: Any) -> bool:
    return get_origin(annotation) is Union and type(None) in get_args(annotation)


def _normalise(annotation: Any) -> Any:
    if get_origin(annotation) is Union:
        non_none = [arg for arg in get_args(annotation) if arg is not type(None)]
        return non_none[0] if non_none else annotation
    return annotation


def _format_literal(value: Any) -> str:
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, (list, tuple)):
        return ", ".join(str(v) for v in value)
    if isinstance(value, dict):
        return json.dumps(value, ensure_ascii=False, indent=2)
    if value is None:
        return ""
    return str(value)


def _render_field(
    *,
    field_name: str,
    field_info: Any,
    current_value: Any,
    is_override: bool,
) -> Any:
    annotation = _normalise(field_info.annotation)
    label = field_name.replace("_", " ").title()
    if is_override:
        label = f"🔧 {label}"
    help_text = field_info.description or None

    min_value = field_info.ge if getattr(field_info, "ge", None) is not None else None
    max_value = field_info.le if getattr(field_info, "le", None) is not None else None

    if annotation is bool:
        return st.checkbox(label, value=bool(current_value), key=f"cfg_bool_{field_name}", help=help_text)

    if annotation is int:
        kwargs: Dict[str, Any] = {
            "label": label,
            "value": int(current_value),
            "step": 1,
            "key": f"cfg_int_{field_name}",
            "help": help_text,
        }
        if min_value is not None:
            kwargs["min_value"] = int(min_value)
        if max_value is not None:
            kwargs["max_value"] = int(max_value)
        return st.number_input(**kwargs)

    if annotation is float:
        kwargs = {
            "label": label,
            "value": float(current_value),
            "step": 0.01,
            "format": "%.4f",
            "key": f"cfg_float_{field_name}",
            "help": help_text,
        }
        if min_value is not None:
            kwargs["min_value"] = float(min_value)
        if max_value is not None:
            kwargs["max_value"] = float(max_value)
        return st.number_input(**kwargs)

    if annotation in (list, Sequence):
        text_value = ", ".join(str(v) for v in current_value) if current_value else ""
        return st.text_input(
            label,
            value=text_value,
            key=f"cfg_list_{field_name}",
            help=help_text,
            placeholder="comma separated values",
        )

    if annotation is dict:
        json_value = json.dumps(current_value, ensure_ascii=False, indent=2) if current_value else ""
        return st.text_area(
            label,
            value=json_value,
            key=f"cfg_dict_{field_name}",
            height=160,
            help=help_text,
            placeholder='{"key": "value"}',
        )

    return st.text_input(
        label,
        value=_format_literal(current_value),
        key=f"cfg_text_{field_name}",
        help=help_text,
    )


def _parse_field(annotation: Any, raw_value: Any, optional: bool, current_value: Any) -> Any:
    annotation = _normalise(annotation)
    if annotation is bool:
        return bool(raw_value)
    if annotation is int:
        return int(raw_value)
    if annotation is float:
        return float(raw_value)
    if annotation is Path:
        if raw_value:
            return Path(raw_value)
        return None if optional else current_value
    if annotation in (list, Sequence):
        if isinstance(raw_value, str):
            parts = [part.strip() for part in raw_value.split(",") if part.strip()]
            return parts
        return raw_value
    if annotation is dict:
        if isinstance(raw_value, str):
            if not raw_value:
                return {}
            try:
                return json.loads(raw_value)
            except json.JSONDecodeError as exc:  # pragma: no cover - interactive
                raise ValueError(f"Invalid JSON: {exc}") from exc
        return raw_value
    if isinstance(raw_value, str):
        return raw_value if raw_value or not optional else None
    return raw_value


def _categorise(field_name: str) -> str:
    if field_name.startswith(("groq_", "cerebras_", "openrouter_", "litellm", "llm_provider")):
        return "LLM Provider Settings"
    if field_name.startswith("llm_cache") or field_name.startswith("llm_router"):
        return "Cache & Routing"
    if field_name.startswith("pipeline_"):
        return "Pipeline"
    if field_name.startswith("detector_") or field_name.startswith("mediator_") or field_name.startswith("emotion_"):
        return "Detection & Mediation"
    if field_name.startswith("byzantine_"):
        return "Ensemble"
    if field_name.startswith("hf_"):
        return "HuggingFace Defaults"
    return "Other"


def _render_summary(secrets: SecretsSettings) -> None:
    st.subheader("Runtime summary")
    summary_cols = st.columns(4)
    summary_cols[0].metric("LLM provider", runtime_settings.llm_provider)
    summary_cols[1].metric("Groq model", runtime_settings.groq_model)
    summary_cols[2].metric("Mediator mode", runtime_settings.mediator_mode)
    summary_cols[3].metric("Emotion mode", runtime_settings.emotion_mode)

    secret_cols = st.columns(4)
    secret_cols[0].metric("Groq key", "set" if secrets.groq_api_key else "missing")
    secret_cols[1].metric("Cerebras key", "set" if secrets.cerebras_api_key else "missing")
    secret_cols[2].metric("OpenRouter key", "set" if secrets.openrouter_api_key else "missing")


def _json_ready(value: Any) -> Any:
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, dict):
        return {k: _json_ready(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_ready(v) for v in value]
    return value


def _render_raw_settings() -> None:
    st.subheader("Raw configuration")
    with st.expander("Show JSON", expanded=False):
        try:
            st.json(json.loads(runtime_settings.model_dump_json()))
        except Exception:
            st.json(runtime_settings.model_dump())


def _render_config() -> None:
    st.header("Configuration")
    st.markdown(
        "Adjust detector parameters, provider settings, and HuggingFace defaults. "
        "🔧 indicates an in-session override."
    )

    secrets = SecretsSettings()
    _render_summary(secrets)

    field_overrides: Dict[str, Any] = st.session_state.setdefault("config_field_overrides", {})
    api_ready = bool(st.session_state.get("api_ready"))

    categories: Dict[str, Dict[str, Any]] = {}
    for field_name, field in runtime_settings.model_fields.items():
        overridden = field_name in field_overrides
        current_value = field_overrides.get(field_name, getattr(runtime_settings, field_name))
        categories.setdefault(_categorise(field_name), {})[field_name] = (field, current_value, overridden)

    st.subheader("Inline adjustments")
    st.caption("Changes are stored locally and pushed to the API when reachable.")

    with st.form("config_form", clear_on_submit=False):
        new_overrides: Dict[str, Any] = {}
        for category, fields in categories.items():
            with st.expander(category, expanded=category in {"LLM Provider Settings", "Detection & Mediation"}):
                for name, (field_info, current_value, is_override) in fields.items():
                    widget_value = _render_field(
                        field_name=name,
                        field_info=field_info,
                        current_value=current_value,
                        is_override=is_override,
                    )
                    try:
                        parsed = _parse_field(
                            field_info.annotation,
                            widget_value,
                            _is_optional(field_info.annotation),
                            current_value,
                        )
                        new_overrides[name] = parsed
                    except ValueError as exc:  # pragma: no cover - interactive
                        st.warning(f"{name}: {exc}")
                        new_overrides[name] = current_value
                    st.divider()

        submitted = st.form_submit_button("Save overrides")
        if submitted:
            st.session_state["config_field_overrides"] = new_overrides
            st.success("Overrides saved for this session.")

            if api_ready and requests is not None:
                try:
                    payload = {k: _json_ready(v) for k, v in new_overrides.items()}
                    resp = requests.post("http://127.0.0.1:8000/pipeline/config", json=payload, timeout=5)
                    if resp.ok:
                        st.success("Overrides pushed to API service.")
                    else:
                        st.warning(f"API update failed: {resp.status_code} {resp.text}")
                except Exception as exc:  # pragma: no cover - interactive
                    st.warning(f"API update unavailable: {exc}")

    col_left, col_right = st.columns(2)
    if col_left.button("Clear overrides"):
        st.session_state["config_field_overrides"] = {}
        st.rerun()

    col_right.download_button(
        "Download overrides JSON",
        data=json.dumps({k: _json_ready(v) for k, v in st.session_state.get("config_field_overrides", {}).items()}, ensure_ascii=False, indent=2),
        file_name="fwms_overrides.json",
        mime="application/json",
    )

    _render_raw_settings()
