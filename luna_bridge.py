#!/usr/bin/env python3
"""luna_bridge — last-resort fallback to GPT-6-Luna (low effort) over Codex OAuth.

Reads the ChatGPT/Codex OAuth credential that jcode already stores
(`~/.jcode/openai-auth.json`), calls the subscription Responses backend, and speaks
OpenAI Chat Completions back to the caller (streaming and non-streaming).

This is a bridge of last resort: tools/function-calling and multimodal parts are dropped,
because the point is to finish the turn when every OpenCode Go key is exhausted or failing.

No refresh flow: the stored access token is used until it expires (jcode refreshes it as part
of its own login cycle). An expired token is reported, never silently ignored.
"""

from __future__ import annotations

import json
import os
import time
import uuid
from urllib import error as urlerror
from urllib import request as urlrequest

AUTH_PATH = os.path.join(os.path.expanduser("~"), ".jcode", "openai-auth.json")
RESPONSES_URL = "https://chatgpt.com/backend-api/codex/responses"
ORIGINATOR = "jcode-ocgo-pool"
DEFAULT_MODEL = "gpt-6-luna"


class LunaUnavailable(RuntimeError):
    """No usable credential, or the backend refused the request."""


def load_credentials(path=AUTH_PATH, account_label=None):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            store = json.load(handle)
    except OSError as exc:
        raise LunaUnavailable(f"cannot read {path}: {exc}") from exc
    except ValueError as exc:
        raise LunaUnavailable(f"{path} is not valid JSON: {exc}") from exc

    accounts = store.get("openai_accounts") or []
    if not accounts:
        raise LunaUnavailable(f"no openai_accounts in {path}")
    label = account_label or store.get("active_openai_account")
    chosen = None
    for account in accounts:
        if not isinstance(account, dict):
            continue
        if label and account.get("label") != label:
            continue
        chosen = account
        break
    if chosen is None:
        chosen = accounts[0]

    token = chosen.get("access_token")
    if not token:
        raise LunaUnavailable("stored account has no access_token")
    expires_at = chosen.get("expires_at")
    if isinstance(expires_at, (int, float)) and expires_at > 1e12:
        expires_at = expires_at / 1000.0  # milliseconds
    expired = isinstance(expires_at, (int, float)) and expires_at < time.time()
    return {
        "label": chosen.get("label"),
        "access_token": token,
        "account_id": chosen.get("account_id"),
        "expires_at": expires_at,
        "expired": expired,
    }


def _headers(creds):
    headers = {
        "Authorization": "Bearer " + creds["access_token"],
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "OpenAI-Beta": "responses=experimental",
        "originator": ORIGINATOR,
        "session_id": str(uuid.uuid4()),
    }
    if creds.get("account_id"):
        headers["chatgpt-account-id"] = creds["account_id"]
    return headers


def _split_messages(messages):
    """Chat messages -> (instructions, input items). Tools and images are dropped."""
    instructions = []
    items = []
    for message in messages or []:
        if not isinstance(message, dict):
            continue
        role = message.get("role") or "user"
        content = message.get("content")
        if isinstance(content, list):
            text = " ".join(
                part.get("text", "") for part in content
                if isinstance(part, dict) and part.get("type") in ("text", "input_text")
            )
        else:
            text = content if isinstance(content, str) else ""
        if not text:
            continue
        if role in ("system", "developer"):
            instructions.append(text)
        else:
            items.append({
                "type": "message",
                "role": "assistant" if role == "assistant" else "user",
                "content": [{"type": "output_text" if role == "assistant" else "input_text", "text": text}],
            })
    return "\n\n".join(instructions), items


def build_payload(chat_body, model=DEFAULT_MODEL, effort="low"):
    instructions, items = _split_messages(chat_body.get("messages"))
    payload = {
        "model": model,
        "input": items or [{"type": "message", "role": "user",
                            "content": [{"type": "input_text", "text": "continue"}]}],
        "stream": True,
        "store": False,
        "reasoning": {"effort": effort},
        "include": [],
    }
    if instructions:
        payload["instructions"] = instructions
    if chat_body.get("max_tokens") or chat_body.get("max_completion_tokens"):
        payload["max_output_tokens"] = chat_body.get("max_completion_tokens") or chat_body.get("max_tokens")
    return payload


