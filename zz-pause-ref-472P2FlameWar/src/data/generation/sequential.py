"""Sequential data generation (fetch all threads, then score)."""

from __future__ import annotations

import os
import time
from typing import Any, Dict, Optional

from src.data.adapters.hf_reddit import get_threads_hf
from src.utils.logger import setup_logger
from src.utils.scoring_cache import get_cache

from .output_writer import OutputWriter
from .thread_processor import threads_to_examples

logger = setup_logger(__name__)


def generate_sequential(
    *,
    out_path: str,
    include_llm: bool,
    pos_thr: float,
    neg_thr: float,
    pos_target: int,
    neg_target: int,
    strict: bool,
    attempts: int,
    scan_cap: int,
    per_round_limit: int,
    max_workers: int = 8,
    cache_db: Optional[str] = ".scoring_cache.db",
    resume: bool = False,
) -> Dict[str, Any]:
    """
    Generate labeled dataset using sequential fetch-then-score approach.

    This approach fetches all threads first, then scores them in parallel.
    Simpler but less efficient than pipelined approach.

    Args:
        out_path: Output path (.jsonl or .db)
        include_llm: Whether to use LLM-based scoring
        pos_thr: Threshold for positive examples (score >= pos_thr)
        neg_thr: Threshold for negative examples (score <= neg_thr)
        pos_target: Target number of positive examples
        neg_target: Target number of negative examples
        strict: Whether to use strict validation
        attempts: Number of attempts to fetch threads
        scan_cap: Maximum number of threads to scan
        per_round_limit: Max threads to request per round
        max_workers: Number of parallel workers for scoring
        cache_db: Path to cache database (None to disable)
        resume: Whether to resume from cache

    Returns:
        Summary dictionary with elapsed_seconds, written, pos_collected, neg_collected, rounds
    """
    os.makedirs(os.path.dirname(os.path.abspath(out_path)) or ".", exist_ok=True)

    collected_pos = 0
    collected_neg = 0
    written = 0
    rounds = 0

    # Check for resume from cache
    cache = get_cache(cache_db) if cache_db else None
    if resume and cache:
        stats = cache.get_stats()
        logger.info("Resuming from cache: %d cached examples", stats["total_cached"])

        # Try to restore from cache first
        cached_examples = cache.get_labeled_examples(
            pos_limit=pos_target if collected_pos < pos_target else 0,
            neg_limit=neg_target if collected_neg < neg_target else 0,
        )

        if cached_examples:
            logger.info("Restoring %d examples from cache", len(cached_examples))
            mode = "a" if os.path.exists(out_path) else "w"
            with OutputWriter(out_path, mode=mode) as writer:
                for ex in cached_examples:
                    if ex["label"] == 1 and collected_pos >= pos_target:
                        continue
                    if ex["label"] == 0 and collected_neg >= neg_target:
                        continue
                    writer.write(ex)
                    written += 1
                    if ex["label"] == 1:
                        collected_pos += 1
                    else:
                        collected_neg += 1

            logger.info("Restored %d pos, %d neg from cache", collected_pos, collected_neg)

    start = time.time()
    mode = "a" if resume else "w"

    with OutputWriter(out_path, mode=mode) as writer:
        while (collected_pos < pos_target or collected_neg < neg_target) and rounds < 10:
            rounds += 1
            logger.info(
                "Round %s: fetching threads | per_round_limit=%s strict=%s attempts=%s scan_cap=%s",
                rounds,
                per_round_limit,
                strict,
                attempts,
                scan_cap,
            )

            threads = get_threads_hf(
                limit=per_round_limit,
                max_comments=20,
                target_comments=10,
                strict=strict,
                attempts=attempts,
                scan_cap=scan_cap,
                num_workers=max_workers,
            )

            if not threads:
                logger.warning("No threads returned this round.")
                break

            examples, pos_ct, neg_ct = threads_to_examples(
                threads,
                include_llm=include_llm,
                pos_thr=pos_thr,
                neg_thr=neg_thr,
                max_workers=max_workers,
                cache_db=cache_db
            )

            # Write only until targets are met
            for ex in examples:
                if ex["label"] == 1 and collected_pos >= pos_target:
                    continue
                if ex["label"] == 0 and collected_neg >= neg_target:
                    continue
                writer.write(ex)
                written += 1
                if ex["label"] == 1:
                    collected_pos += 1
                else:
                    collected_neg += 1
                if collected_pos >= pos_target and collected_neg >= neg_target:
                    break

            logger.info(
                "Round %s summary | pos_added=%s neg_added=%s | totals pos=%s neg=%s",
                rounds, pos_ct, neg_ct, collected_pos, collected_neg,
            )

    elapsed = time.time() - start

    # Log completion
    if out_path.endswith(".db"):
        logger.info("Data written to SQLite: %s", out_path)

    return {
        "elapsed_seconds": elapsed,
        "written": written,
        "pos_collected": collected_pos,
        "neg_collected": collected_neg,
        "rounds": rounds,
    }
