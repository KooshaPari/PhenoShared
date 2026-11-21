#!/usr/bin/env python3
"""pool_core — key discovery, per-key pools and cooldown policy for ocgo-pool.

Keys are found by name in the env file: `OC_*_API_KEY` -> the OpenCode Go pool,
`MINIMAX_*_API_KEY` -> the MiniMax pool. The file is re-read whenever it changes, and state
(cooldown, strikes, counters) survives a reload because it is keyed by a hash of the key value.
"""

from __future__ import annotations

import hashlib
import os
import re
import threading
import time
from datetime import datetime, timezone

DEFAULT_ENV = os.path.join(os.path.expanduser("~"), "Ocgo.env")
DEFAULT_FAMILY = "ocgo"
KEY_NAME_RE = re.compile(r"^(OC|MINIMAX)_([A-Z0-9]+_)*API_KEY$", re.IGNORECASE)

FAMILIES = {
    "ocgo": {
        "upstream": "https://opencode.ai/zen/go",
        "mounts": ("/ocgo", "/zen-go"),
        "name_prefix": "OC_",
    },
    "minimax": {
        "upstream": "https://api.minimax.io",
        "mounts": ("/minimax",),
        "name_prefix": "MINIMAX_",
    },
}

COOLDOWN = {"auth": 3600, "payment": 1800, "rate": 300, "server": 60, "network": 30}
MAX_STEPS = 3
RETRYABLE = {401, 402, 403, 408, 429, 500, 502, 503, 504, 529}
HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailer", "trailers", "transfer-encoding", "upgrade",
}

_ASSIGNMENT = re.compile(r"^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$")


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def mask(key):
    return key[:10] + "…" + key[-4:] if len(key) > 14 else key[:4] + "…"


def key_id(key):
    return hashlib.sha256(key.encode("utf-8")).hexdigest()[:8]


def family_for(name):
    upper = name.upper()
    for family, config in FAMILIES.items():
        if upper.startswith(config["name_prefix"]):
            return family
    return None


def parse_env(path):
    entries = []
    with open(path, "r", encoding="utf-8-sig", errors="replace") as handle:
        for raw in handle:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            match = _ASSIGNMENT.match(raw)
            if not match:
                continue
            name, value = match.group(1), match.group(2).strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            else:
                value = re.split(r"\s+#", value, maxsplit=1)[0].strip()
            entries.append((name, value))
    return entries


def discover(path):
    """{family: [{'name','key'}...]} for every `[OC|MINIMAX]_*API_KEY` that has a value."""
    found = {family: [] for family in FAMILIES}
    seen = set()
    for name, value in parse_env(path):
        if not value or not KEY_NAME_RE.match(name):
            continue
        family = family_for(name)
        if family is None or value in seen:
            continue
        seen.add(value)
        found[family].append({"name": name, "key": value})
    return found


class EnvWatcher:
    """Re-reads the env file when its mtime or size changes."""

    def __init__(self, path):
        self.path = path
        self._lock = threading.Lock()
        self._stamp = None
        self._families = {family: [] for family in FAMILIES}
        self.reloads = 0
        self.reload()

    def _stamp_now(self):
        try:
            stat = os.stat(self.path)
            return (stat.st_mtime_ns, stat.st_size)
        except OSError:
            return None

    def reload(self):
        stamp = self._stamp_now()
        with self._lock:
            try:
                families = discover(self.path)
            except OSError:
                self._stamp = stamp
                return False
            self._families = families
            self._stamp = stamp
            self.reloads += 1
            return True

    def families(self):
        if self._stamp_now() != self._stamp:
            self.reload()
        with self._lock:
            return {k: list(v) for k, v in self._families.items()}


