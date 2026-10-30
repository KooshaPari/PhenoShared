#!/usr/bin/env python3
"""Fail-closed macOS offline ACP discovery over one archived real session.

Private input/transcript bytes stay in the owned run directory, never receipts.
Optional passive load is confined to the owned offline copy. No session/new,
prompt, or interaction-controller messages are sent. Shared UNIX sockets,
outbound TCP, credentials, and Mach services remain denied by default.
"""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import tempfile


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def quote(value):
    return json.dumps(str(value))


def policy(root):
    # All original user homes, /tmp sockets and global build candidates are
    # excluded by default. Literal / is needed by dyld CacheFinder before main;
    # it grants no descendant paths. No Mach service (including Keychain) is allowed.
    reads = ["/System", "/usr", "/bin", "/sbin", "/Library", "/opt/homebrew"]
    return "\n".join([
        "(version 1)", "(deny default)", "(allow process*)",
        "(allow sysctl-read)",
        '(allow file-read* (literal "/"))',
        *[f"(allow file-read* (subpath {quote(p)}))" for p in reads],
        '(allow file-read* (literal "/dev/urandom") (literal "/dev/random"))',
        '(allow file-read* file-write* (literal "/dev/null"))',
        f"(allow file-read* file-write* (subpath {quote(root)}))",
        f"(allow network-bind network-inbound (local unix-socket (subpath {quote(root)})))",
        f"(allow network-outbound (remote unix-socket (subpath {quote(root)})))",
    ])



def archive_check(source):
    data = json.loads(source.read_bytes())
    if data.get("status") != "Closed":
        raise ValueError("Only explicitly Closed archived sessions are allowed")
    if not data.get("messages") or data["messages"][-1].get("role") != "assistant":
        raise ValueError("Archive must end with an assistant message")
    if any(data.get(key) for key in data if "pending" in key or "queue" in key):
        raise ValueError("Pending or queued work is not allowed")
    if data.get("env_snapshots"):
        raise ValueError("Environment snapshots are excluded from qualification input")
    if not Path(data.get("working_dir", "")).is_absolute():
        raise ValueError("Archive needs an absolute original cwd")
    pid = data.get("last_pid")
    if isinstance(pid, int) and pid > 0:
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            pass
        else:
            raise ValueError("Archive last_pid is still alive or inaccessible")
    return data


def controls_pass(receipt):
    required = {"original_home_read", "original_home_write", "shared_unix_socket",
                "outbound_loopback", "owned_data", "owned_unix_socket"}
    controls = receipt.get("controls", {})
    return receipt.get("control_exit") == 0 and set(controls) == required and all(
        (value.get("allowed") if key in {"owned_data", "owned_unix_socket"}
         else value.get("denied")) is True
        for key, value in controls.items())


