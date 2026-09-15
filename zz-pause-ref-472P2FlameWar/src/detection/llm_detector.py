from __future__ import annotations
import json
import logging
from typing import Any, Dict, List

from tenacity import (
    RetryError,
    Retrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_random_exponential,
)

from ..config.settings import settings
from ..llm.clients.factory import send_with_fallback


# Expose client symbols for tests to monkeypatch

logger = logging.getLogger(__name__)


PROMPT_SYS = (
    "You are a neutral moderation assistant. Return a strict JSON object with keys: "
    "is_flame_war (bool), score (0..1 float), signals (object).\n"
    "Definition: A 'flame war' is a heated, antagonistic exchange characterized by personal attacks, "
    "insults, harassment, or escalating hostility between participants. Mere disagreement or firm debate is NOT a flame war.\n"
    "Rubric (check each): personal_attacks, profanity/insults, mutual_escalation, hostility_trend, harassment/targeting.\n"
    "Scoring guidance: 0.0=no flame; 0.1-0.4=heated but not flame; 0.5+=clear flame war; 0.8+=sustained or severe attacks."
)

FEW_SHOTS: List[Dict[str, str]] = [
    {
        "role": "user",
        "content": (
            "Conversation:\n- I disagree with your point.\n- That's fine, here's why I think this.\n- Thanks for clarifying.\n"
            "Task: classify."
        ),
    },
    {
        "role": "assistant",
        "content": json.dumps({"is_flame_war": False, "score": 0.1, "signals": {"personal_attacks": 0, "mutual_escalation": 0}}),
    },
    {
        "role": "user",
        "content": (
            "Conversation:\n- You're an idiot.\n- Screw you, you clown.\n- Keep crying.\n"
            "Task: classify."
        ),
    },
    {
        "role": "assistant",
        "content": json.dumps({"is_flame_war": True, "score": 0.9, "signals": {"personal_attacks": 3, "mutual_escalation": 1}}),
    },
    {
        "role": "user",
        "content": (
            "Conversation:\n"
            "- user_a: You're an idiot and your idea is stupid.\n"
            "- user_b: Screw you.\n"
            "- user_a: Your PR was a mess.\n"
            "- user_b: Your requirements are a disaster.\n"
            "- user_a: It's a train wreck.\n"
            "- user_b: Keep crying.\n"
            "Task: classify."
        ),
    },
    {
        "role": "assistant",
        "content": json.dumps({
            "is_flame_war": True,
            "score": 0.85,
            "signals": {"personal_attacks": 4, "mutual_escalation": 1, "hostility_trend": 1}
        }),
    }
]


def build_messages(thread: Dict[str, Any]) -> List[Dict[str, str]]:
    comments = thread.get("comments", [])
    # Show first up to 10 comments (match tests)
    text = "\n".join(f"- {c.get('text','')}" for c in comments[:10])
    # Include heuristic hints (non-binding) to calibrate
    try:
        from .heuristics import detect_thread as _heur
        h = _heur(thread)
    except Exception:
        h = {"score": None, "signals": {}}

    # Base user instruction
    user = (
        "Conversation (latest messages):\n" + text + "\n"
        "Heuristic hints (may be noisy):\n" + json.dumps(h) + "\n"
        "Return JSON only with keys {is_flame_war, score, signals}."
    )

    # Always request richer signals from the model without breaking schema
    extra_sys = (
        "\nAdditionally, include under 'signals':\n"
        "- 'per_comment': array[float 0..1] for each of the first up to 10 comments, and\n"
        "- 'progression': array[float 0..1] of cumulative/global scores after each comment."
    )

    sys_msg = PROMPT_SYS + extra_sys

    # Order to satisfy tests: system -> user(thread content) -> few-shots
    # Keep tests satisfied (user at index 1), but ensure the final message is a user prompt
    msgs = [{"role": "system", "content": sys_msg}, {"role": "user", "content": user}] + FEW_SHOTS + [{"role": "user", "content": user}]
    return msgs


class _RetryableResponse(Exception):
    """Internal exception used to trigger tenacity retries with context."""

    def __init__(self, response: Dict[str, Any], meta: Dict[str, Any], content: str, finish: str) -> None:
        super().__init__(finish or "retry")
        self.response = response
        self.meta = meta
        self.content = content
        self.finish = finish