class Pool:
    """Round-robin over keys not in cooldown, with per-key failure accounting."""

    def __init__(self, family, keys):
        self.family = family
        self.lock = threading.Lock()
        self.entries = []
        self.cursor = 0
        self.sync(keys)

    def sync(self, keys):
        with self.lock:
            previous = {e["id"]: e for e in self.entries}
            entries = []
            for item in keys:
                ident = key_id(item["key"])
                entry = previous.get(ident) or {
                    "name": item["name"], "key": item["key"], "id": ident,
                    "cooldown_until": 0.0, "strikes": 0, "ok": 0, "fail": 0,
                    "healed": 0, "last_status": None,
                }
                entry["name"] = item["name"]
                entry["key"] = item["key"]
                entries.append(entry)
            self.entries = entries
            if self.entries:
                self.cursor %= len(self.entries)
            return entries

    def candidates(self, limit):
        now = time.time()
        with self.lock:
            if not self.entries:
                return []
            n = len(self.entries)
            start = self.cursor % n
            ordered = [self.entries[(start + i) % n] for i in range(n)]
            usable = [e for e in ordered if e["cooldown_until"] <= now]
            cooling = [e for e in ordered if e["cooldown_until"] > now]
            return (usable or sorted(cooling, key=lambda e: e["cooldown_until"]))[:limit]

    def advance(self, entry):
        with self.lock:
            if entry in self.entries:
                self.cursor = (self.entries.index(entry) + 1) % len(self.entries)

    def record_ok(self, entry):
        with self.lock:
            entry["strikes"] = 0
            entry["cooldown_until"] = 0.0
            entry["ok"] += 1
            entry["last_status"] = 200

    def record_failure(self, entry, cls, status=None, retry_after=None):
        with self.lock:
            entry["strikes"] = min(entry["strikes"] + 1, MAX_STEPS)
            wait = max(COOLDOWN[cls] * (2 ** (entry["strikes"] - 1)), retry_after or 0)
            entry["cooldown_until"] = time.time() + wait
            entry["fail"] += 1
            entry["last_status"] = status
            return wait

    def record_heal(self, entry):
        with self.lock:
            entry["healed"] += 1

    def snapshot(self):
        now = time.time()
        with self.lock:
            return [{
                "name": e["name"], "id": e["id"], "key": mask(e["key"]),
                "state": "cooling" if e["cooldown_until"] > now else "ready",
                "cooldownSeconds": round(max(0.0, e["cooldown_until"] - now), 1),
                "strikes": e["strikes"], "ok": e["ok"], "fail": e["fail"],
                "healed": e["healed"], "lastStatus": e["last_status"],
            } for e in self.entries]


def classify(status):
    if status in (401, 403):
        return "auth"
    if status == 402:
        return "payment"
    if status == 429:
        return "rate"
    return "server"


def parse_retry_after(value):
    if not value:
        return None
    value = value.strip()
    if value.isdigit():
        return float(value)
    try:
        from email.utils import parsedate_to_datetime
        return max(0.0, (parsedate_to_datetime(value) - datetime.now(timezone.utc)).total_seconds())
    except Exception:  # noqa: BLE001 - malformed header means "no hint"
        return None


def is_event_stream(headers):
    for name, value in headers:
        if name.lower() == "content-type" and "text/event-stream" in value.lower():
            return True
    return False


def sse_text(line):
    """Text carried by one SSE data line, used to track what the caller already received."""
    if not line.startswith(b"data:"):
        return ""
    try:
        import json
        payload = json.loads(line[5:].strip())
    except ValueError:
        return ""
    choices = payload.get("choices") or []
    if not choices or not isinstance(choices[0], dict):
        return ""
    return (choices[0].get("delta") or {}).get("content") or ""


def rewrite_sse_content(line, text):
    """Replace one SSE line's delta content (used when resuming a healed stream)."""
    import json
    try:
        payload = json.loads(line[5:].strip())
    except ValueError:
        return line
    choices = payload.get("choices") or []
    if choices and isinstance(choices[0], dict):
        choices[0].setdefault("delta", {})["content"] = text
    return b"data: " + json.dumps(payload, separators=(",", ":")).encode("utf-8") + b"\n\n"


def pipe_stream(out, response, skip_text="", sent=None):
    """Forward SSE lines to `out`, returning the text delivered. Raises when the stream breaks.

    `sent` is a caller-owned list that receives each delivered text delta as it is written, so a
    caller still knows what reached the wire when this raises mid-stream.
    """
    sent = sent if sent is not None else []
    remaining = len(skip_text)
    consumed = 0
    for line in response:
        text = sse_text(line)
        if text and consumed < remaining:
            take = min(len(text), remaining - consumed)
            consumed += take
            text = text[take:]
            if not text:
                continue
            line = rewrite_sse_content(line, text)
        if text:
            sent.append(text)
        out.write(line)
        out.flush()
        if line.strip() == b"data: [DONE]":
            break
    return "".join(sent)
