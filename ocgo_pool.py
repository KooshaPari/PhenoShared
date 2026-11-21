#!/usr/bin/env python3
"""ocgo-pool — a dynamic, self-healing key pool in front of OpenCode Go (and MiniMax).

    jcode/kcode  ->  http://127.0.0.1:8791/v1/...         -> opencode.ai/zen/go/v1/...
                     http://127.0.0.1:8791/minimax/v1/... -> api.minimax.io/v1/...

Keys come from the env file and are re-read whenever it changes: `OC_*_API_KEY` feeds the
OpenCode Go pool, `MINIMAX_*_API_KEY` feeds the MiniMax pool. Per-key cooldown state survives
a reload. See pool_core.py for discovery and policy.

Failover: 401/402/403/408/429/5xx or a transport error parks that key for a class-based
cooldown and replays the same body on the next key.

Self-heal (on by default): OpenCode Go likes to break mid-stream with
"Stream error: error decoding response body". A broken stream is re-opened on the next key,
the text already delivered is tracked, and the retried stream is fast-forwarded past that
prefix so the caller sees one continuous answer instead of a truncation. If the retried text
diverges from what was already sent, nothing further is emitted (no duplicate output).

Last resort (`--luna`): when the pool is exhausted, the request is bridged to GPT-6-Luna
(low effort) over the Codex OAuth credential jcode already stores; tools are dropped there.
"""

from __future__ import annotations

import argparse
import http.client
import json
import os
import sys
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from pool_core import (
    DEFAULT_ENV, DEFAULT_FAMILY, FAMILIES, HOP_BY_HOP, RETRYABLE,
    EnvWatcher, Pool, classify, is_event_stream, now_iso, parse_retry_after, pipe_stream,
)

# Headers this proxy sets or consumes itself. Client copies are dropped case-insensitively:
# header names are case-insensitive on the wire, but a dict is not, so a caller that sends
# `authorization` (or `host`/`content-length`) in lowercase would otherwise survive next to the
# canonical-case copy we add and reach opencode.ai twice. Cloudflare answers that with a 400
# HTML body. `x-ocgo-pool-key` authenticates the caller to this proxy; it is a local credential
# and must never be forwarded to the provider.
MANAGED_HEADERS = {"authorization", "host", "content-length", "x-ocgo-pool-key"}


class _CutWriter:
    """Test seam: forwards N bytes then fails like a broken upstream stream."""

    def __init__(self, inner, limit):
        self.inner = inner
        self.left = limit

    def write(self, data):
        if self.left <= 0:
            raise OSError("simulated stream break (heal test)")
        if len(data) > self.left:
            self.inner.write(data[: self.left])
            self.left = 0
            raise OSError("simulated stream break (heal test)")
        self.left -= len(data)
        return self.inner.write(data)

    def flush(self):
        self.inner.flush()


class ProxyHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "ocgo-pool/2.0"

    watcher: EnvWatcher = None
    pools: dict = {}
    default_family: str = DEFAULT_FAMILY
    max_attempts: int = 3
    timeout: float = 600.0
    client_key: str = ""
    log_path: str = ""
    heal: bool = True
    luna: bool = False
    luna_model: str = "gpt-6-luna"
    luna_creds: dict = None
    session_id: str = ""
    heal_test_after: int = 0

    # ---- plumbing

    def log_message(self, fmt, *args):
        return

    def _log(self, line):
        text = f"{now_iso()} {line}"
        if self.log_path:
            try:
                with open(self.log_path, "a", encoding="utf-8") as handle:
                    handle.write(text + "\n")
                return
            except OSError:
                pass
        sys.stderr.write(text + "\n")

    def _read_body(self):
        if (self.headers.get("Transfer-Encoding") or "").lower().strip() == "chunked":
            chunks = []
            while True:
                size_line = self.rfile.readline(65536).strip()
                try:
                    size = int(size_line.split(b";")[0], 16)
                except ValueError:
                    break
                if size == 0:
                    self.rfile.readline(65536)
                    break
                chunks.append(self.rfile.read(size))
                self.rfile.readline(65536)
            return b"".join(chunks)
        length = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(length) if length > 0 else b""

    def _authorised(self):
        if not self.client_key:
            return True
        header = self.headers.get("Authorization") or ""
        token = header[7:].strip() if header.lower().startswith("bearer ") else ""
        return token == self.client_key or self.headers.get("x-ocgo-pool-key") == self.client_key

    def _send_json(self, status, payload, extra=None):
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        for name, value in (extra or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def _sync_pools(self):
        families = self.watcher.families()
        for family, pool in self.pools.items():
            pool.sync(families.get(family, []))
        return families

    def _resolve(self, path):
        for family, config in FAMILIES.items():
            for mount in config["mounts"]:
                if path == mount or path.startswith(mount + "/"):
                    return family, config["upstream"], path[len(mount):] or "/"
        return self.default_family, FAMILIES[self.default_family]["upstream"], path

    # ---- verbs

    def do_GET(self):
        self._route()

    def do_POST(self):
        self._route()

    def do_PUT(self):
        self._route()

    def do_PATCH(self):
        self._route()

    def do_DELETE(self):
        self._route()

    def do_HEAD(self):
        self._route()

    def do_OPTIONS(self):
        self._route()

    # ---- routing

    def _route(self):
        parts = urlsplit(self.path)
        path = parts.path
        self._sync_pools()

        if path in ("/healthz", "/health"):
            self._send_json(200, {
                "ok": True,
                "families": {f: len(p.snapshot()) for f, p in self.pools.items()},
                "reloads": self.watcher.reloads,
                "heal": self.heal,
                "luna": self.luna,
            })
            return
        if path in ("/pool", "/pool/status", "/pools"):
            if not self._authorised():
                self._send_json(401, {"error": "client key required"})
                return
            self._send_json(200, {
                "envFile": self.watcher.path,
                "reloads": self.watcher.reloads,
                "defaultFamily": self.default_family,
                "pools": {f: p.snapshot() for f, p in self.pools.items()},
            })
            return
        if path == "/reload" and self.command == "POST":
            ok = self.watcher.reload()
            self._sync_pools()
            self._send_json(200, {"reloaded": ok})
            return
        if not self._authorised():
            self._send_json(401, {"error": {"message": "invalid pool client key", "type": "auth_error"}})
            return

        family, upstream, upstream_path = self._resolve(path)
        full_path = upstream_path + (("?" + parts.query) if parts.query else "")
        try:
            body = self._read_body()
        except OSError as exc:
            self._send_json(400, {"error": {"message": f"cannot read request body: {exc}"}})
            return
        pool = self.pools[family]
        stream_wanted = b'"stream":true' in body.replace(b" ", b"").lower()
        started = time.time()
        last_status = None

        for entry in pool.candidates(max(1, self.max_attempts)):
            outcome = self._attempt(pool, entry, upstream, full_path, body, stream_wanted)
            if outcome is True:
                self._log(f"{self.command} {family}{upstream_path} key={entry['id']} ok "
                          f"{(time.time() - started) * 1000:.0f}ms")
                return
            if outcome == "committed":
                return
            if isinstance(outcome, int):
                last_status = outcome

        self._log(f"{self.command} {family}{upstream_path} exhausted (last={last_status})")
        if self.luna:
            self._serve_luna(body, stream_wanted)
            return
        self._send_json(503, {"error": {
            "message": "all keys in this pool are rate limited or failing",
            "type": "pool_exhausted", "lastStatus": last_status,
        }})

    # ---- one key

    def _request_upstream(self, entry, upstream, path, body):
        parts = urlsplit(upstream)
        connection = http.client.HTTPSConnection(parts.hostname, timeout=self.timeout)
        headers = {k: v for k, v in self.headers.items()
                   if k.lower() not in HOP_BY_HOP and k.lower() not in MANAGED_HEADERS}
        headers["Authorization"] = "Bearer " + entry["key"]
        headers["Host"] = parts.hostname
        # opencode.ai refuses to route without a session header ("MissingSessionID").
        if self.session_id and not any(k.lower() == "x-opencode-session" for k in headers):
            headers["x-opencode-session"] = self.session_id
        if body:
            headers["Content-Length"] = str(len(body))
        connection.request(self.command, parts.path.rstrip("/") + path, body=body or None, headers=headers)
        return connection, connection.getresponse()

    def _attempt(self, pool, entry, upstream, path, body, stream_wanted):
        """True = served; 'committed' = answered; int = retryable status; None = retry silently."""
        try:
            connection, response = self._request_upstream(entry, upstream, path, body)
        except (OSError, http.client.HTTPException) as exc:
            wait = pool.record_failure(entry, "network")
            self._log(f"key={entry['id']} network={exc!r} parked={wait:.0f}s")
            return None

        status = response.status
        if status in RETRYABLE:
            wait = pool.record_failure(entry, classify(status), status,
                                       parse_retry_after(response.getheader("Retry-After")))
            try:
                response.read()
            except Exception:  # noqa: BLE001 - rejected body is noise
                pass
            connection.close()
            self._log(f"key={entry['id']} status={status} parked={wait:.0f}s retry")
            return status

        if not stream_wanted or not is_event_stream(response.getheaders()):
            return True if self._relay_plain(pool, entry, response, connection) else "committed"

        outcome = self._relay_stream(pool, entry, response, connection, path, body, upstream)
        return outcome

    # ---- responses

    def _relay_plain(self, pool, entry, response, connection):
        pool.record_ok(entry)
        length = response.getheader("Content-Length")
        self.send_response(response.status)
        for name, value in response.getheaders():
            if name.lower() in HOP_BY_HOP or name.lower() == "content-length":
                continue
            self.send_header(name, value)
        if length is not None:
            self.send_header("Content-Length", length)
        else:
            self.send_header("Connection", "close")
            self.close_connection = True
        self.end_headers()
        if self.command != "HEAD":
            try:
                while True:
                    chunk = response.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
            except (OSError, http.client.HTTPException) as exc:
                self._log(f"key={entry['id']} body-error={exc!r}")
                self.close_connection = True
        connection.close()
        pool.advance(entry)
        return True

    def _relay_stream(self, pool, entry, response, connection, path, body, upstream):
        length = response.getheader("Content-Length")
        self.send_response(response.status)
        for name, value in response.getheaders():
            if name.lower() in HOP_BY_HOP or name.lower() == "content-length":
                continue
            self.send_header(name, value)
        if length is not None:
            self.send_header("Content-Length", length)
        else:
            self.send_header("Connection", "close")
            self.close_connection = True
        self.end_headers()

        delivered = ""
        broken = None
        sent = []
        out = _CutWriter(self.wfile, self.heal_test_after) if self.heal_test_after else self.wfile
        try:
            pipe_stream(out, response, sent=sent)
        except (OSError, http.client.HTTPException) as exc:
            broken = exc
        delivered = "".join(sent)
        connection.close()

        if broken is None:
            pool.record_ok(entry)
            pool.advance(entry)
            return True

        self._log(f"key={entry['id']} stream-error={broken!r} delivered={len(delivered)}ch")
        if not self.heal:
            self.close_connection = True
            return "committed"
        healed = self._heal(pool, entry, upstream, path, body, delivered)
        self.close_connection = True
        if healed:
            return "committed"
        return "committed" if delivered else None

    def _heal(self, pool, failed_entry, upstream, path, body, delivered):
        """Re-open the same request on another key and continue after the delivered prefix."""
        pool.record_heal(failed_entry)
        for entry in pool.candidates(2):
            if entry is failed_entry:
                continue
            try:
                connection, response = self._request_upstream(entry, upstream, path, body)
            except (OSError, http.client.HTTPException):
                continue
            if response.status in RETRYABLE:
                connection.close()
                continue
            try:
                if delivered:
                    extra = pipe_stream(self.wfile, response, skip_text=delivered)
                    self._log(f"heal key={entry['id']} resumed after {len(delivered)}ch +{len(extra)}ch")
                else:
                    pipe_stream(self.wfile, response)
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
            except (OSError, http.client.HTTPException) as exc:
                self._log(f"heal key={entry['id']} failed too: {exc!r}")
                connection.close()
                return False
            connection.close()
            pool.record_ok(entry)
            return True
        return False

    # ---- last resort

    def _serve_luna(self, body, stream_wanted):
        try:
            import luna_bridge
        except ImportError as exc:
            self._send_json(503, {"error": {"message": f"luna bridge unavailable: {exc}"}})
            return
        try:
            chat_body = json.loads(body or b"{}")
        except ValueError:
            self._send_json(400, {"error": {"message": "body is not JSON"}})
            return
        extra = {"x-ocgo-pool-fallback": self.luna_model}
        try:
            if stream_wanted:
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "close")
                for name, value in extra.items():
                    self.send_header(name, value)
                self.end_headers()
                self.close_connection = True
                for chunk in luna_bridge.stream_chat(chat_body, creds=self.luna_creds,
                                                     model=self.luna_model):
                    self.wfile.write(chunk)
                    self.wfile.flush()
                self._log(f"luna served stream model={self.luna_model}")
            else:
                payload = luna_bridge.complete(chat_body, creds=self.luna_creds, model=self.luna_model)
                self._send_json(200, payload, extra=extra)
                self._log(f"luna served model={self.luna_model}")
        except Exception as exc:  # noqa: BLE001 - bridge failure must surface, not kill the server
            self._log(f"luna failed: {exc}")
            if not stream_wanted:
                self._send_json(503, {"error": {"message": f"luna fallback failed: {exc}"}}, extra=extra)


