"""Pinned public HTTP observations with bounded reads and no automatic retries."""

import hashlib
import http.client
import ipaddress
import queue
import socket
import ssl
import threading
import time
import urllib.parse
from datetime import datetime, timezone

from .ledger import LedgerError


def remaining(deadline):
    value = deadline - time.monotonic()
    if value <= 0:
        raise TimeoutError("public observation deadline exceeded")
    return value


def check_url(url):
    parsed = urllib.parse.urlsplit(url)
    if (parsed.scheme not in ("http", "https") or not parsed.hostname
            or parsed.username is not None or parsed.password is not None):
        raise LedgerError("observation requires HTTP(S) URL without credentials")
    try:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
    except ValueError as exc:
        raise LedgerError("invalid observation port") from exc
    return parsed, port


def resolve(host, port, deadline, test_local):
    results = queue.Queue(maxsize=1)

    def lookup():
        try:
            results.put(socket.getaddrinfo(host, port, type=socket.SOCK_STREAM))
        except OSError as exc:
            results.put(exc)

    threading.Thread(target=lookup, daemon=True).start()
    try:
        addresses = results.get(timeout=remaining(deadline))
    except queue.Empty as exc:
        raise TimeoutError("observation DNS deadline exceeded") from exc
    if isinstance(addresses, Exception):
        raise addresses
    if not addresses:
        raise LedgerError("observation DNS returned no addresses")
    for address in addresses:
        ip = ipaddress.ip_address(address[4][0].split("%", 1)[0])
        if not ip.is_global and not (test_local and ip.is_loopback):
            raise LedgerError("observation denies non-public network addresses")
    return addresses[0][4][0]


def open_response(url, deadline, test_local):
    parsed, port = check_url(url)
    address = resolve(parsed.hostname, port, deadline, test_local)
    sock = socket.create_connection((address, port), timeout=remaining(deadline))
    try:
        if parsed.scheme == "https":
            sock = ssl.create_default_context().wrap_socket(sock, server_hostname=parsed.hostname)
        connection = http.client.HTTPConnection(parsed.hostname, port)
        connection.sock = sock
        sock.settimeout(remaining(deadline))
        path = urllib.parse.urlunsplit(("", "", parsed.path or "/", parsed.query, ""))
        connection.request("GET", path, headers={"User-Agent": "EconomicOrganism-E0/0.1"})
        sock.settimeout(remaining(deadline))
        return connection, sock, connection.getresponse()
    except Exception:
        sock.close()
        raise


def observe(url, timeout=10, max_bytes=262144, *, test_local=False):
    """Observe once; test_local enables only loopback fixtures, never live proof."""
    check_url(url)
    if not 0 < timeout <= 30 or not 0 < max_bytes <= 1048576:
        raise LedgerError("timeout/size outside bounded observation policy")
    start = time.monotonic()
    deadline = start + timeout
    final_url = url
    body = bytearray()
    error = None
    truncated = False
    for redirect_count in range(6):
        connection, sock, response = open_response(final_url, deadline, test_local)
        try:
            if response.status in (301, 302, 303, 307, 308):
                location = response.getheader("Location")
                if not location or redirect_count == 5:
                    raise LedgerError("observation redirect missing location or limit exceeded")
                final_url = urllib.parse.urljoin(final_url, location)
                check_url(final_url)
                continue
            status = response.status
            try:
                while len(body) <= max_bytes:
                    sock.settimeout(remaining(deadline))
                    chunk = response.read1(min(8192, max_bytes + 1 - len(body)))
                    if not chunk:
                        break
                    body.extend(chunk)
                truncated = len(body) > max_bytes
            except (OSError, TimeoutError, http.client.HTTPException) as exc:
                error = type(exc).__name__
                truncated = True
            break
        finally:
            response.close()
            connection.close()
    body = bytes(body[:max_bytes])
    return {"source": url, "final_url": final_url, "http_status": status,
            "observed_at": datetime.now(timezone.utc).isoformat(),
            "sha256": hashlib.sha256(body).hexdigest(), "bytes_observed": len(body),
            "truncated": truncated, "partial_error": error,
            "hash_scope": "observed_bytes", "class": "unverified",
            "test_only": test_local,
            "wall_time_ms": round((time.monotonic() - start) * 1000)}
