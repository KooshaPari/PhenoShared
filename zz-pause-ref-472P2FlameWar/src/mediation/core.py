"""Core mediation generation logic."""

from __future__ import annotations

import json
import logging
from typing import Dict, Any, Optional
from datetime import datetime, timezone
import os

from ..llm.clients.factory import send_with_fallback
from .prompts import JUDGMENT_SYSTEM_PROMPT, STEERING_SYSTEM_PROMPT, format_thread_for_mediation

logger = logging.getLogger(__name__)


def _extract_json_from_response(content: str) -> Dict[str, Any]:
    """Extract JSON from LLM response, handling various formatting issues."""
    try:
        # Try direct JSON parsing first
        return json.loads(content)
    except json.JSONDecodeError:
        # Try to extract JSON from markdown code blocks
        if "```json" in content:
            start = content.find("```json") + 7
            end = content.find("```", start)
            if end > start:
                block = content[start:end].strip()
                try:
                    return json.loads(block)
                except Exception:
                    # YAML fallback for JSON-like content (handles single quotes, etc.)
                    try:
                        import yaml  # type: ignore
                        loaded = yaml.safe_load(block)
                        if isinstance(loaded, dict):
                            return loaded  # type: ignore[return-value]
                    except Exception:
                        pass
        elif "```" in content:
            start = content.find("```") + 3
            end = content.find("```", start)
            if end > start:
                # Try parsing the content in code block
                block_content = content[start:end].strip()
                if block_content.startswith("{"):
                    try:
                        return json.loads(block_content)
                    except Exception:
                        try:
                            import yaml  # type: ignore
                            loaded = yaml.safe_load(block_content)
                            if isinstance(loaded, dict):
                                return loaded  # type: ignore[return-value]
                        except Exception:
                            pass
        
        # Try to find JSON object boundaries
        start = content.find("{")
        end = content.rfind("}")
        if start >= 0 and end > start:
            candidate = content[start:end+1]
            try:
                return json.loads(candidate)
            except Exception:
                try:
                    import yaml  # type: ignore
                    loaded = yaml.safe_load(candidate)
                    if isinstance(loaded, dict):
                        return loaded  # type: ignore[return-value]
                except Exception:
                    pass
        
        # Last resort: return error structure
        logger.error(f"Could not extract JSON from response: {content[:200]}...")
        return {
            "error": "Failed to parse JSON response",
            "raw_content": content
        }


def _judgment_schema_ok(data: Dict[str, Any]) -> bool:
    required = {
        "core_disagreement",
        "side_a_analysis",
        "side_b_analysis",
        "verdict",
        "rationale",
        "key_issues",
        "recommended_action",
    }
    return all(k in data for k in required)


def _steering_schema_ok(data: Dict[str, Any]) -> bool:
    required = {
        "emotion_acknowledgment",
        "common_ground",
        "reframe",
        "de_escalation_steps",
        "model_message",
        "closing_encouragement",
    }
    return all(k in data for k in required)


def _repair_to_schema(
    original_content: str,
    schema_name: str,
    *,
    temperature: float = 0.0,
    max_tokens: int = 800,
) -> Dict[str, Any]:
    """Ask the model once to transform prior output into the strict schema."""
    if schema_name == "judgment":
        schema_prompt = JUDGMENT_SYSTEM_PROMPT
    else:
        schema_prompt = STEERING_SYSTEM_PROMPT
    messages = [
        {"role": "system", "content": f"Transform the user's input into the exact JSON schema below. Do not add extra keys or text.\n\n{schema_prompt}"},
        {"role": "user", "content": original_content[:8000]},
    ]
    try:
        resp_meta = send_with_fallback(
            messages=messages,
            json=True,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        if isinstance(resp_meta, tuple) and len(resp_meta) == 2:
            response, _ = resp_meta
        else:
            response, _ = resp_meta, {}
        content = (response.get("content") if isinstance(response, dict) else getattr(response, "content", "")) or ""
        return _extract_json_from_response(content)
    except Exception:
        return {"error": "Repair failed", "raw_content": original_content[:500]}


def _estimate_tokens_from_chars(chars: int) -> int:
    # Rough heuristic: 1 token ~ 4 chars
    return max(64, min(4096, int(chars / 4)))


def _summarize_thread_text(
    thread: Dict[str, Any],
    emotions: Optional[Dict[str, Any]],
    target_chars: int = 4000,
    model: Optional[str] = None,
    provider: Optional[str] = None,
) -> str:
    """Create a concise summary of the conversation to fit within the target size."""
    base_text = format_thread_for_mediation(thread, emotions, max_chars=None, summary_text=None)
    system = (
        "You are a professional mediator. Summarize the conversation succinctly with:\n"
        "- core disagreement,\n- each side's main points,\n- any escalation triggers,\n- points of partial agreement.\n"
        "Keep it neutral and concise. Output plain text under the target size."
    )
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": base_text[: min(len(base_text), 24000)]},
    ]
    try:
        resp_meta = send_with_fallback(
            messages=messages,
            model=model,
            provider=provider,
            json=False,
            temperature=0.2,
            max_tokens=_estimate_tokens_from_chars(target_chars),
        )
        if isinstance(resp_meta, tuple) and len(resp_meta) == 2:
            response, _meta = resp_meta
        else:
            response, _meta = resp_meta, {}
        content = (response.get("content") if isinstance(response, dict) else getattr(response, "content", "")) or ""
        return content.strip()[:target_chars]
    except Exception as e:
        logger.warning("Summarization failed, proceeding without summary: %s", e)
        return ""


