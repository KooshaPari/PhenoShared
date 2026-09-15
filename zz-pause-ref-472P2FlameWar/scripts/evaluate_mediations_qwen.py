#!/usr/bin/env python3
"""
Evaluate mediations using Qwen/Qwen3-4B (HF) as LLM-as-a-Judge.

Inputs:
    --input: mediations file from previous step (.jsonl or .json array)
    --input-dir (optional): root of Test_Data to reconstruct conversations

Outputs:
    --output: JSON array with post_id and per-mode (judgment/steering)
    scores (1-5) and rationales for quality, fairness, effectiveness, neutrality.
"""
from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Tuple

import sys
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.evaluation.qwen_judge import batch_evaluate_mediations 
from src.evaluation.io_utils import (
    read_mediations_file,
    prepare_threads_and_mediations,
    validate_evaluation_results,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

import os

def _read_input_mediations(path: str) -> List[Dict[str, Any]]:
    return read_mediations_file(path)

def _flatten_test_data_thread(obj: Dict[str, Any]) -> Dict[str, Any]:
    from src.evaluation.io_utils import flatten_test_data_thread as _f  # local alias
    return _f(obj)

def _reconstruct_thread_from_dir(thread_id: str, root_dir: Path) -> Dict[str, Any] | None:
    from src.evaluation.io_utils import reconstruct_thread_from_dir as _r
    return _r(thread_id, root_dir)

def _prepare_threads_and_mediations(rows: List[Dict[str, Any]], input_dir: str | None) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    return prepare_threads_and_mediations(rows, input_dir)

def _emit_output(results: List[Dict[str, Any]], out_path: str) -> None:
    """
    Convert internal evaluation shape to required deliverable:
    - One JSON object per post/thread combining judgment and steering
    - Adds overall_mediation_score = mean(judgment.overall_score, steering.overall_score) when both present
    """
    by_post: Dict[str, Dict[str, Any]] = {}
    for res in results:
        post_id = res.get("thread_id")
        if not post_id:
            continue

        entry = by_post.setdefault(
            post_id,
            {
                "post_id": post_id,
                "judgment": None,
                "steering": None,
                "overall_mediation_score": None,
            },
        )
        ev = res.get("evaluations", {})

        for mode in ("judgment", "steering"):
            m = ev.get(mode)
            if not isinstance(m, dict):
                continue
            entry[mode] = {
                "quality": m.get("quality", {}),
                "fairness": m.get("fairness", {}),
                "effectiveness": m.get("effectiveness", {}),
                "neutrality": m.get("neutrality", {}),
                "overall_score": m.get("overall_score"),
                "metadata": m.get("metadata", {}),
            }

        # Compute overall score.
        judge = entry.get("judgment") or {}
        steer = entry.get("steering") or {}
        try:
            judgeScore = float(judge.get("overall_score")) if isinstance(judge.get("overall_score"), (int, float)) else None
            steerScore = float(steer.get("overall_score")) if isinstance(steer.get("overall_score"), (int, float)) else None
            if judgeScore is not None and steerScore is not None:
                entry["overall_mediation_score"] = round((judgeScore + steerScore) / 2.0, 2)
        except Exception:
            pass

    out_rows = list(by_post.values())

    out_file = Path(out_path)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    with out_file.open("w", encoding="utf-8") as f:
        json.dump(out_rows, f, indent=2, ensure_ascii=False)
    logger.info("OK: Saved %d evaluations to %s", len(out_rows), out_path)

def main():
    # Load .env to pick up OLLAMA_* and other defaults, mirroring other wrappers
    try:
        from dotenv import load_dotenv  # type: ignore
        repo_root = Path(__file__).resolve().parents[1]
        load_dotenv(repo_root / "config" / ".env")
        load_dotenv(repo_root / ".env", override=True)
    except Exception:
        pass

    parser = argparse.ArgumentParser(description="Evaluate mediations with Qwen/Qwen3-4B judge")
    parser.add_argument("--input", required=True, help="Mediations file (.jsonl or .json)")
    parser.add_argument("--output", default="data/qwen_judge_scores.json", help="Output JSON file (array)")
    parser.add_argument("--input-dir", default=None, help="Root of Test_Data (optional for conversation reconstruction)")
    parser.add_argument("--limit", type=int, default=None, help="Evaluate only first N rows")
    parser.add_argument("--use-demonstrations", action="store_true", help="Use few-shot examples")
    parser.add_argument("--use-rubrics", action="store_true", help="Use rubric hints")
    parser.add_argument("--backend", choices=["auto", "ollama", "hf"], default="auto", help="Judge backend (default: auto)")
    parser.add_argument("--validate", action="store_true", help="Validate that all scores are integers 1-5 and rationales are non-empty")
    parser.add_argument("--fail-on-invalid", action="store_true", help="Exit non-zero if any invalid evaluation blocks are found")
    args = parser.parse_args()

    # Select backend
    backend = args.backend
    if backend == "auto":
        if (os.environ.get("LLM_PROVIDER", "").strip().lower() == "ollama") or os.environ.get("OLLAMA_JUDGE_MODEL"):
            backend = "ollama"
        else:
            backend = "hf"
    os.environ["JUDGE_BACKEND"] = backend
    
    # If using Ollama backend, set helpful defaults for auto start/pull (mirrors run_mediations_ollama.py)
    if backend == "ollama":
        os.environ.setdefault("OLLAMA_BASE_URL", "http://localhost:11434")
        os.environ.setdefault("OLLAMA_AUTO_START", "true")
        os.environ.setdefault("OLLAMA_AUTO_PULL", "true")
        os.environ.setdefault("OLLAMA_START_TIMEOUT", "25")

    logger.info("Judge backend selected: %s", backend)

    logger.info("Loading mediations from %s", args.input)
    rows = _read_input_mediations(args.input)
    if args.limit:
        rows = rows[: args.limit]
    logger.info("Loaded %d mediations", len(rows))

    logger.info("Preparing threads and mediations...")
    threads, mediations = _prepare_threads_and_mediations(rows, args.input_dir)
    logger.info("Prepared %d thread/mediation pairs", len(threads))

    logger.info("Running Qwen judge...")
    results = batch_evaluate_mediations(
        threads,
        mediations,
        use_demonstrations=args.use_demonstrations,
        use_rubrics=args.use_rubrics,
        progress_callback=lambda c, t, tid: logger.info("%d/%d: %s", c, t, tid),
    )
    logger.info("Judge complete: %d evaluations", len(results))

    if args.validate:
        ok, bad = validate_evaluation_results(results)
        logger.info("Evaluation validation: %d OK, %d invalid", ok, bad)
        if args.fail_on_invalid and bad > 0:
            logger.error("Failing due to invalid evaluations (%d).", bad)
            sys.exit(2)

    logger.info("Writing output...")
    _emit_output(results, args.output)
    logger.info("All done.")

if __name__ == "__main__":
    main()