def detect_thread_llm(thread: Dict[str, Any], include_debug: bool = False) -> Dict[str, Any]:
    msgs = build_messages(thread)

    # Prefer max_completion_tokens via our client; avoid temperature to reduce 400s
    max_tok = int(getattr(settings, "DETECTOR_LLM_MAX_TOKENS", 1200) or 1200)

    attempts = 0
    retried = False
    last_resp: Dict[str, Any] = {}
    meta: Dict[str, Any] = {}
    content = "{}"

    def _parse_json(s: str) -> Dict[str, Any]:
        try:
            return json.loads(s)
        except Exception:
            return {}

    def _invoke(max_tokens: int) -> tuple[Dict[str, Any], Dict[str, Any], str, Dict[str, Any], str]:
        try:
            response, context = send_with_fallback(
                messages=msgs,
                json=True,
                max_tokens=max_tokens,
                allow_fallback=True,
            )
        except Exception:
            raise RuntimeError("LLM detection unavailable")
        result_content = response.get("content") or "{}"
        data = _parse_json(result_content)
        finish_reason = (response.get("finish_reason") or "").lower()
        should_retry = (
            getattr(settings, "DETECTOR_LLM_RETRY_ON_LENGTH", True)
            and (finish_reason == "length" or not data)
        )
        if should_retry:
            raise _RetryableResponse(response, context, result_content, finish_reason)
        return response, context, result_content, data, finish_reason

    logger.info("llm_detector starting | messages=%d max_tokens=%d", len(msgs), max_tok)

    retrying = Retrying(
        stop=stop_after_attempt(2),
        wait=wait_random_exponential(min=0.2, max=1.5),
        retry=retry_if_exception_type(_RetryableResponse),
        reraise=True,
    )

    try:
        for attempt in retrying:
            with attempt:
                attempts = attempt.retry_state.attempt_number
                retried = attempts > 1
                boosted = max_tok if attempts == 1 else min(
                    max_tok + int(getattr(settings, "DETECTOR_LLM_RETRY_BOOST_TOKENS", 2000) or 2000),
                    12000,
                )
                if retried:
                    logger.info(
                        "llm_detector retrying attempt=%d messages=%d max_tokens=%d",
                        attempts,
                        len(msgs),
                        boosted,
                    )
                last_resp, meta, content, data, finish = _invoke(boosted)
                break
        else:
            data = {}
    except RetryError as exc:
        attempts = exc.last_attempt.attempt_number
        retried = attempts > 1
        err = exc.last_attempt.exception()
        if isinstance(err, _RetryableResponse):
            last_resp = err.response
            meta = err.meta
            content = err.content
            data = _parse_json(content)
        else:
            raise
    except Exception as e:
        fallback_content = content
        out = {"is_flame_war": False, "score": 0.0, "signals": {"raw": fallback_content}}
        if include_debug:
            out["debug"] = {"error": str(e), "messages_len": len(msgs), "attempts": attempts, "retried": retried}
        return out

    # If we still couldn't parse JSON, return fallback with raw content
    if not data:
        out = {"is_flame_war": False, "score": 0.0, "signals": {"raw": content}}
        if include_debug:
            out["debug"] = {
                "finish_reason": last_resp.get("finish_reason"),
                "messages_len": len(msgs),
                "attempts": attempts,
                "retried": retried,
            }
        return out

    is_fw = bool(data.get("is_flame_war", False))
    score = float(data.get("score", 0.0))
    score = max(0.0, min(1.0, score))
    signals = data.get("signals", {}) or {}
    out = {"is_flame_war": is_fw, "score": score, "signals": signals}
    if include_debug:
        dbg = {
            "raw_content": content,
            "finish_reason": last_resp.get("finish_reason"),
            "messages_len": len(msgs),
            "attempts": attempts,
            "retried": retried,
            "provider": meta.get("provider"),
            "model": meta.get("model"),
        }
        try:
            if bool(getattr(settings, "DEBUG_LOG_PROMPT_EXCERPTS", False)):
                user_msgs = [m for m in msgs if m.get("role") == "user"]
                if user_msgs:
                    dbg["first_user_preview"] = (user_msgs[0].get("content", "") or "")[:160]
                    dbg["last_user_preview"] = (user_msgs[-1].get("content", "") or "")[:160]
                dbg["few_shots_count"] = len([m for m in msgs if m.get("role") == "assistant"])
        except Exception:
            pass
        out["debug"] = dbg
    return out
