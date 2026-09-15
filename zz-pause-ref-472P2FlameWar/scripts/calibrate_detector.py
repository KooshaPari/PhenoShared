#!/usr/bin/env python3
"""Calibrate detector weights and thresholds for optimal performance.

This script performs grid search with cross-validation to find the optimal
combination of detector weights and classification threshold.
"""

from __future__ import annotations
import argparse
import json
import logging
import os
import sys

from src.calibration.runner import run
from src.utils.logger import setup_logger

# Optional progress bar
try:
    from tqdm import tqdm
except Exception:
    tqdm = None

# Quiet noisy loggers
COMPACT_PROGRESS = os.getenv("FWMS_COMPACT_PROGRESS", "1").lower() not in {
    "0", "false", "no"
}

if COMPACT_PROGRESS:
    for noisy_logger in (
        "httpx", "httpcore", "urllib3", "litellm",
        "src.llm", "src.detection"
    ):
        logging.getLogger(noisy_logger).setLevel(logging.WARNING)

logger = setup_logger(__name__)

USAGE = """
Usage:
  PYTHONPATH=. python scripts/calibrate_detector.py path/to/data.jsonl [--mode sample|hf]

JSONL format per line:
  {"label": 1, "comments": ["speaker: msg", "speaker: msg", ...]}
  or
  {"label": 0, "comments": [{"text": "..."}, {"text": "..."}]}
"""


def main():
    """CLI entry point."""
    parser = argparse.ArgumentParser(
        description="Calibrate FWMS detector weights and threshold",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Basic usage with JSONL
  python scripts/calibrate_detector.py data/labeled.jsonl

  # With SQLite database and LLM
  python scripts/calibrate_detector.py data/labeled.db --include-llm

  # Fine-grained search with caching
  python scripts/calibrate_detector.py data/labeled.db \\
    --weight-step 0.05 \\
    --cache-sqlite .calib_cache.db \\
    --out calib_result.json

  # Load results automatically in app
  export DETECTOR_CALIBRATION_JSON=calib_result.json
  python streamlit_app.py
        """
    )

    parser.add_argument(
        "data",
        type=str,
        help="Path to labeled data (.jsonl or .db)"
    )
    parser.add_argument(
        "--mode",
        type=str,
        default="sample",
        choices=["sample", "hf", "reddit"],
        help="Data format mode (default: sample)"
    )
    parser.add_argument(
        "--folds",
        type=int,
        default=5,
        help="Number of cross-validation folds (default: 5)"
    )
    parser.add_argument(
        "--weight-step",
        type=float,
        default=0.1,
        help="Grid search step size for weights (default: 0.1)"
    )
    parser.add_argument(
        "--include-llm",
        dest="include_llm",
        action="store_true",
        help="Force enable LLM detector"
    )
    parser.add_argument(
        "--no-llm",
        dest="include_llm",
        action="store_false",
        help="Force disable LLM detector"
    )
    parser.set_defaults(include_llm=None)
    parser.add_argument(
        "--cache",
        type=str,
        default=None,
        help="Path to JSON cache file (deprecated, use --cache-sqlite)"
    )
    parser.add_argument(
        "--cache-sqlite",
        dest="cache_sqlite",
        type=str,
        default=None,
        help="Path to SQLite cache file"
    )
    parser.add_argument(
        "--out",
        type=str,
        default=None,
        help="Path to save results JSON"
    )

    args = parser.parse_args()

    # Run calibration
    try:
        result = run(
            data_path=args.data,
            mode=args.mode,
            folds=args.folds,
            weight_step=args.weight_step,
            include_llm=args.include_llm,
            cache_path=args.cache,
            cache_sqlite=args.cache_sqlite,
            out_path=args.out,
        )
    except Exception:
        logger.exception("Calibration run failed")
        sys.exit(1)

    # Display results
    if result:
        logger.info(
            "Calibration summary:\\n%s",
            json.dumps(result, indent=2, ensure_ascii=False)
        )

        if args.out:
            abs_path = os.path.abspath(args.out)
            logger.info(
                "To auto-apply these weights, set environment variable:\\n"
                "  DETECTOR_CALIBRATION_JSON=%s\\n"
                "Optionally adjust:\\n"
                "  DETECTOR_CALIBRATION_MIN_IMPROVEMENT (default: 0.05)\\n"
                "  DETECTOR_CALIBRATION_ACCEPT_EQUAL (default: false)",
                abs_path
            )
        else:
            logger.info(
                "Use --out <path> to save results for auto-loading via "
                "DETECTOR_CALIBRATION_JSON"
            )


if __name__ == "__main__":
    main()