# --------------------------------------------------------------------------- main

def build_parser():
    parser = argparse.ArgumentParser(
        prog="ocgo-pool",
        description="Dynamic OpenAI-compatible key pool for OpenCode Go / MiniMax with stream self-heal.",
    )
    parser.add_argument("--env", default=DEFAULT_ENV, help=f"env file (default: {DEFAULT_ENV})")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8791)
    parser.add_argument("--default-family", default=DEFAULT_FAMILY, choices=sorted(FAMILIES))
    parser.add_argument("--max-attempts", type=int, default=3)
    parser.add_argument("--timeout", type=float, default=600.0)
    parser.add_argument("--client-key", default="")
    parser.add_argument("--log", default="")
    parser.add_argument("--no-heal", dest="heal", action="store_false")
    parser.add_argument("--luna", action="store_true",
                        help="fall back to gpt-6-luna (low effort) over Codex OAuth when exhausted")
    parser.add_argument("--luna-model", default="gpt-6-luna")
    parser.add_argument("--session-id", default="",
                        help="x-opencode-session sent upstream when the client omits one")
    parser.add_argument("--heal-test-after", type=int, default=0, metavar="BYTES",
                        help="testing: break the first stream after BYTES to exercise self-heal")
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    env_path = os.path.expanduser(args.env)
    if not os.path.isfile(env_path):
        print(f"ocgo-pool: env file not found: {env_path}", file=sys.stderr)
        return 2

    watcher = EnvWatcher(env_path)
    families = watcher.families()
    if not any(families.values()):
        print(f"ocgo-pool: no [OC|MINIMAX]_*API_KEY values in {env_path}", file=sys.stderr)
        return 2

    ProxyHandler.watcher = watcher
    ProxyHandler.pools = {family: Pool(family, families[family]) for family in FAMILIES}
    ProxyHandler.default_family = args.default_family
    ProxyHandler.max_attempts = args.max_attempts
    ProxyHandler.timeout = args.timeout
    ProxyHandler.client_key = args.client_key
    ProxyHandler.log_path = args.log
    ProxyHandler.heal = args.heal
    ProxyHandler.luna = args.luna
    ProxyHandler.luna_model = args.luna_model
    ProxyHandler.session_id = args.session_id or "ocgo-pool-" + uuid.uuid4().hex
    ProxyHandler.heal_test_after = args.heal_test_after

    if args.luna:
        try:
            import luna_bridge
            ProxyHandler.luna_creds = luna_bridge.load_credentials()
            state = "expired" if ProxyHandler.luna_creds.get("expired") else "valid"
            print(f"ocgo-pool: luna -> {args.luna_model} via Codex OAuth "
                  f"({ProxyHandler.luna_creds.get('label')}, token {state})")
        except Exception as exc:  # noqa: BLE001
            print(f"ocgo-pool: luna fallback disabled: {exc}", file=sys.stderr)
            ProxyHandler.luna = False

    server = ThreadingHTTPServer((args.host, args.port), ProxyHandler)
    server.daemon_threads = True

    for family, entries in families.items():
        names = ", ".join(entry["name"] for entry in entries) or "none"
        print(f"ocgo-pool: {family}: {len(entries)} key(s) [{names}] -> {FAMILIES[family]['upstream']}")
    print(f"ocgo-pool: http://{args.host}:{args.port}  (default family: {args.default_family})")
    print("ocgo-pool: /pool for state, /healthz for liveness, POST /reload to re-read the env file")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nocgo-pool: stopped")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