def generate_judgment(
    thread: Dict[str, Any],
    emotions: Optional[Dict[str, Any]] = None,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    temperature: float = 0.3,
    max_tokens: int = 1500,
    *,
    context_window_chars: Optional[int] = None,
    summarize_overflow: Optional[bool] = None,
    summary_target_chars: Optional[int] = None,
) -> Dict[str, Any]:
    """Generate an impartial judgment for a flame war thread.
    
    Args:
        thread: Thread data with comments
        emotions: Optional emotion analysis results
        model: Optional model override
        provider: Optional provider override
        temperature: Sampling temperature
        max_tokens: Maximum tokens in response
        context_window_chars: If provided, cap formatted thread text to this size (chars)
        summarize_overflow: If True and thread exceeds window, summarize then reformat
        summary_target_chars: Target size for the summary (chars)
        
    Returns:
        Dictionary containing judgment analysis
    """
    if context_window_chars is None:
        try:
            context_window_chars = int(os.environ.get("MEDIATION_CONTEXT_WINDOW_CHARS", "14000"))
        except Exception:
            context_window_chars = None
    if summarize_overflow is None:
        summarize_overflow = (os.environ.get("MEDIATION_SUMMARIZE_OVERFLOW", "true").strip().lower() in ("1", "true", "yes"))
    if summary_target_chars is None:
        try:
            summary_target_chars = int(os.environ.get("MEDIATION_SUMMARY_TARGET_CHARS", "4000"))
        except Exception:
            summary_target_chars = 4000

    # Prepare thread text with optional summarization
    raw_text = format_thread_for_mediation(thread, emotions, max_chars=None, summary_text=None)
    summary_text = ""
    if context_window_chars is not None and len(raw_text) > context_window_chars and summarize_overflow:
        summary_text = _summarize_thread_text(thread, emotions, target_chars=summary_target_chars, model=model, provider=provider)
    thread_text = format_thread_for_mediation(
        thread, emotions,
        max_chars=context_window_chars,
        summary_text=summary_text or None
    )
    
    messages = [
        {"role": "system", "content": JUDGMENT_SYSTEM_PROMPT},
        {"role": "user", "content": thread_text}
    ]
    
    try:
        resp_meta = send_with_fallback(
            messages=messages,
            model=model,
            provider=provider,
            json=True,
            temperature=temperature,
            max_tokens=max_tokens
        )
        # send_with_fallback may return (response, meta) or just response
        if isinstance(resp_meta, tuple) and len(resp_meta) == 2:
            response, _meta = resp_meta
        else:
            response, _meta = resp_meta, {}
        # LLMResponse is a dict-like object; use .get for safety
        content = (response.get("content") if isinstance(response, dict) else getattr(response, "content", "")) or ""
        judgment = _extract_json_from_response(content)
        if not _judgment_schema_ok(judgment):
            repaired = _repair_to_schema(content, "judgment", temperature=0.0, max_tokens=700)
            if isinstance(repaired, dict) and _judgment_schema_ok(repaired):
                judgment = repaired

        # Add metadata
        judgment["metadata"] = {
            "thread_id": thread.get("id"),
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "model": (_meta.get("model") if isinstance(_meta, dict) else None) or model,
            "provider": (_meta.get("provider") if isinstance(_meta, dict) else None) or provider
        }
        
        return judgment
        
    except Exception as e:
        logger.error(f"Failed to generate judgment for thread {thread.get('id')}: {e}")
        return {
            "error": f"Judgment generation failed: {str(e)}",
            "metadata": {"thread_id": thread.get("id")}
        }


