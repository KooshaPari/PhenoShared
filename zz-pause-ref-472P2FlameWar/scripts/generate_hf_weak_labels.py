#!/usr/bin/env python3
"""Generate weak labels from HuggingFace Reddit dataset.

This script processes Reddit threads from HuggingFace datasets and generates
weak labels using heuristic and LLM-based detection methods.
"""

from __future__ import annotations
import json
import logging
import os

from src.data.generation.processor import generate, generate_pipelined
from src.utils.logger import setup_logger

logger = setup_logger(__name__)

# Optional progress bar
try:
    from tqdm import tqdm  # type: ignore
except Exception:
    tqdm = None  # type: ignore

# Quiet noisy third-party loggers so the tqdm bar stays readable.
COMPACT_PROGRESS = os.getenv("FWMS_COMPACT_PROGRESS", "1").lower() not in {"0", "false", "no"}
if COMPACT_PROGRESS:
    for noisy_logger in (
        "httpx",
        "httpcore",
        "urllib3",
        "litellm",
        "src.llm",
        "src.detection",
    ):
        logging.getLogger(noisy_logger).setLevel(logging.WARNING)


def main() -> None:
    """Main CLI entry point."""
    import argparse
    p = argparse.ArgumentParser(
        description="Generate weak labels from HuggingFace Reddit dataset"
    )
    p.add_argument("--out", type=str, default="data/labeled_hf_weak_4k.jsonl", 
                   help="Output path (.jsonl or .db)")
    p.add_argument("--export-jsonl", type=str, default=None, 
                   help="Also export to JSONL (if output is .db)")
    p.add_argument("--pos-target", dest="pos_target", type=int, default=2000,
                   help="Target number of positive examples")
    p.add_argument("--neg-target", dest="neg_target", type=int, default=2000,
                   help="Target number of negative examples")
    p.add_argument("--pos-thr", dest="pos_thr", type=float, default=0.80,
                   help="Positive threshold (above this is a flame war)")
    p.add_argument("--neg-thr", dest="neg_thr", type=float, default=0.20,
                   help="Negative threshold (below this is not a flame war)")
    p.add_argument("--strict", action="store_true", default=True,
                   help="Enable strict validation (default)")
    p.add_argument("--no-strict", dest="strict", action="store_false",
                   help="Disable strict validation")
    p.add_argument("--attempts", type=int, default=2,
                   help="Number of attempts to fetch threads")
    p.add_argument("--scan-cap", dest="scan_cap", type=int, default=50000,
                   help="Maximum number of threads to scan")
    p.add_argument("--include-llm", action="store_true",
                   help="Include LLM-based detection")
    p.add_argument("--no-llm", dest="include_llm", action="store_false", default=False,
                   help="Disable LLM-based detection (default)")
    p.add_argument("--per-round-limit", type=int, default=1000,
                   help="Max threads to request per round from HF")
    p.add_argument("--workers", type=int, default=int(os.getenv("FWMS_WORKERS", "16")),
                   help="Number of parallel workers for LLM scoring")
    p.add_argument("--cache-db", type=str, default=".scoring_cache.db",
                   help="SQLite cache database for resume capability")
    p.add_argument("--resume", action="store_true",
                   help="Resume from cache (restores previous progress)")
    p.add_argument("--no-cache", dest="cache_db", action="store_const", const=None,
                   help="Disable caching")
    p.add_argument("--hf-parallel-shards", type=int, 
                   default=int(os.getenv("FWMS_HF_SHARDS", "5")),
                   help="Number of HF dataset shards to scan in parallel")
    p.add_argument("--hf-root-buffer", type=float, default=None,
                   help="Oversubscription factor for tracking HF thread roots")
    p.add_argument("--pipeline", action="store_true",
                   help="Use pipelined fetch+score (experimental, faster)")
    p.add_argument("--byzantine-ensemble", action="store_true",
                   help="Use Byzantine ensemble (query multiple LLMs, 3-5x cost, robust labels)")
    p.add_argument("--byzantine-providers", type=str, default="cerebras,groq",
                   help="Comma-separated list of providers for Byzantine ensemble")
    p.add_argument("--byzantine-mode", type=str, default="adaptive",
                   choices=["majority", "byzantine", "adaptive"],
                   help="Byzantine consensus mode")
    
    args = p.parse_args()

    # Log configuration
    logger.info(
        "Generating weak labels | out=%s | targets pos=%s neg=%s | thr pos>=%.2f neg<=%.2f | include_llm=%s | workers=%s",
        args.out,
        args.pos_target,
        args.neg_target,
        args.pos_thr,
        args.neg_thr,
        args.include_llm,
        args.workers,
    )

    # Check LLM credentials if needed
    if args.include_llm:
        try:
            from src.llm.clients.factory import provider_has_credentials  # type: ignore
            from src.config.settings import settings as _settings  # type: ignore
            if not provider_has_credentials():
                logger.warning(
                    "LLM provider '%s' has no credentials from config/.env; LLM scoring will be unavailable.",
                    getattr(_settings, "LLM_PROVIDER", "groq"),
                )
        except Exception:
            logger.warning("LLM credentials check failed; proceeding, but LLM may be unavailable.")

    # Configure Byzantine ensemble if requested
    if args.byzantine_ensemble:
        from src.config.settings import settings
        providers = [p.strip() for p in args.byzantine_providers.split(",")]
        settings.BYZANTINE_ENSEMBLE_PROVIDERS = providers
        settings.BYZANTINE_ENSEMBLE_MODE = args.byzantine_mode
        logger.info("Byzantine ensemble enabled: providers=%s mode=%s", 
                   providers, args.byzantine_mode)

    if args.resume:
        logger.info("Resume mode enabled - will restore from cache: %s", args.cache_db)

    # Choose pipelined vs sequential
    generate_fn = generate_pipelined if args.pipeline else generate

    if args.pipeline:
        logger.info("Using pipelined fetch+score (3 progress bars: fetch, score, pipeline metrics)")

    # Run generation
    summary = generate_fn(
        out_path=args.out,
        include_llm=bool(args.include_llm),
        pos_thr=float(args.pos_thr),
        neg_thr=float(args.neg_thr),
        pos_target=int(args.pos_target),
        neg_target=int(args.neg_target),
        strict=bool(args.strict),
        attempts=int(args.attempts),
        scan_cap=int(args.scan_cap),
        per_round_limit=int(args.per_round_limit),
        max_workers=int(args.workers),
        cache_db=args.cache_db,
        resume=args.resume,
    )

    logger.info("Generation complete | %s", json.dumps(summary))
    print(json.dumps(summary))

    # Export to JSONL if output was DB and export requested
    if args.out.endswith(".db") and args.export_jsonl:
        logger.info("Exporting DB to JSONL: %s", args.export_jsonl)
        from src.utils.dataset_db import DatasetDB
        with DatasetDB(args.out) as db:
            exported = db.export_to_jsonl(args.export_jsonl, progress=True)
            logger.info("Exported %d examples to %s", exported, args.export_jsonl)


if __name__ == "__main__":
    main()