def _open(payload, creds, timeout):
    request = urlrequest.Request(
        RESPONSES_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers=_headers(creds),
        method="POST",
    )
    try:
        return urlrequest.urlopen(request, timeout=timeout)
    except urlerror.HTTPError as exc:
        detail = ""
        try:
            detail = exc.read().decode("utf-8", "replace")[:400]
        except Exception:  # noqa: BLE001 - diagnostics only
            pass
        raise LunaUnavailable(f"HTTP {exc.code} from {RESPONSES_URL}: {detail}") from exc
    except urlerror.URLError as exc:
        raise LunaUnavailable(f"network error reaching {RESPONSES_URL}: {exc.reason}") from exc


def _iter_events(response):
    """Yield (event_name, data_dict) from a Responses API SSE stream."""
    event_name = None
    for raw in response:
        line = raw.decode("utf-8", "replace").rstrip("\r\n")
        if not line:
            continue
        if line.startswith("event:"):
            event_name = line[6:].strip()
            continue
        if not line.startswith("data:"):
            continue
        body = line[5:].strip()
        if body == "[DONE]":
            return
        try:
            data = json.loads(body)
        except ValueError:
            continue
        yield event_name or data.get("type", ""), data


def stream_chat(chat_body, creds=None, model=DEFAULT_MODEL, effort="low", timeout=600.0):
    """Yield OpenAI `chat.completion.chunk` SSE frames (bytes) for a Chat Completions call."""
    creds = creds or load_credentials()
    if creds.get("expired"):
        raise LunaUnavailable("stored Codex OAuth token has expired; re-login in jcode")
    payload = build_payload(chat_body, model=model, effort=effort)
    response = _open(payload, creds, timeout)

    chunk_id = "chatcmpl-luna-" + uuid.uuid4().hex[:12]
    created = int(time.time())
    requested_model = chat_body.get("model") or model

    def frame(delta, finish=None):
        return ("data: " + json.dumps({
            "id": chunk_id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": requested_model,
            "choices": [{"index": 0, "delta": delta, "finish_reason": finish}],
        }) + "\n\n").encode("utf-8")

    yield frame({"role": "assistant", "content": ""})
    finished = False
    for name, data in _iter_events(response):
        if name == "response.output_text.delta" or data.get("type") == "response.output_text.delta":
            delta = data.get("delta") or ""
            if delta:
                yield frame({"content": delta})
        elif name in ("response.completed", "response.incomplete"):
            finished = True
            yield frame({}, "stop")
            break
        elif name in ("response.failed", "error"):
            message = (data.get("response") or {}).get("error") or data.get("error") or data
            raise LunaUnavailable(f"responses backend failed: {json.dumps(message)[:300]}")
    if not finished:
        yield frame({}, "stop")
    yield b"data: [DONE]\n\n"


def complete(chat_body, creds=None, model=DEFAULT_MODEL, effort="low", timeout=600.0):
    """Non-streaming convenience call: collect the bridged stream into one completion object."""
    text = []
    for chunk in stream_chat(chat_body, creds=creds, model=model, effort=effort, timeout=timeout):
        payload = chunk.decode("utf-8", "replace").strip()
        if not payload.startswith("data: ") or payload.endswith("[DONE]"):
            continue
        try:
            data = json.loads(payload[6:])
        except ValueError:
            continue
        for choice in data.get("choices", []):
            piece = (choice.get("delta") or {}).get("content")
            if piece:
                text.append(piece)
    return {
        "id": "chatcmpl-luna-" + uuid.uuid4().hex[:12],
        "object": "chat.completion",
        "created": int(time.time()),
        "model": chat_body.get("model") or model,
        "choices": [{
            "index": 0,
            "message": {"role": "assistant", "content": "".join(text)},
            "finish_reason": "stop",
        }],
        "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
    }
