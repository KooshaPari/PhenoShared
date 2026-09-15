#!/usr/bin/env python3
"""
Run comparative analysis using local Ollama provider only.

This script sets the process environment to prefer Ollama exclusively and
sets the Ollama model to a mediation-appropriate model, then executes
scripts/run_comparative_analysis.py with any provided arguments.

Examples:
    # Use env defaults
    OLLAMA_MEDIATION_MODEL=llama3.2:3b-instruct \
    python scripts/run_comparative_analysis_ollama.py -- --csv-path data/Comp_Analysis_Data/reddit.csv --max-threads 50

    # Override model via flag
    python scripts/run_comparative_analysis_ollama.py --model llama3.2:3b-instruct -- --csv-path data/Comp_Analysis_Data/reddit.csv --max-threads 50
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from typing import List
from pathlib import Path


def main(argv: List[str]) -> int:
    # Load .env from repo root and config to populate OLLAMA_* defaults
    try:
        from dotenv import load_dotenv  # type: ignore
        repo_root = Path(__file__).resolve().parents[1]
        load_dotenv(repo_root / "config" / ".env")
        load_dotenv(repo_root / ".env", override=True)
    except Exception:
        pass

    parser = argparse.ArgumentParser(description="Run comparative analysis with Ollama")
    parser.add_argument(
        "--model",
        type=str,
        default=(os.environ.get("OLLAMA_MEDIATION_MODEL", "").strip()
                 or os.environ.get("OLLAMA_MODEL", "").strip()
                 or "llama3.2:3b-instruct-q8_0"),
        help="Ollama model to use for mediation generation",
    )
    parser.add_argument(
        "passthrough",
        nargs=argparse.REMAINDER,
        help="Arguments to pass to scripts/run_comparative_analysis.py after '--'",
    )
    args = parser.parse_args(argv)

    # Prepare environment limiting provider to ollama only
    env = os.environ.copy()
    env["LLM_PROVIDER"] = "ollama"
    env["LLM_PROVIDER_PRIORITY"] = "ollama"
    # Ensure LiteLLM router does not hijack provider selection when user's .env enables it
    env["LLM_ROUTER_USE_LITELLM"] = "false"
    # Ensure ensemble sticks to local-only if used
    env["BYZANTINE_ENSEMBLE_PROVIDERS"] = '["ollama"]'
    env["OLLAMA_MODEL"] = args.model
    env["OLLAMA_MEDIATION_MODEL"] = args.model
    # Helpful defaults for auto start/pull
    env.setdefault("OLLAMA_BASE_URL", "http://localhost:11434")
    env.setdefault("OLLAMA_AUTO_START", "true")
    env.setdefault("OLLAMA_AUTO_PULL", "true")
    env.setdefault("OLLAMA_START_TIMEOUT", "25")
    env.setdefault("OLLAMA_JUDGE_MODEL", "qwen3:4b")

    # Launch underlying comparative analysis script from repo root
    cmd = [sys.executable, "scripts/run_comparative_analysis.py"]
    if args.passthrough:
        # Expect a leading '--' before passthrough as per argparse semantics
        passthrough_args = [a for a in args.passthrough if a != "--"]
        cmd.extend(passthrough_args)

    print(f"INFO: Using provider: ollama | model: {args.model}", flush=True)
    print("... Running:", " ".join(cmd), flush=True)
    return subprocess.run(cmd, env=env).returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

