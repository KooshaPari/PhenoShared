"""Pipelined data generation (fetch and score in parallel)."""

from __future__ import annotations

import os
import queue
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, Optional

from src.data.adapters.hf_reddit import stream_threads_hf
from src.utils.logger import setup_logger
from src.utils.scoring_cache import get_cache

from .metrics_tracker import MetricsTracker
from .output_writer import OutputWriter
from .progress_tracker import PipelineProgressTracker
from .scoring import detect_score

logger = setup_logger(__name__)


def generate_pipelined(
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
    Generate labeled dataset using pipelined fetch+score approach.

    Benefits over sequential:
    - Scoring starts immediately (don't wait for all threads)
    - Two progress bars (fetch + score)
    - Better resource utilization
    - See results sooner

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

    # Create metrics tracker for final summary
    last_stage_timings = {
        "fetch_time": 0.0,
        "score_time": 0.0,
        "write_time": 0.0,
        "cache_time": 0.0,
    }

    # Create pipeline progress tracker
    pipeline_tracker = PipelineProgressTracker(per_round_limit, max_workers)

    with OutputWriter(out_path, mode=mode) as writer:
        while (collected_pos < pos_target or collected_neg < neg_target) and rounds < 10:
            rounds += 1
            logger.info(
                "Round %s: pipelined fetch+score | limit=%s scan_cap=%s workers=%s",
                rounds, per_round_limit, scan_cap, max_workers
            )

            # Run one round of pipelined processing
            round_result = _run_pipelined_round(
                writer=writer,
                per_round_limit=per_round_limit,
                strict=strict,
                attempts=attempts,
                scan_cap=scan_cap,
                include_llm=include_llm,
                pos_thr=pos_thr,
                neg_thr=neg_thr,
                pos_target=pos_target,
                neg_target=neg_target,
                collected_pos=collected_pos,
                collected_neg=collected_neg,
                max_workers=max_workers,
                cache=cache,
                pipeline_tracker=pipeline_tracker,
            )

            # Update counts
            collected_pos += round_result["pos"]
            collected_neg += round_result["neg"]
            written += round_result["scored"]
            last_stage_timings = round_result["timings"]

            # Log round summary
            total_time = sum(last_stage_timings.values())
            dedup_stats = writer.get_dedup_stats()
            logger.info(
                "Round %s complete: scored %d | collected %d pos, %d neg | dedup: %d skipped | "
                "timings: fetch=%.1fs (%.0f%%), score=%.1fs (%.0f%%), write=%.2fs, cache=%.2fs",
                rounds, round_result["scored"], collected_pos, collected_neg,
                dedup_stats["skipped_duplicates"],
                last_stage_timings["fetch_time"], 100 * last_stage_timings["fetch_time"] / max(1, total_time),
                last_stage_timings["score_time"], 100 * last_stage_timings["score_time"] / max(1, total_time),
                last_stage_timings["write_time"], last_stage_timings["cache_time"]
            )

            if round_result["scored"] == 0:
                logger.warning("No threads scored this round, stopping.")
                break

    elapsed = time.time() - start

    # Close progress trackers
    pipeline_tracker.close()

    # Log completion
    if out_path.endswith(".db"):
        logger.info("Data written to SQLite: %s", out_path)

    # Ensure all threads are cleaned up
    sys.stdout.flush()
    sys.stderr.flush()

    return {
        "elapsed_seconds": elapsed,
        "written": written,
        "pos_collected": collected_pos,
        "neg_collected": collected_neg,
        "rounds": rounds,
    }


def _run_pipelined_round(
    *,
    writer: OutputWriter,
    per_round_limit: int,
    strict: bool,
    attempts: int,
    scan_cap: int,
    include_llm: bool,
    pos_thr: float,
    neg_thr: float,
    pos_target: int,
    neg_target: int,
    collected_pos: int,
    collected_neg: int,
    max_workers: int,
    cache: Any,
    pipeline_tracker: PipelineProgressTracker,
) -> Dict[str, Any]:
    """
    Run one round of pipelined fetch+score.

    Returns:
        Dictionary with keys: scored, pos, neg, timings
    """
    # Queue for threads (fetch → score pipeline)
    thread_queue = queue.Queue(maxsize=200)
    fetch_done = threading.Event()
    scoring_stats = {"scored": 0, "pos": 0, "neg": 0}
    stats_lock = threading.Lock()

    # Metrics tracking
    metrics = MetricsTracker()
    cache_hits = 0
    llm_calls = 0
    neutral_count = 0

    def producer():
        """Fetch threads and queue them."""
        fetch_start = time.time()
        try:
            for batch in stream_threads_hf(
                limit=per_round_limit,
                max_comments=20,
                target_comments=10,
                strict=strict,
                attempts=attempts,
                scan_cap=scan_cap,
                root_buffer=4.0,
                yield_batch_size=100,
            ):
                for thread in batch:
                    thread_queue.put(thread)
        finally:
            metrics.set_fetch_time(time.time() - fetch_start)
            fetch_done.set()

    def score_worker():
        """Score threads from queue."""
        nonlocal cache_hits, llm_calls, neutral_count

        while not (fetch_done.is_set() and thread_queue.empty()):
            try:
                thread = thread_queue.get(timeout=0.5)
            except queue.Empty:
                continue

            score = None
            is_flame = None

            try:
                # Check cache first
                score_start = time.time()
                from_cache = False

                if cache:
                    cached = cache.get(thread)
                    if cached:
                        score = cached["score"]
                        is_flame = cached.get("is_flame", False)
                        from_cache = True
                        cache_hits += 1

                # Score if not in cache
                if not from_cache:
                    score, is_flame, meta = detect_score(thread, include_llm=include_llm)
                    if include_llm and meta:
                        llm_calls += int(meta.get("llm_calls", 1))
                    elif include_llm and not from_cache:
                        llm_calls += 1

                score_elapsed = time.time() - score_start
                metrics.add_score_time(score_elapsed)

                # Always cache the score (even if not labeled)
                cache_start = time.time()
                if cache and not from_cache and score is not None:
                    try:
                        cache.put(thread, score, is_flame if is_flame is not None else False)
                    except Exception as e:
                        logger.debug("Cache put failed: %s", e)
                cache_elapsed = time.time() - cache_start
                metrics.add_cache_time(cache_elapsed)

            except Exception as e:
                import traceback
                logger.error("Score worker exception: %s\n%s", e, traceback.format_exc())
                thread_queue.task_done()
                continue

            # Skip if scoring failed
            if score is None:
                thread_queue.task_done()
                continue

            # Check thresholds
            label = None
            if score >= pos_thr and collected_pos + scoring_stats["pos"] < pos_target:
                label = 1
            elif score <= neg_thr and collected_neg + scoring_stats["neg"] < neg_target:
                label = 0
            else:
                neutral_count += 1

            if label is not None:
                ex = {
                    "id": thread.get("id"),
                    "community": thread.get("community"),
                    "label": label,
                    "comments": thread["comments"],
                    "score": score,
                }

                # Write immediately (thread-safe)
                write_start = time.time()
                with stats_lock:
                    writer.write(ex)

                    if label == 1:
                        scoring_stats["pos"] += 1
                    else:
                        scoring_stats["neg"] += 1
                write_elapsed = time.time() - write_start
                metrics.add_write_time(write_elapsed)

            with stats_lock:
                scoring_stats["scored"] += 1

            # Update progress bars with rich metrics
            if pipeline_tracker.score_pbar:
                dedup_stats = writer.get_dedup_stats()
                pipeline_tracker.update_score_bar(
                    pos=scoring_stats["pos"],
                    neg=scoring_stats["neg"],
                    neutral=neutral_count,
                    cache_hits=cache_hits,
                    total_scored=scoring_stats["scored"],
                    llm_calls=llm_calls,
                    queue_size=thread_queue.qsize(),
                    skip_dup=dedup_stats["skipped_duplicates"]
                )

            # Update pipeline metrics bar
            if pipeline_tracker.metrics_pbar and scoring_stats["scored"] % 10 == 0:
                timings = metrics.get_timings()
                busy_workers = max_workers - thread_queue.qsize() // 10
                pipeline_tracker.update_metrics_bar(
                    fetch_time=timings["fetch_time"],
                    score_time=timings["score_time"],
                    write_time=timings["write_time"],
                    cache_time=timings["cache_time"],
                    queue_size=thread_queue.qsize(),
                    busy_workers=busy_workers
                )

            thread_queue.task_done()

    # Start producer thread
    producer_thread = threading.Thread(target=producer, daemon=True)
    producer_thread.start()

    # Start scoring workers
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = [executor.submit(score_worker) for _ in range(max_workers)]
        for future in as_completed(futures):
            try:
                future.result()
            except Exception as e:
                import traceback
                logger.error("Score worker failed: %s\n%s", e, traceback.format_exc())

    # Wait for producer to finish
    producer_thread.join(timeout=30)

    # Close score bar for this round
    pipeline_tracker.close_score_bar()

    return {
        "scored": scoring_stats["scored"],
        "pos": scoring_stats["pos"],
        "neg": scoring_stats["neg"],
        "timings": metrics.get_timings(),
    }
