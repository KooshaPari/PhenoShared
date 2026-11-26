import json
import os
import shlex
import subprocess

import pytest

from ._bash_runner import resolve_bash
from .test_stdin_extractor_top_level_wins_447 import _extract_function
from .test_post_tool_backslash_transcript_basename_1034 import _assert_sidecar_written, _fixture, _fwd

BASH = resolve_bash()
pytestmark = pytest.mark.skipif(BASH is None, reason="no usable bash")

EXTRACTORS = [
    ("scripts/session-start-hook.sh", "_stdin_json_string_into", True, True),
    ("scripts/session-end-hook.sh", "_stdin_json_string", True, False),
    ("scripts/post-tool-hook.sh", "_stdin_json_string_into", True, True),
    ("scripts/capture-gap-check.sh", "_stdin_json_string_into", True, True),
    ("scripts/user-prompt-hook.sh", "_stdin_cwd", False, False),
    ("scripts/user-prompt-hook.sh", "_stdin_cwd_into", False, True),
]


def run_extractor(extractor, raw, path=None):
    script, func, keyed, into = extractor
    args = (["OUT_VALUE"] if into else []) + (["cwd"] if keyed else []) + [raw]
    command = func + " " + " ".join(shlex.quote(arg) for arg in args) + " || exit 9\n"
    if into:
        command += 'printf %s "$OUT_VALUE"\n'
    env = os.environ.copy()
    if path is not None:
        env["PATH"] = str(path)
    return subprocess.run(
        [BASH], input=(_extract_function(script, func) + "\n" + command).encode("utf-8"),
        capture_output=True, env=env, timeout=20, check=False,
    )


@pytest.mark.parametrize("extractor", EXTRACTORS)
@pytest.mark.parametrize("value", ["/tmp/\u03bb", "/tmp/\U0001f600", '/tmp/a"b', "/tmp/a\tb", "/tmp/a\nb\r\f\b", "C:\\users\\work"])
def test_json_escapes_decode(extractor, value):
    result = run_extractor(extractor, json.dumps({"cwd": value}))
    assert result.returncode == 0, result.stderr
    assert result.stdout.decode("utf-8") == value


@pytest.mark.parametrize("extractor", EXTRACTORS)
def test_mixed_raw_and_escaped_unicode(extractor):
    raw = '{"cwd":"/tmp/\u03bb/\\u03bb"}'
    result = run_extractor(extractor, raw)
    assert result.returncode == 0, result.stderr
    assert result.stdout.decode("utf-8") == "/tmp/\u03bb/\u03bb"


@pytest.mark.parametrize("extractor", EXTRACTORS)
@pytest.mark.parametrize("raw", [r'{"cwd":"\uZZZZ"}', r'{"cwd":"\uD800"}', r'{"cwd":"\u0000"}', r'{"cwd":"bad\q"}', '{"cwd":"bad\tvalue"}', '{"cwd":"unterminated'])
def test_invalid_or_unrepresentable_strings_fail(extractor, raw):
    assert run_extractor(extractor, raw).returncode == 9


@pytest.mark.parametrize("extractor", EXTRACTORS)
def test_missing_decoder_fails_closed_but_plain_windows_path_works(extractor, tmp_path):
    assert run_extractor(extractor, r'{"cwd":"\u03bb"}', tmp_path).returncode == 9
    value = "C:\\work\\proj"
    result = run_extractor(extractor, json.dumps({"cwd": value}), tmp_path)
    assert result.returncode == 0
    assert result.stdout.decode("utf-8") == value


@pytest.mark.parametrize("extractor", [EXTRACTORS[0], EXTRACTORS[3]])
def test_complete_escaped_value_before_truncated_multibyte_suffix(extractor):
    prefix = r'{"cwd":"\u03bb","tail":"'
    raw = prefix + "a" * (4095 - len(prefix.encode("utf-8"))) + "\u03bb" + '"}'
    result = run_extractor(extractor, raw)
    assert result.returncode == 0, result.stderr
    assert result.stdout.decode("utf-8") == "\u03bb"


@pytest.mark.parametrize("directory", ["\u03bb", "\U0001f600"])
def test_full_post_tool_accepts_escaped_unicode_transcript_path(tmp_path, directory):
    case = tmp_path / directory
    case.mkdir()
    home, project, remember, transcript = _fixture(case)
    config = case / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(__import__("pathlib").Path(__file__).resolve().parent.parent),
               TMPDIR=str(case))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    payload = {"transcript_path": _fwd(transcript), "session_id": "0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0",
               "hook_event_name": "PostToolUse", "tool_name": "Read"}
    result = subprocess.run([BASH, _fwd(__import__("pathlib").Path(__file__).resolve().parent.parent / "scripts/post-tool-hook.sh")],
                            input=json.dumps(payload).encode(), env=env, capture_output=True,
                            timeout=120, check=False)
    _assert_sidecar_written(remember, transcript, result)