def generate_steering(
    thread: Dict[str, Any],
    emotions: Optional[Dict[str, Any]] = None,
    model: Optional[str] = None,
    provider: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 1200,
    *,
    context_window_chars: Optional[int] = None,
    summarize_overflow: Optional[bool] = None,
    summary_target_chars: Optional[int] = None,
) -> Dict[str, Any]:
    """Generate a steering message to de-escalate a flame war thread.
    
    Args:
        thread: Thread data with comments
        emotions: Optional emotion analysis results
        model: Optional model override
        provider: Optional provider override
        temperature: Sampling temperature
        max_tokens: Maximum tokens in response
        context_window_chars: If provided, cap formatted thread text to this size (chars)
        summarize_overflow: If True and thread exceeds window, summarize then reformat
        summary_target_chars: Target size for the summary (chars)
        
    Returns:
        Dictionary containing steering message
    """
    if context_window_chars is None:
        try:
            context_window_chars = int(os.environ.get("MEDIATION_CONTEXT_WINDOW_CHARS", "14000"))
        except Exception:
            context_window_chars = None
    if summarize_overflow is None:
        summarize_overflow = (os.environ.get("MEDIATION_SUMMARIZE_OVERFLOW", "true").strip().lower() in ("1", "true", "yes"))
    if summary_target_chars is None:
        try:
            summary_target_chars = int(os.environ.get("MEDIATION_SUMMARY_TARGET_CHARS", "4000"))
        except Exception:
            summary_target_chars = 4000

    raw_text = format_thread_for_mediation(thread, emotions, max_chars=None, summary_text=None)
    summary_text = ""
    if context_window_chars is not None and len(raw_text) > context_window_chars and summarize_overflow:
        summary_text = _summarize_thread_text(thread, emotions, target_chars=summary_target_chars, model=model, provider=provider)
    thread_text = format_thread_for_mediation(
        thread, emotions,
        max_chars=context_window_chars,
        summary_text=summary_text or None
    )
    
    messages = [
        {"role": "system", "content": STEERING_SYSTEM_PROMPT},
        {"role": "user", "content": thread_text}
    ]
    
    try:
        resp_meta = send_with_fallback(
            messages=messages,
            model=model,
            provider=provider,
            json=True,
            temperature=temperature,
            max_tokens=max_tokens
        )
        if isinstance(resp_meta, tuple) and len(resp_meta) == 2:
            response, _meta = resp_meta
        else:
            response, _meta = resp_meta, {}
        content = (response.get("content") if isinstance(response, dict) else getattr(response, "content", "")) or ""
        steering = _extract_json_from_response(content)
        if not _steering_schema_ok(steering):
            repaired = _repair_to_schema(content, "steering", temperature=0.0, max_tokens=600)
            if isinstance(repaired, dict) and _steering_schema_ok(repaired):
                steering = repaired
        
        # Add metadata
        steering["metadata"] = {
            "thread_id": thread.get("id"),
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "model": (_meta.get("model") if isinstance(_meta, dict) else None) or model,
            "provider": (_meta.get("provider") if isinstance(_meta, dict) else None) or provider
        }
        
        return steering
        
    except Exception as e:
        logger.error(f"Failed to generate steering for thread {thread.get('id')}: {e}")
        return {
            "error": f"Steering generation failed: {str(e)}",
            "metadata": {"thread_id": thread.get("id")}
        }


def combine_mediations(judgment: Dict[str, Any], steering: Dict[str, Any]) -> Dict[str, Any]:
    """Combine judgment and steering mediations into a single comprehensive response.
    
    Args:
        judgment: Judgment mediation result
        steering: Steering mediation result
        
    Returns:
        Combined mediation with both judgment and steering components
    """
    combined = {
        "thread_id": judgment.get("metadata", {}).get("thread_id") or steering.get("metadata", {}).get("thread_id"),
        "judgment": judgment,
        "steering": steering,
        "generated_at": judgment.get("metadata", {}).get("generated_at") or steering.get("metadata", {}).get("generated_at"),
    }
    
    # Remove redundant metadata from sub-components
    for component in [judgment, steering]:
        if "metadata" in component:
            component_copy = component.copy()
            del component_copy["metadata"]
    
    return combined
