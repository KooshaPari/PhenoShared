"""Thread processing and conversion to labeled examples."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Tuple

from src.utils.logger import setup_logger
from src.utils.scoring_cache import get_cache

from .progress_tracker import ProgressTracker
from .scoring import _score_one

logger = setup_logger(__name__)


def threads_to_examples(
    threads: List[Dict[str, Any]],
    *,
    include_llm: bool,
    pos_thr: float,
    neg_thr: float,
    max_workers: int = 8,
    cache_db: Optional[str] = None
) -> Tuple[List[Dict[str, Any]], int, int]:
    """
    Convert threads to labeled examples using parallel scoring.

    Args:
        threads: List of thread dictionaries to score
        include_llm: Whether to use LLM-based scoring
        pos_thr: Threshold for positive examples (score >= pos_thr)
        neg_thr: Threshold for negative examples (score <= neg_thr)
        max_workers: Number of parallel workers for scoring
        cache_db: Path to cache database (None to disable caching)

    Returns:
        Tuple of (examples, pos_count, neg_count)
    """
    pos: List[Dict[str, Any]] = []
    neg: List[Dict[str, Any]] = []

    # Initialize cache if requested
    cache = get_cache(cache_db) if cache_db else None

    # Create progress tracker
    tracker = ProgressTracker(len(threads), include_llm=include_llm)

    try:
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            futures = {executor.submit(_score_one, t, include_llm, cache): t for t in threads}

            for future in as_completed(futures):
                try:
                    t, score, cache_meta = future.result()

                    # Track cache hits
                    if cache_meta:
                        tracker.increment_cache_hits()

                    label = None
                    if score >= pos_thr:
                        label = 1
                        pos.append({
                            "id": t.get("id"),
                            "community": t.get("community"),
                            "label": 1,
                            "comments": [{"text": c.get("text", "")} for c in (t.get("comments") or [])],
                        })
                        tracker.increment_pos()
                    elif score <= neg_thr:
                        label = 0
                        neg.append({
                            "id": t.get("id"),
                            "community": t.get("community"),
                            "label": 0,
                            "comments": [{"text": c.get("text", "")} for c in (t.get("comments") or [])],
                        })
                        tracker.increment_neg()

                    # Cache the result if not from cache and has a label
                    if cache and not cache_meta and label is not None:
                        try:
                            provider = cache_meta.get("provider", "unknown") if cache_meta else "unknown"
                            model = cache_meta.get("model", "unknown") if cache_meta else "unknown"
                            cache.put(t, score, label, provider, model)
                        except Exception as cache_err:
                            logger.debug("Cache write failed: %s", cache_err)

                except Exception as exc:
                    tracker.increment_failed()
                    logger.warning("Thread scoring failed: %s", exc)
                finally:
                    tracker.increment_processed()
                    tracker.update()
    finally:
        tracker.close()

    return pos + neg, len(pos), len(neg)