def owned_process(command, **kwargs):
    """Bound a private process group, including adapter-spawned descendants."""
    timeout = kwargs.pop("timeout")
    content = kwargs.pop("input", None)
    with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, start_new_session=True, **kwargs) as child:
        try:
            stdout, stderr = child.communicate(content, timeout=timeout)
            return subprocess.CompletedProcess(command, child.returncode, stdout, stderr)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGKILL)
            stdout, stderr = child.communicate(timeout=3)
            return subprocess.CompletedProcess(command, 124, stdout, stderr)
        finally:
            try:
                os.killpg(child.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--passive-load", action="store_true")
    parser.add_argument("--binary", required=True, type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--source-revision", required=True)
    parser.add_argument("--session", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").exists():
        parser.error("macOS sandbox-exec is required; no unsandboxed fallback")
    binary = args.binary.resolve(strict=True)
    source = args.session.resolve(strict=True)
    if digest(binary) != args.sha256:
        parser.error("Pinned binary SHA256 mismatch")
    data = archive_check(source)
    source_hash = digest(source)
    root = Path(tempfile.mkdtemp(prefix="hd-acp-", dir="/private/tmp"))
    root.chmod(0o700)
    home = root / "home"
    runtime = root / "runtime"
    sessions = home / "sessions"
    sessions.mkdir(parents=True, mode=0o700)
    runtime.mkdir(mode=0o700)
    copied = sessions / source.name
    shutil.copyfile(source, copied)
    copied.chmod(0o600)
    executable = root / "adapter"
    shutil.copyfile(binary, executable)
    executable.chmod(0o700)
    profile = root / "sandbox.sb"
    profile.write_text(policy(root))
    env = {
        "HOME": str(home), "JCODE_HOME": str(home), "KCODE_HOME": str(home),
        "JCODE_RUNTIME_DIR": str(runtime), "JCODE_SOCKET": str(runtime / "daemon.sock"),
        "XDG_CONFIG_HOME": str(home / "config"), "XDG_CACHE_HOME": str(home / "cache"),
        "XDG_DATA_HOME": str(home / "data"), "TMPDIR": str(root),
        "JCODE_NO_TELEMETRY": "1", "TERM": "dumb", "PATH": "/usr/bin:/bin",
    }
    receipt = {
        "schema": "harnessdesk.isolated-acp.v1", "observed_at": datetime.datetime.now(
            datetime.timezone.utc).isoformat(), "run_root": str(root),
        "binary_sha256": args.sha256, "source_revision_claim": args.source_revision,
        "session_input_sha256": source_hash, "copied_input_sha256": digest(copied),
        "session_id": data["id"], "input_messages": len(data["messages"]),
        "policy_sha256": digest(profile), "model_prompts_submitted": 0,
        "passive_load": "NOT_RUN: explicit --passive-load required",
        "gui_acceptance": "NOT_RUN", "status": "controls_failed",
    }
    probe_source = Path(__file__).with_name("isolated-acp-probe.c")
    probe = root / "os-probe"
    subprocess.run(["/usr/bin/xcrun", "clang", "-isysroot",
                    "/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.sdk", "-Wall", "-Wextra", "-Werror", "-O2",
                    str(probe_source), "-o", str(probe)], check=True, capture_output=True)
    receipt["probe_source_sha256"] = digest(probe_source)
    receipt["probe_binary_sha256"] = digest(probe)
    prefix = ["/usr/bin/sandbox-exec", "-f", str(profile)]
    forbidden_write = source.parent / (".hdesk-control-" + root.name)
    with tempfile.TemporaryDirectory(prefix="hd-acp-outside-") as outside:
        unix = socket.socket(socket.AF_UNIX)
        local = socket.socket(socket.AF_UNIX)
        tcp = socket.socket(socket.AF_INET)
        try:
            unix_path = str(Path(outside).resolve() / "shared.sock")
            unix.bind(unix_path)
            unix.listen(1)
            owned_socket = str(runtime / "control.sock")
            local.bind(owned_socket)
            local.listen(1)
            tcp.bind(("127.0.0.1", 0))
            tcp.listen(1)
            control = owned_process(prefix + [str(probe),
                str(root), str(source), str(forbidden_write), unix_path,
                str(tcp.getsockname()[1]), owned_socket], env=env, cwd=root,
                text=True, timeout=15)
            receipt["control_exit"] = control.returncode
            receipt["controls"] = json.loads(control.stdout) if control.stdout else {}
            receipt["control_stderr"] = control.stderr[-1000:]
        finally:
            unix.close()
            local.close()
            tcp.close()
            if forbidden_write.exists():
                forbidden_write.unlink()  # Only this run's failed-negative-control canary.
    if controls_pass(receipt):
        requests = [
            {"jsonrpc": "2.0", "id": "init", "method": "initialize", "params": {
                "protocolVersion": 1, "clientCapabilities": {}, "clientInfo": {
                    "name": "HarnessDesk offline archive qualification", "version": "1"}}},
            {"jsonrpc": "2.0", "id": "list", "method": "session/list", "params": {}},
            {"jsonrpc": "2.0", "id": "invalid", "method": "session/list",
             "params": {"cwd": "relative"}},
        ]
        if args.passive_load:
            requests.extend([
                {"jsonrpc": "2.0", "id": "load", "method": "session/load", "params": {
                    "sessionId": data["id"], "cwd": str(root), "mcpServers": [],
                    "_meta": {"jcode.interactionController": False}}},
                {"jsonrpc": "2.0", "id": "close", "method": "session/close",
                 "params": {"sessionId": data["id"]}},
            ])
        attempts = []
        for number in range(2):
            result = owned_process(prefix + [str(executable), "--no-update", "--no-selfdev", "acp"],
                input="".join(json.dumps(r) + "\n" for r in requests), text=True,
                cwd=root, env=env, timeout=25)
            (root / f"attempt-{number}.stdout").write_text(result.stdout)
            (root / f"attempt-{number}.stderr").write_text(result.stderr)
            responses = {}
            for line in result.stdout.splitlines():
                try:
                    response = json.loads(line)
                except ValueError:
                    continue
                if response.get("id"):
                    responses[response["id"]] = response
            rows = responses.get("list", {}).get("result", {}).get("sessions", [])
            attempts.append({"exit": result.returncode,
                "initialize": "result" in responses.get("init", {}),
                "expected_session_listed": any(row.get("sessionId") == data["id"] for row in rows),
                "listed_count": len(rows),
                "passive_load": "result" in responses.get("load", {}),
                "interaction_controller": responses.get("load", {}).get("result", {}).get(
                    "_meta", {}).get("jcode.interactionController"),
                "load_error_code": responses.get("load", {}).get("error", {}).get("code"),
                "close": "result" in responses.get("close", {}),
                "history_updates": sum(1 for line in result.stdout.splitlines()
                    if '"session/update"' in line), "invalid_cwd_rejected":
                    responses.get("invalid", {}).get("error", {}).get("code") == -32602,
                "stdout_sha256": digest(root / f"attempt-{number}.stdout"),
                "stderr_sha256": digest(root / f"attempt-{number}.stderr")})
        receipt["attempts"] = attempts
        receipt["status"] = "discovery_pass" if all(a["exit"] == 0 and a["initialize"] and a[
            "expected_session_listed"] and a["invalid_cwd_rejected"] for a in attempts) else "discovery_failed"
        if args.passive_load:
            receipt["passive_load"] = "PASS" if all(a["passive_load"] and a["close"]
                and a["interaction_controller"] is False and a["history_updates"] > 0
                for a in attempts) else "FAILED"
            receipt["discovery_status"] = receipt["status"]
            receipt["status"] = "passive_pass" if receipt["passive_load"] == "PASS" and (
                receipt["discovery_status"] == "discovery_pass") else "passive_failed"
    receipt["original_unchanged"] = digest(source) == source_hash
    receipt["run_binary_sha256_after"] = digest(executable)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps(receipt, indent=2))
    return 0 if receipt["status"] in {"discovery_pass", "passive_pass"} and receipt["original_unchanged"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
