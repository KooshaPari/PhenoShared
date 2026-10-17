#!/usr/bin/env python3
"""Validate ACP qualification from the Git index, never unstaged substitutes."""
import os
from pathlib import Path
import subprocess
import tempfile


def run(command, **kwargs):
    subprocess.run(command, check=True, **kwargs)


def main():
    run(["git", "diff", "--cached", "--check"])
    tree = subprocess.check_output(["git", "write-tree"], text=True).strip()
    print("ACP qualification staged tree: " + tree, flush=True)
    with tempfile.TemporaryDirectory(prefix="hdesk-staged-acp-") as directory:
        snapshot = Path(directory)
        run(["git", "checkout-index", "--all", "--prefix", str(snapshot) + "/"])
        # Do not let inherited Python paths substitute modules outside the index.
        env = os.environ.copy()
        env.pop("PYTHONPATH", None)
        env.pop("PYTHONHOME", None)
        run(["python3", "-I", "-m", "py_compile",
             "tools/qualification/isolated-acp.py",
             "tools/qualification/test_isolated_acp.py",
             "tools/qualification/check_staged_acp.py"], cwd=snapshot, env=env)
        run(["/usr/bin/xcrun", "clang", "-isysroot",
             "/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.sdk",
             "-Wall", "-Wextra", "-Werror", "-fsyntax-only",
             "tools/qualification/isolated-acp-probe.c"], cwd=snapshot, env=env)
        run(["python3", "-I", "-m", "unittest", "discover", "-s",
             "tools/qualification", "-p", "test_isolated_acp.py", "-v"],
            cwd=snapshot, env=env)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
