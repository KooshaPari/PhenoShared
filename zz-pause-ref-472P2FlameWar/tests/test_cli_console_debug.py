import subprocess
import sys
import os


def test_console_detect_heuristic_debug_runs():
    cmd = [sys.executable, "scripts/console_detect.py", "--mode", "heuristic", "--debug"]
    input_text = "A: hello\nB: you're an idiot\n"
    env = os.environ.copy()
    env.setdefault("FWMS_LOG_LEVEL", "INFO")
    # Ensure local src/ is importable
    env["PYTHONPATH"] = os.getcwd() + (os.pathsep + env["PYTHONPATH"] if "PYTHONPATH" in env else "")
    proc = subprocess.run(cmd, input=input_text.encode("utf-8"), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, cwd=os.getcwd(), timeout=30)
    out = proc.stdout.decode("utf-8", errors="ignore")
    assert proc.returncode == 0
    assert "Heuristic/LLM (auto):" in out
    assert "is_flame_war" in out