@pytest.mark.parametrize("extractor", EXTRACTORS)
def test_raw_del_is_valid_json_string(extractor):
    result = run_extractor(extractor, '{"cwd":"/tmp/a\x7fb"}')
    assert result.returncode == 0, result.stderr
    assert result.stdout == b"/tmp/a\x7fb"


@pytest.mark.parametrize("script", ["session-start-hook.sh", "session-end-hook.sh", "post-tool-hook.sh", "user-prompt-hook.sh"])
@pytest.mark.parametrize("field", ["cwd", "session_id", "transcript_path", "source", "reason"])
def test_full_hook_does_not_fallback_on_invalid_cwd(tmp_path, script, field):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path), REMEMBER_SESSION_END_FOREGROUND="1")
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    result = subprocess.run([BASH, _fwd(root / "scripts" / script)],
                            input=('{"' + field + '":"\\uZZZZ"}').encode(), env=env,
                            capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert not (project / ".remember").exists()


@pytest.mark.parametrize("extractor", EXTRACTORS)
def test_invalid_and_missing_have_distinct_status(extractor):
    script, func, keyed, into = extractor
    for raw, expected in [(r'{"cwd":"\uZZZZ"}', 2), ('{}', 1)]:
        args = (["OUT_VALUE"] if into else []) + (["cwd"] if keyed else []) + [raw]
        command = func + " " + " ".join(shlex.quote(arg) for arg in args) + "\nexit $?\n"
        result = subprocess.run([BASH], input=(_extract_function(script, func) + "\n" + command).encode(),
                                capture_output=True, timeout=20, check=False)
        assert result.returncode == expected


@pytest.mark.parametrize("raw", [
    '{"message":"cwd","cwd":"/tmp/right"}',
    '{"nested":{"cwd":"/tmp/wrong"},"cwd":"/tmp/right"}',
    '{"source":null,"reason":null,"cwd":"/tmp/right"}',
])
def test_structural_parser_selects_top_level_and_accepts_null(raw):
    from pathlib import Path

    parser = Path(__file__).resolve().parent.parent / "scripts/hook-json-fields.py"
    result = subprocess.run(["python3", str(parser)], input=raw.encode(), capture_output=True, check=False)
    assert result.returncode == 0, result.stderr
    assert b"_RHJ_CWD=/tmp/right" in result.stdout


@pytest.mark.parametrize("script", ["session-start-hook.sh", "session-end-hook.sh", "post-tool-hook.sh", "user-prompt-hook.sh"])
def test_full_hook_without_decoder_makes_no_store(tmp_path, script):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    empty_path = tmp_path / "bin"
    empty_path.mkdir()
    env = os.environ.copy()
    env.update(PATH=str(empty_path), CLAUDE_PROJECT_DIR=str(project),
               CLAUDE_CONFIG_DIR=str(tmp_path / "config"), CLAUDE_PLUGIN_ROOT=str(root),
               TMPDIR=str(tmp_path), REMEMBER_SESSION_END_FOREGROUND="1")
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    result = subprocess.run([BASH, _fwd(root / "scripts" / script)], input=b'{"cwd":"/tmp"}',
                            env=env, capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert not (project / ".remember").exists()


def test_session_end_accepts_null_reason_and_nested_cwd(tmp_path):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path),
               REMEMBER_SESSION_END_FOREGROUND="1")
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    payload = {"nested": {"cwd": "/does-not-exist"}, "message": "cwd",
               "cwd": str(project), "reason": None}
    result = subprocess.run([BASH, _fwd(root / "scripts/session-end-hook.sh")],
                            input=json.dumps(payload).encode(), env=env,
                            capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert (project / ".remember").is_dir(), result.stderr


def test_shell_assignment_preserves_quotes_without_evaluation(tmp_path):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    marker = tmp_path / "executed"
    value = "a'$(touch " + str(marker) + ")\nend"
    raw = json.dumps({"reason": value})
    command = ("_HOOK_DIR=" + shlex.quote(str(root / "scripts")) + "\n"
               "source \"$_HOOK_DIR/lib-hook-json.sh\"\n"
               "_remember_read_hook_json 8388608 || exit 4\n"
               "printf %s \"$_RHJ_REASON\"\n")
    result = subprocess.run([BASH, "-c", command], input=raw.encode(), capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert result.stdout.decode() == value
    assert not marker.exists()


@pytest.mark.parametrize("script", ["session-start-hook.sh", "session-end-hook.sh", "post-tool-hook.sh", "user-prompt-hook.sh"])
@pytest.mark.parametrize("control", [b"\n", b"\x00"])
def test_full_hook_rejects_raw_controls_before_store(tmp_path, script, control):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path), REMEMBER_SESSION_END_FOREGROUND="1")
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    payload = b'{"cwd":"/tmp/bad' + control + b'value"}'
    result = subprocess.run([BASH, _fwd(root / "scripts" / script)], input=payload, env=env,
                            capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert not (project / ".remember").exists()


@pytest.mark.parametrize("invalid", [False, True])
def test_detached_session_end_reads_original_stdin(tmp_path, invalid):
    import time
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED",
                "REMEMBER_SESSION_END_FOREGROUND", "REMEMBER_SESSION_END_DETACHED"):
        env.pop(key, None)
    payload = b'{"cwd":"bad\x00value"}' if invalid else json.dumps({"cwd": str(project), "reason": None}).encode()
    started = time.monotonic()
    result = subprocess.run([BASH, _fwd(root / "scripts/session-end-hook.sh")], input=payload,
                            env=env, capture_output=True, timeout=10, check=False)
    assert result.returncode == 0, result.stderr
    assert time.monotonic() - started < 1.5
    if invalid:
        deadline = time.monotonic() + 10
        markers = []
        while time.monotonic() < deadline:
            markers = list(tmp_path.glob("remember-session-end-error"))
            if markers and markers[0].stat().st_size:
                break
            time.sleep(0.05)
        assert len(markers) == 1
        assert "input reader failed, or input invalid, too large, or timed out" in markers[0].read_text()
        assert not (project / ".remember").exists()
    else:
        deadline = time.monotonic() + 5
        while not (project / ".remember").is_dir() and time.monotonic() < deadline:
            time.sleep(0.05)
        assert (project / ".remember").is_dir()


