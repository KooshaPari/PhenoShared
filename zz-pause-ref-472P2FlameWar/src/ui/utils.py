"""Utility functions for Streamlit UI."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

try:
    import pandas as pd
except Exception:
    pd = None  # type: ignore

from src.detection.heuristics import score_text


# Constants
MANUAL_DEFAULT_TEXT = (
    "user_a: Let's keep it civil.\n"
    "user_b: You're an idiot and your idea is stupid.\n"
    "user_a: That's not helpful."
)

MAX_PIPELINE_LIMIT = 100
max_thread_limit = MAX_PIPELINE_LIMIT  # Back-compat alias

APP_COLORS = {
    "background": "#0b0c11",
    "surface": "#111421",
    "primary": "#4c6dff",
    "accent": "#4dd0e1",
    "warning": "#ff7043",
    "positive": "#43a047",
    "neutral": "#94a3b8",
}


def _format_pct(value: Optional[float]) -> str:
    """Format a float as a percentage string."""
    if value is None:
        return "–"
    return f"{value:.1f}%"


def _format_float(value: Optional[float], precision: int = 2) -> str:
    """Format a float with specified precision."""
    if value is None:
        return "–"
    return f"{value:.{precision}f}"


def _timestamp() -> str:
    """Get current timestamp in HH:MM:SS format."""
    return datetime.now(timezone.utc).strftime("%H:%M:%S")


def _toxicity_color(value: float) -> str:
    """Return a color code based on toxicity value."""
    if value >= 0.6:
        return "#e53935"
    if value >= 0.3:
        return "#fb8c00"
    return "#43a047"


def _fingerprint(payload: Any) -> str:
    """Generate a deterministic hash fingerprint for any payload."""
    def _normalize(value: Any) -> Any:
        if isinstance(value, dict):
            return {k: _normalize(value[k]) for k in sorted(value)}
        if isinstance(value, list):
            return [_normalize(item) for item in value]
        if isinstance(value, tuple):
            return tuple(_normalize(item) for item in value)
        return value

    normalized = _normalize(payload)
    encoded = json.dumps(normalized, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def _build_preset_thread(thread_id: str, community: str, messages: List[Tuple[str, str]]) -> Dict[str, Any]:
    """Build a thread dictionary from preset messages."""
    comments: List[Dict[str, Any]] = []
    for idx, (author, text) in enumerate(messages, start=1):
        comments.append(
            {
                "id": f"{thread_id}-c{idx}",
                "author": author,
                "text": text,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    return {"id": thread_id, "community": community, "comments": comments}


def _preset_respectful_disagreement() -> List[Dict[str, Any]]:
    """Get preset thread for respectful disagreement."""
    return [
        _build_preset_thread(
            "preset-respectful",
            "r/example",
            [
                ("user_a", "I do not think this feature solves the real problem."),
                ("user_b", "Can you elaborate on what you see as the core issue?"),
                ("user_a", "Sure, the root cause is the deployment timing."),
                ("user_b", "Thanks, that helps. Let's regroup on a schedule."),
            ],
        )
    ]


def _preset_heated_escalation() -> List[Dict[str, Any]]:
    """Get preset thread for heated escalation."""
    return [
        _build_preset_thread(
            "preset-heated",
            "r/conflict",
            [
                ("user_a", "This proposal is nonsense and wastes everyone's time."),
                ("user_b", "Maybe read the document before lashing out."),
                ("user_a", "I read it. It is garbage."),
                ("user_c", "Both of you are ignoring the feedback."),
            ],
        )
    ]


def _preset_brief_resolution() -> List[Dict[str, Any]]:
    """Get preset thread for brief resolution."""
    return [
        _build_preset_thread(
            "preset-resolution",
            "r/mediation",
            [
                ("user_a", "I feel ignored every time this comes up."),
                ("user_b", "That was not my intent. Let's identify action items."),
                ("user_a", "Thanks, I appreciate that."),
            ],
        )
    ]


PRESET_TEMPLATES: Dict[str, Any] = {
    "Respectful disagreement": _preset_respectful_disagreement,
    "Heated escalation": _preset_heated_escalation,
    "Toward resolution": _preset_brief_resolution,
}


def parse_manual_conversation(raw_text: str, community: str, thread_id: str) -> Dict[str, Any]:
    """Parse manual conversation text into thread structure."""
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    if not lines:
        raise ValueError("Provide at least one message to analyse.")
    comments: List[Dict[str, Any]] = []
    for idx, line in enumerate(lines, start=1):
        if ":" in line:
            author, text = line.split(":", 1)
        else:
            author, text = "user", line
        comments.append(
            {
                "id": f"{thread_id}-manual-{idx}",
                "author": author.strip() or "user",
                "text": text.strip(),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    return {"id": thread_id, "community": community, "comments": comments}


def normalize_thread_list(payload: Any) -> List[Dict[str, Any]]:
    """Normalize various thread payload formats into a list of threads."""
    if isinstance(payload, dict):
        if "comments" in payload:
            return [payload]
        if "thread" in payload and isinstance(payload["thread"], dict):
            return [payload["thread"]]
        raise ValueError("JSON did not include thread comments.")
    if isinstance(payload, list):
        threads: List[Dict[str, Any]] = []
        for item in payload:
            threads.extend(normalize_thread_list(item))
        return threads
    raise ValueError("Unsupported JSON payload for threads.")


def _prepare_result_frames(records: List[Dict[str, Any]]) -> Tuple[Optional[pd.DataFrame], Optional[pd.DataFrame]]:
    """Prepare thread and comment DataFrames from pipeline results."""
    if pd is None or not records:
        return None, None

    thread_rows: List[Dict[str, Any]] = []
    comment_rows: List[Dict[str, Any]] = []

    for item in records:
        thread = item.get("thread", {}) or {}
        detection = item.get("detection", {}) or {}
        thread_id = thread.get("id") or "thread"
        comments = thread.get("comments") or []
        comment_count = thread.get("comment_count") or len(comments)
        thread_rows.append(
            {
                "thread_id": thread_id,
                "community": thread.get("community") or "unknown",
                "comment_count": comment_count,
                "is_flame": bool(detection.get("is_flame_war")),
                "detection_score": float(detection.get("score")) if detection.get("score") is not None else None,
            }
        )

        for idx, comment in enumerate(comments, start=1):
            text = comment.get("text") or ""
            toxicity = 0.0
            try:
                toxicity = float(score_text(text)) if text else 0.0
            except Exception:
                toxicity = 0.0
            comment_rows.append(
                {
                    "thread_id": thread_id,
                    "comment_index": idx,
                    "comment_id": comment.get("id"),
                    "author": comment.get("author") or "anon",
                    "text": text,
                    "preview": text[:160],
                    "toxicity": toxicity,
                    "char_len": len(text),
                    "word_len": len(text.split()) if text else 0,
                    "created_at": comment.get("created_at"),
                }
            )

    thread_df = pd.DataFrame(thread_rows) if thread_rows else pd.DataFrame()
    comment_df = pd.DataFrame(comment_rows) if comment_rows else pd.DataFrame()
    return thread_df, comment_df


def _fw_altair_theme() -> Dict[str, Any]:
    """Get Altair theme configuration for flame war dashboard."""
    return {
        "config": {
            "background": "transparent",
            "view": {"stroke": "transparent"},
            "axis": {
                "labelColor": "#d1d5db",
                "titleColor": "#e5e7eb",
                "gridColor": "#1f2937",
                "domainColor": "#374151",
            },
            "legend": {
                "labelColor": "#d1d5db",
                "titleColor": "#e5e7eb",
            },
            "title": {"color": "#e5e7eb"},
        }
    }


GLOBAL_CSS = f"""
<style>
.stApp {{
    background-color: {APP_COLORS['background']};
    color: #e5e7eb;
}}
section[data-testid="stSidebar"] {{
    background-color: {APP_COLORS['surface']};
}}
.stMetric {{
    background: rgba(17, 20, 33, 0.82);
    border: 1px solid rgba(76, 109, 255, 0.35);
    border-radius: 14px;
    padding: 12px 14px;
}}
[data-testid="stMetricValue"] {{
    color: {APP_COLORS['accent']};
    font-weight: 600;
}}
[data-testid="stMetricLabel"] {{
    color: {APP_COLORS['neutral']};
    text-transform: uppercase;
    font-size: 0.75rem;
    letter-spacing: 0.08em;
}}
.fw-card {{
    background: rgba(17, 20, 33, 0.78);
    border: 1px solid rgba(76, 109, 255, 0.25);
    border-radius: 16px;
    padding: 18px 22px;
    margin-bottom: 16px;
}}
.fw-card h3 {{
    margin-top: 0;
    color: {APP_COLORS['primary']};
}}
.fw-card h4 {{
    color: {APP_COLORS['accent']};
}}
.fw-highlight {{
    background: rgba(67, 160, 71, 0.12);
    border: 1px solid rgba(67, 160, 71, 0.35);
    border-radius: 12px;
    padding: 12px 16px;
    color: #d4f5d8;
}}
.fw-warning {{
    background: rgba(255, 112, 67, 0.12);
    border: 1px solid rgba(255, 112, 67, 0.35);
    border-radius: 12px;
    padding: 12px 16px;
    color: #ffcbbd;
}}
.fw-table caption {{
    color: {APP_COLORS['neutral']};
    font-size: 0.85rem;
    margin-bottom: 6px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
}}
</style>
"""
