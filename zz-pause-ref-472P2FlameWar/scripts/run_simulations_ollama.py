#!/usr/bin/env python3
"""
Run user simulations using local Ollama provider only.

Sets:
  - LLM provider to 'ollama' only
  - OLLAMA_MODEL to desired simulation model (often same as mediation model)

Example:
  OLLAMA_SIM_MODEL=qwen3:4b \
    python scripts/run_simulations_ollama.py -- --threads data/emotion_annotated_100.jsonl --mediations data/mediations.jsonl --output data/simulations.jsonl
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from typing import List


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(description="Run simulations with Ollama")
    parser.add_argument(
        "--model",
        type=str,
        default=os.environ.get("OLLAMA_SIM_MODEL", "").strip()
        or os.environ.get("OLLAMA_MEDIATION_MODEL", "").strip()
        or "qwen3:4b",
        help="Ollama model to use for persona simulation",
    )
    parser.add_argument(
        "passthrough",
        nargs=argparse.REMAINDER,
        help="Arguments to pass to scripts/generate_full_simulations.py after '--'",
    )
    args = parser.parse_args(argv)

    env = os.environ.copy()
    env["LLM_PROVIDER"] = "ollama"
    env["LLM_PROVIDER_PRIORITY"] = "ollama"
    env["OLLAMA_MODEL"] = args.model

    cmd = [sys.executable, "scripts/generate_full_simulations.py"]
    if args.passthrough:
        passthrough_args = [a for a in args.passthrough if a != "--"]
        cmd.extend(passthrough_args)

    print(f"OK: Using provider: ollama | simulation model: {args.model}")
    print("... Running:", " ".join(cmd))
    return subprocess.run(cmd, env=env).returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))