def test_session_start_accepts_valid_payload_over_listener_cap(tmp_path):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    payload = json.dumps({"cwd": str(project), "source": "startup", "tail": "x" * 40000}).encode()
    result = subprocess.run([BASH, _fwd(root / "scripts/session-start-hook.sh")], input=payload,
                            env=env, capture_output=True, timeout=30, check=False)
    assert result.returncode == 0, result.stderr
    assert (project / ".remember").is_dir(), result.stderr


@pytest.mark.skipif(os.name == "nt", reason="POSIX executable shim")
def test_failed_interpreter_that_consumes_input_is_not_retried(tmp_path):
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    shim_dir = tmp_path / "bin"
    shim_dir.mkdir()
    marker = tmp_path / "consumed"
    shim = shim_dir / "python3"
    shim.write_text("#!/bin/bash\nif [ \"$1\" = -V ]; then echo Python 3.9.0; exit 0; fi\ncat > \"$SHIM_MARKER\"\nexit 3\n")
    shim.chmod(0o755)
    env = os.environ.copy()
    env.update(PATH=str(shim_dir) + os.pathsep + env["PATH"], SHIM_MARKER=str(marker),
               CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(tmp_path / "config"),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED"):
        env.pop(key, None)
    payload = json.dumps({"cwd": str(project)}).encode()
    result = subprocess.run([BASH, _fwd(root / "scripts/post-tool-hook.sh")],
                            input=payload, env=env, capture_output=True, timeout=30, check=False)
    assert result.returncode == 0
    assert marker.read_bytes() == payload
    assert not (project / ".remember").exists()


def test_detached_session_end_consumes_input_after_parent_exits(tmp_path):
    import time
    from pathlib import Path

    root = Path(__file__).resolve().parent.parent
    project = tmp_path / "project"
    project.mkdir()
    config = tmp_path / "config"
    config.mkdir()
    env = os.environ.copy()
    env.update(CLAUDE_PROJECT_DIR=str(project), CLAUDE_CONFIG_DIR=str(config),
               CLAUDE_PLUGIN_ROOT=str(root), TMPDIR=str(tmp_path))
    for key in ("REMEMBER_DIR", "REMEMBER_NESTED_SUMMARIZER", "REMEMBER_HOOK_CWD",
                "REMEMBER_TRANSCRIPT_PATH", "_LIB_MEMORY_DIR_LOADED",
                "REMEMBER_SESSION_END_FOREGROUND", "REMEMBER_SESSION_END_DETACHED"):
        env.pop(key, None)
    payload = json.dumps({"cwd": str(project), "reason": None}).encode()
    child = subprocess.Popen([BASH, _fwd(root / "scripts/session-end-hook.sh")],
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
    child.stdin.write(payload[:1])
    child.stdin.flush()
    assert child.wait(timeout=5) == 0
    child.stdin.write(payload[1:])
    child.stdin.close()
    child.stdout.close()
    child.stderr.close()
    deadline = time.monotonic() + 15
    while not (project / ".remember").is_dir() and time.monotonic() < deadline:
        time.sleep(0.05)
    assert (project / ".remember").is_dir()
