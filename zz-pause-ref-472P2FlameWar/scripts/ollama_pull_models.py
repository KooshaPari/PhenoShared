#!/usr/bin/env python3
"""
Pull required Ollama models locally to avoid remote API usage.

Usage:
  python scripts/ollama_pull_models.py --model qwen3:4b --also llama3.2:3b-instruct
  # or rely on env:
  OLLAMA_MEDIATION_MODEL=llama3.2:3b-instruct OLLAMA_JUDGE_MODEL=qwen3:4b \
    python scripts/ollama_pull_models.py
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from typing import List


def pull(model: str) -> int:
    """Pull a single Ollama model; returns subprocess return code."""
    if not model:
        return 0
    print(f"... Pulling Ollama model: {model}")
    try:
        return subprocess.run(["ollama", "pull", model], check=False).returncode
    except FileNotFoundError:
        print("X: 'ollama' CLI not found. Install Ollama and ensure it is on PATH.")
        return 1


def main(argv: List[str]) -> int:
    p = argparse.ArgumentParser(description="Pull Ollama models locally")
    p.add_argument("--model", action="append", help="Model to pull (repeatable)")
    p.add_argument("--also", action="append", help="Additional model(s) to pull")
    args = p.parse_args(argv)

    # Collect models from args or env
    models: List[str] = []
    if args.model:
        models.extend(args.model)
    if args.also:
        models.extend(args.also)

    # From env fallbacks
    for env_key in ("OLLAMA_MEDIATION_MODEL", "OLLAMA_JUDGE_MODEL", "OLLAMA_MODEL"):
        val = os.environ.get(env_key, "").strip()
        if val:
            models.append(val)
    # Also support a JSON array or CSV in OLLAMA_BYZANTINE_MODELS
    byz_raw = os.environ.get("OLLAMA_BYZANTINE_MODELS", "").strip()
    if byz_raw:
        try:
            if byz_raw.startswith("["):
                arr = json.loads(byz_raw)
                for m in arr:
                    if isinstance(m, str) and m.strip():
                        models.append(m.strip())
            else:
                models.extend([m.strip() for m in byz_raw.split(",") if m.strip()])
        except Exception:
            models.extend([m.strip() for m in byz_raw.split(",") if m.strip()])

    # Deduplicate
    dedup = []
    for m in models:
        if m and m not in dedup:
            dedup.append(m)

    if not dedup:
        print("!: No models specified. Use --model or set OLLAMA_MEDIATION_MODEL / OLLAMA_JUDGE_MODEL.")
        return 0

    rc = 0
    for m in dedup:
        rc |= pull(m)
    if rc == 0:
        print("OK:Ollama models pulled successfully.")
    return rc


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))


