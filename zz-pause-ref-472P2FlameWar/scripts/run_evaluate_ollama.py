#!/usr/bin/env python3
"""
Run mediation evaluation using local Ollama provider only.

This configures:
  - LLM provider to 'ollama' with no fallbacks
  - Ensemble judge providers to ['ollama'] (for MultiModelJudge)
  - OLLAMA_MODEL to a judge-appropriate model

Examples:
  # Use env defaults
  OLLAMA_JUDGE_MODEL=qwen3:4b \
    python scripts/run_evaluate_ollama.py -- --limit 50 --export-charts

  # Override model via flag
  python scripts/run_evaluate_ollama.py --model qwen3:4b -- --limit 25 --no-persona-sim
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

    parser = argparse.ArgumentParser(description="Run evaluation with Ollama-only judge")
    parser.add_argument(
        "--model",
        type=str,
        default=(os.environ.get("OLLAMA_JUDGE_MODEL", "").strip()
                 or os.environ.get("OLLAMA_MODEL", "").strip()
                 or "qwen3:4b"),
        help="Ollama model to use for judge/evaluation",
    )
    parser.add_argument(
        "passthrough",
        nargs=argparse.REMAINDER,
        help="Arguments to pass to scripts/evaluate_mediations.py after '--'",
    )
    args = parser.parse_args(argv)

    env = os.environ.copy()
    env["LLM_PROVIDER"] = "ollama"
    env["LLM_PROVIDER_PRIORITY"] = "ollama"
    # Prevent LiteLLM router from overriding local-only execution
    env["LLM_ROUTER_USE_LITELLM"] = "false"
    # Pydantic parses list fields from JSON; provide JSON array for reliability
    env["BYZANTINE_ENSEMBLE_PROVIDERS"] = '["ollama"]'
    env["OLLAMA_MODEL"] = args.model
    env["OLLAMA_JUDGE_MODEL"] = args.model

    cmd = [sys.executable, "scripts/evaluate_mediations.py"]
    if args.passthrough:
        passthrough_args = [a for a in args.passthrough if a != "--"]
        cmd.extend(passthrough_args)

    print(f"... Using provider: ollama | judge model: {args.model}")
    print("OK: Running:", " ".join(cmd))
    return subprocess.run(cmd, env=env).returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))


