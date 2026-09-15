from __future__ import annotations
import json
from pathlib import Path
from typing import List, Dict, Any

from src.utils.logger import setup_logger

from src.data.adapters.hf_reddit import get_threads_hf


logger = setup_logger(__name__)


def main(limit: int = 20, out_path: str = "data/processed/hf_sample.jsonl") -> int:
    logger.info("Exporting Hugging Face sample | limit=%s | out=%s", limit, out_path)
    try:
        threads: List[Dict[str, Any]] = get_threads_hf(limit)
    except Exception as exc:  # pragma: no cover - dataset/network dependent
        logger.exception("Failed to fetch threads from Hugging Face: %s", exc)
        return 1

    out = Path(out_path)
    try:
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("w", encoding="utf-8") as f:
            for t in threads:
                f.write(json.dumps(t, ensure_ascii=False) + "\n")
    except OSError as exc:
        logger.error("Failed to write sample threads to %s: %s", out, exc)
        return 1

    logger.info("Wrote %s threads to %s", len(threads), out)
    return 0


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--limit", type=int, default=20)
    p.add_argument("--out", type=str, default="data/processed/hf_sample.jsonl")
    args = p.parse_args()
    exit_code = main(limit=args.limit, out_path=args.out)
    raise SystemExit(exit_code)
