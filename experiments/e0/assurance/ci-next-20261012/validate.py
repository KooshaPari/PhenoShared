"""Offline structural and mocked control-flow checks; no external scanner/API access."""
import difflib
import os
from pathlib import Path
import subprocess
import tempfile
import yaml

ROOT = Path(__file__).resolve().parent
for path in (ROOT / "patched").rglob("*"):
    if not path.is_file():
        continue
    relative = path.relative_to(ROOT / "patched")
    old = (ROOT / "original" / relative).read_text()
    new = path.read_text()
    (ROOT / (path.name + ".patch")).write_text("".join(difflib.unified_diff(
        old.splitlines(True), new.splitlines(True),
        fromfile="a/" + str(relative), tofile="b/" + str(relative))))
    if path.suffix in (".yml", ".yaml"):
        yaml.safe_load(new)

trunk = yaml.safe_load((ROOT / "patched/.github/workflows/trunk-check.yml").read_text())
steps = trunk["jobs"]["trunk-check"]["steps"]
assert len(steps) == 2
assert trunk["permissions"] == {"contents": "read", "checks": "write"}
assert steps[-1]["uses"].endswith("@04ba50e7658c81db7356da96657e6e77f220bfa3")
assert set(steps[-1]["with"]) == {"post-init"}
post_init = steps[-1]["with"]["post-init"]
for event, expected in [("pull_request", ""), ("push", ""), ("schedule", "upgrade\n")]:
    script = post_init.replace("${{ github.event_name }}", event)
    subprocess.run(["bash", "-n"], input=script, text=True, check=True)
    with tempfile.TemporaryDirectory() as folder:
        executable = Path(folder) / "trunk"
        executable.write_text('#!/bin/bash\nprintf "%s\\n" "$*"\n')
        executable.chmod(0o755)
        result = subprocess.run(["bash", "-e"], input=script, text=True, capture_output=True,
                                env={"TRUNK_PATH": str(executable)})
        assert result.returncode == 0
        assert result.stdout == expected
        if event == "schedule":
            executable.write_text("#!/bin/bash\nexit 37\n")
            result = subprocess.run(["bash", "-e"], input=script, text=True,
                                    env={"TRUNK_PATH": str(executable)})
            assert result.returncode == 37

workflow = yaml.safe_load((ROOT / "patched/.github/workflows/security-guard.yml").read_text())
guard_steps = workflow["jobs"]["guard"]["steps"]
args = guard_steps[-1]["with"]["extra_args"]
assert "--all-files" in args
assert "--hook-stage pre-commit" in args
assert "show-secrets" not in args
assert guard_steps[-1]["env"]["GITGUARDIAN_EXIT_ZERO"] == "false"
assert guard_steps[-1]["env"]["GITGUARDIAN_FAIL_ON_SERVER_ERROR"] == "true"
preflight = guard_steps[1]["run"]
subprocess.run(["bash", "-n"], input=preflight, text=True, check=True)
assert subprocess.run(["bash", "-e"], input=preflight, text=True,
                      capture_output=True, env={}).returncode == 1

guard = (ROOT / "patched/.github/scripts/security-guard.sh").read_text()
subprocess.run(["bash", "-n"], input=guard, text=True, check=True)
with tempfile.TemporaryDirectory() as folder:
    mock = Path(folder)
    git = mock / "git"
    git.write_text('#!/bin/bash\nif [ "$1" = "rev-parse" ]; then pwd; fi\n')
    git.chmod(0o755)
    scanner = mock / "ggshield"
    scanner.write_text('#!/bin/bash\nprintf "%s\\n" "$*" > "$CALL_RECORD"\nexit "${MOCK_SCAN_EXIT:-0}"\n')
    scanner.chmod(0o755)
    record = mock / "calls"
    env = {"PATH": folder + ":/usr/bin:/bin", "CALL_RECORD": str(record), "GITHUB_ACTIONS": "true"}
    result = subprocess.run(["bash"], input=guard, text=True, capture_output=True, env=env)
    assert result.returncode == 1
    assert not record.exists()
    env["GITGUARDIAN_API_KEY"] = "synthetic-do-not-print"
    result = subprocess.run(["bash"], input=guard, text=True, capture_output=True, env=env)
    assert result.returncode == 0
    assert record.read_text() == "secret scan ci --fail-on-server-error\n"
    assert "synthetic-do-not-print" not in result.stdout + result.stderr
    env["MOCK_SCAN_EXIT"] = "42"
    result = subprocess.run(["bash"], input=guard, text=True, capture_output=True, env=env)
    assert result.returncode == 42
    env["GITHUB_ACTIONS"] = "false"
    env["MOCK_SCAN_EXIT"] = "0"
    result = subprocess.run(["bash"], input=guard, text=True, capture_output=True, env=env)
    assert result.returncode == 0
    assert record.read_text() == "secret scan pre-commit\n"
print("PASS: YAML, supported action input shape, schedule-only upgrade, upgrade failure propagation, all-file hook selection, missing-auth rejection, CI/local scan routing, scanner failure propagation, and no mocked API-key output.")

