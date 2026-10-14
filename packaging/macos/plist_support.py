"""Build and lint the HarnessDesk LaunchAgent property list."""

import plistlib
import shutil
import subprocess
from pathlib import Path
from typing import Optional


def build_launch_agent_plist(
    label: str,
    comment: str,
    binary: Path,
    config: Path,
    paths: dict,
    audience: Optional[str],
) -> dict:
    value = {
        "Label": label,
        "Comment": comment,
        "ProgramArguments": [str(binary), "serve", str(config)],
        "WorkingDirectory": str(config.parent),
        "RunAtLoad": True,
        "KeepAlive": True,
        "ThrottleInterval": 10,
        "ProcessType": "Background",
        "LimitLoadToSessionType": "Aqua",
        "StandardOutPath": str(paths["stdout"]),
        "StandardErrorPath": str(paths["stderr"]),
    }
    if audience is not None:
        value["EnvironmentVariables"] = {"HDESK_ACCESS_AUD": audience}
    return value


def lint_plist(path: Path) -> None:
    plutil = shutil.which("plutil")
    if not plutil:
        raise ValueError("plutil is required to validate the LaunchAgent plist")
    result = subprocess.run(
        [plutil, "-lint", str(path)], capture_output=True, text=True, check=False
    )
    if result.returncode != 0:
        raise ValueError("plutil rejected the generated LaunchAgent plist")
