import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts/hook-json-byte-prototype.py"


@pytest.mark.parametrize(("payload", "expected"), [
    (b'{"cwd":"a\nb"}', 2),
    (b'{"cwd":"a\x00b"}', 2),
    (b'{"cwd":"a","cwd":"b"}', 2),
    (b'{"cwd":42}', 2),
    (b'{"value":NaN}', 2),
    (b'{"value":Infinity}', 2),
    (b'{"reason":42}', 0),
    (b'{"nested":{"cwd":"bad","cwd":"other"},"cwd":"good","reason":null}', 0),
    (b'{}', 0),
])
def test_byte_input_policy(payload, expected):
    result = subprocess.run([sys.executable, str(SCRIPT)], input=payload, capture_output=True, timeout=5)
    assert result.returncode == expected, result.stderr


def test_stdin_held_open_times_out():
    child = subprocess.Popen([sys.executable, str(SCRIPT)], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    child.stdin.write(b"{")
    child.stdin.flush()
    try:
        assert child.wait(timeout=5) == 2
    finally:
        child.stdin.close()
        child.stdout.close()
        child.stderr.close()


def test_oversized_input_is_rejected():
    result = subprocess.run([sys.executable, str(SCRIPT)], input=b" " * (8 * 1024 * 1024 + 1),
                            capture_output=True, timeout=10)
    assert result.returncode == 2


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX symlink and mode semantics")
def test_failure_marker_is_single_private_and_does_not_follow_symlinks(tmp_path):
    import os

    helper = SCRIPT.parent / "lib-hook-json.sh"
    marker = tmp_path / "remember-session-end-error"
    target = tmp_path / "target"
    target.write_text("unchanged")
    marker.symlink_to(target)
    env = os.environ.copy()
    env.update(TMPDIR=str(tmp_path), _REMEMBER_HOOK_DETACHED_FAILURE="1")
    command = 'source "$1"; _remember_hook_json_failure "no supported Python interpreter"'
    for _ in range(2):
        result = subprocess.run(["bash", "-c", command, "bash", str(helper)], env=env,
                                capture_output=True, timeout=10, check=False)
        assert result.returncode == 0
    assert target.read_text() == "unchanged"
    assert marker.is_symlink()


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX mode semantics")
def test_failure_marker_is_created_once_with_private_mode(tmp_path):
    import os

    helper = SCRIPT.parent / "lib-hook-json.sh"
    marker = tmp_path / "remember-session-end-error"
    env = os.environ.copy()
    env.update(TMPDIR=str(tmp_path), _REMEMBER_HOOK_DETACHED_FAILURE="1")
    command = 'source "$1"; _remember_hook_json_failure "$2"'
    for reason in ("no supported Python interpreter", "input reader failed, or input invalid, too large, or timed out"):
        result = subprocess.run(["bash", "-c", command, "bash", str(helper), reason], env=env,
                                capture_output=True, timeout=10, check=False)
        assert result.returncode == 0
    assert marker.read_text().strip() == "SessionEnd flush skipped: no supported Python interpreter"
    assert marker.stat().st_mode & 0o777 == 0o600


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX shell and ownership semantics")
@pytest.mark.parametrize("content", [
    "SessionEnd flush skipped: no supported Python interpreter\n",
    "",
    "arbitrary untrusted content\n",
])
def test_doctor_reports_marker_without_reading_it(tmp_path, content):
    import os

    marker = tmp_path / "remember-session-end-error"
    marker.write_text(content)
    doctor = (SCRIPT.parent / "doctor.sh").read_text()
    block = doctor.split("# A detached failure marker is host-level evidence, not project-specific.\n", 1)[1].split("# ── SessionEnd liveness", 1)[0]
    env = os.environ.copy()
    env["TMPDIR"] = str(tmp_path)
    result = subprocess.run(["bash"], input=block.encode(), env=env, capture_output=True,
                            timeout=10, check=False)
    assert result.returncode == 0
    assert b"host-level SessionEnd diagnostic marker exists" in result.stdout
    assert content.encode() not in result.stdout if content else True


@pytest.mark.skipif(sys.platform == "win32", reason="POSIX symlink and executable paths")
def test_detached_missing_python_records_failure(tmp_path):
    import json
    import os
    import shutil
    import time

    root = SCRIPT.parent.parent
    project = tmp_path / "project"
    project.mkdir()
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    for name in ("bash", "nohup"):
        binary = shutil.which(name)
        assert binary
        (bin_dir / name).symlink_to(binary)
    marker = tmp_path / "remember-session-end-error"
    env = os.environ.copy()
    env.update(PATH=str(bin_dir), TMPDIR=str(tmp_path), CLAUDE_PROJECT_DIR=str(project),
               CLAUDE_CONFIG_DIR=str(tmp_path / "config"), CLAUDE_PLUGIN_ROOT=str(root))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED",
                "REMEMBER_SESSION_END_FOREGROUND", "REMEMBER_SESSION_END_DETACHED"):
        env.pop(key, None)
    result = subprocess.run([shutil.which("bash"), str(root / "scripts/session-end-hook.sh")],
                            input=json.dumps({"cwd": str(project)}).encode(), env=env,
                            capture_output=True, timeout=10, check=False)
    assert result.returncode == 0
    deadline = time.monotonic() + 5
    while (not marker.exists() or not marker.stat().st_size) and time.monotonic() < deadline:
        time.sleep(0.05)
    assert marker.read_text().strip() == "SessionEnd flush skipped: no supported Python interpreter"
    assert not (project / ".remember").exists()
