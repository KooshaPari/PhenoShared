"""Fail-closed, offline contract for one blank-target CDP attach.

This module never launches a process. Runtime supervisors own authorization,
containment and cleanup. The binding is an INPUT, not proof of successful attach.
Pinned agent-browser 0.38.2 otherwise creates a fresh tab on first attach.
"""
import json
import hashlib
import types
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

UPSTREAM_COMMIT = "39a74c70d7759d5a6de7a22c04570bb626bbd081"
AGENT_BROWSER_SHA256 = "a54b765192db774666f0513fa8b545a298753b6f29e73bcdf4a1e78f18e7c0e1"


def attach_argv(binary, run_id, ws_url):
    """Return the only allowed command; no navigation or browser discovery."""
    if not Path(binary).is_absolute() or "\x00" in str(binary):
        raise ValueError("absolute binary path required")
    if not re.fullmatch(r"[0-9a-f]{32}", run_id):
        raise ValueError("UUID hex run id required")
    endpoint = urlsplit(ws_url)
    try:
        valid = (endpoint.scheme == "ws" and endpoint.hostname == "127.0.0.1"
                 and endpoint.port is not None and 0 < endpoint.port < 65536
                 and endpoint.username is None and endpoint.password is None
                 and not endpoint.query and not endpoint.fragment
                 and re.fullmatch(r"/devtools/browser/[A-Za-z0-9-]+", endpoint.path))
    except ValueError:
        valid = False
    if not valid:
        raise ValueError("owned loopback browser websocket required")
    return [str(binary), "--session", "public-" + run_id, "--cdp", ws_url,
            "--pin-tab", "--json", "tab", "list"]


def attach_environment(base, socket_dir):
    path = Path(socket_dir)
    if not path.is_absolute():
        raise ValueError("absolute private socket directory required")
    env = dict(base)
    env["AGENT_BROWSER_SOCKET_DIR"] = str(path)
    env.pop("AGENT_BROWSER_NAMESPACE", None)
    return env


def blank_target(pages):
    if not isinstance(pages, list):
        raise ValueError("target inventory must be a list")
    targets = [p for p in pages if isinstance(p, dict) and p.get("type") == "page"]
    if len(targets) != 1 or targets[0].get("url") != "about:blank":
        raise ValueError("exactly one owned blank page required")
    target = targets[0].get("id")
    if not isinstance(target, str) or not re.fullmatch(r"[A-Za-z0-9-]+", target):
        raise ValueError("target identity required")
    return target


def binding_input(pages):
    return {"targetId": blank_target(pages), "url": "about:blank", "pinned": True}


def validate_binding(binding, pages, expected_target):
    """Independent CDP inventory and original target must agree with binding."""
    actual = blank_target(pages)
    if (not isinstance(binding, dict) or binding.get("pinned") is not True
            or binding.get("targetId") != actual or actual != expected_target
            or binding.get("url") != "about:blank"):
        raise ValueError("pinned binding does not match original sole blank target")
    return actual


def validate_cli_result(returncode, stdout, expected_target):
    """Exit zero and a preseeded file alone cannot establish attachment."""
    if type(returncode) is not int or returncode != 0:
        raise ValueError("CLI failed")
    try:
        result = json.loads(stdout)
        tabs = result["data"]["tabs"]
        if result.get("success") is not True or not isinstance(tabs, list):
            raise ValueError("missing successful tab-list response")
        pages = [{**tab, "id": tab.get("targetId")} for tab in tabs]
        if blank_target(pages) != expected_target:
            raise ValueError("CLI target mismatch")
        if len(tabs) != 1 or tabs[0].get("active") is not True:
            raise ValueError("CLI target is not sole active tab")
    except (KeyError, TypeError, json.JSONDecodeError) as exc:
        raise ValueError("invalid CLI tab-list response") from exc
    return result


def seed_binding(socket_dir, session, pages):
    """Create an owner-only, no-overwrite upstream-compatible input binding.

    A supervisor must separately record pre/post CDP observations and CLI result;
    the existence of this file alone never establishes successful pinning.
    """
    if not re.fullmatch(r"public-[0-9a-f]{32}", session):
        raise ValueError("run-private session required")
    directory = Path(socket_dir)
    if (not directory.is_absolute() or directory.is_symlink()
            or not directory.is_dir() or directory.stat().st_uid != os.getuid()
            or directory.stat().st_mode & 0o077
            or any(parent.is_symlink() for parent in directory.parents)):
        raise ValueError("owned private socket directory required")
    path = directory / (session + ".target")
    data = binding_input(pages)
    descriptor, temporary = tempfile.mkstemp(prefix=".binding-", dir=directory)
    try:
        with os.fdopen(descriptor, "w") as stream:
            json.dump(data, stream)
            stream.flush()
            os.fsync(stream.fileno())
        # Atomic publication without replacement. Existing/stale bindings fail.
        os.link(temporary, path, follow_symlinks=False)
        directory_fd = os.open(directory, os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        os.unlink(temporary)
    return path


def load_pinned_sibling(caller_file, name, expected_sha256):
    """Execute only exact hashed sibling bytes; never consult sys.path/cache."""
    caller = Path(caller_file)
    directory = caller.parent
    if (not caller.is_absolute() or caller.is_symlink() or directory.is_symlink()
            or any(parent.is_symlink() for parent in directory.parents)):
        raise ValueError("canonical source location required")
    if not re.fullmatch(r"[a-z_]+", name):
        raise ValueError("simple sibling module name required")
    path = directory / (name + ".py")
    if (path.is_symlink() or not path.is_file()
            or path.stat().st_uid != os.getuid()
            or path.stat().st_mode & 0o022):
        raise ValueError("owned non-public-writable sibling required")
    payload = path.read_bytes()
    actual = hashlib.sha256(payload).hexdigest()
    if actual != expected_sha256:
        raise ValueError("sibling source hash mismatch: " + name)
    module = types.ModuleType("pinned_" + name)
    module.__file__ = str(path)
    module.__source_sha256__ = actual
    exec(compile(payload, str(path), "exec"), module.__dict__)
    return module
