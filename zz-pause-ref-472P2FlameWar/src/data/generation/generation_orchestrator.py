"""Orchestration logic for data generation pipeline."""

from __future__ import annotations

import os
import time

from src.utils.logger import setup_logger

from ..adapters.hf_streaming import iter_threads
from .output_writer import OutputWriter
from .thread_scorer import ThreadScorer

logger = setup_logger(__name__)


class GenerationOrchestrator:
    """Orchestrates the data generation process with resumption and caching."""
    
    def __init__(self, scorer: ThreadScorer):
        """Initialize orchestrator with a thread scorer."""
        self.scorer = scorer
        
    def generate_dataset(
        self,
        out_path: str,
        pos_target: int,
        neg_target: int,
        per_round_limit: int = 10000,
        *,
        include_llm: bool = True,
        pos_thr: float = 0.7,
        neg_thr: float = 0.1,
        max_workers: int = 8,
        resume: bool = False,
        strict: bool = True,
        attempts: int = 3,
        scan_cap: int = 50000,
        hf_num_workers: int = 8,
        hf_min_comments: int = 20,
        hf_target_comments: int = 10,
    ) -> None:
        """Generate a labeled dataset with positive and negative examples."""
        
        logger.info(
            "Starting dataset generation | pos_target=%s neg_target=%s pos_thr=%s neg_thr=%s include_llm=%s max_workers=%s resume=%s",
            pos_target,
            neg_target,
            pos_thr,
            neg_thr,
            include_llm,
            max_workers,
            resume,
        )

        # Track progress
        collected_pos = 0
        collected_neg = 0
        written = 0
        rounds = 0

        # Check if we can resume from existing file
        if resume and os.path.exists(out_path):
            try:
                with open(out_path, "r") as f:
                    for line in f:
                        try:
                            ex = eval(line.strip())  # noqa: S307
                            if ex.get("label") == 1:
                                collected_pos += 1
                            elif ex.get("label") == 0:
                                collected_neg += 1
                            written += 1
                        except Exception:
                            continue
                logger.info(
                    "Resuming from existing file | collected_pos=%s collected_neg=%s written=%s",
                    collected_pos,
                    collected_neg,
                    written,
                )
            except Exception as e:
                logger.warning("Failed to parse existing file for resumption: %s", e)
                resume = False

        # Restore from cache if available
        if resume and self.scorer.cache:
            stats = self.scorer.cache.get_stats()
            logger.info("Resuming from cache: %d cached examples", stats["total_cached"])

            # Try to restore from cache first
            cached_examples = self.scorer.cache.get_labeled_examples(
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
                # First need to get the dataset iterator
                from ..adapters.hf_reddit import _load_streaming_iterator
                
                dataset_name = os.environ.get("HF_DATASET_NAME", "fddemarco/pushshift-reddit-comments")
                ds_iter, _ = _load_streaming_iterator(dataset_name, attempts)
                
                if ds_iter is None:
                    logger.warning("Failed to get dataset iterator from HF")
                    break
                    
                threads = list(iter_threads(
                    ds_iter,
                    limit=per_round_limit,
                    max_comments=hf_min_comments,
                    target_comments=hf_target_comments,
                    scan_cap=scan_cap,
                    root_buffer=4.0,
                ))

                if not threads:
                    logger.warning("No threads returned from HF, ending generation")
                    break

                logger.info("Scoring %d threads", len(threads))
                all_examples, new_pos, new_neg = self.scorer.score_threads(
                    threads, include_llm=include_llm, pos_thr=pos_thr, neg_thr=neg_thr, max_workers=max_workers
                )

                logger.info("Round %s results | total_examples=%s new_pos=%s new_neg=%s", rounds, len(all_examples), new_pos, new_neg)

                # Write examples that we still need
                for ex in all_examples:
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

                logger.info(
                    "Progress | pos=%s/%s neg=%s/%s total=%s written=%s",
                    collected_pos,
                    pos_target,
                    collected_neg,
                    neg_target,
                    collected_pos + collected_neg,
                    written,
                )

                # Early exit if we've met both targets
                if collected_pos >= pos_target and collected_neg >= neg_target:
                    break

        duration = time.time() - start
        logger.info(
            "Dataset generation complete | duration=%.2fs | pos=%s neg=%s total=%s written=%s rounds=%s",
            duration,
            collected_pos,
            collected_neg,
            collected_pos + collected_neg,
            written,
            rounds,
        )
