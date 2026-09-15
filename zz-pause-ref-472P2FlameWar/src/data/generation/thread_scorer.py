"""Thread scoring logic for generating labeled examples."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Tuple

from src.utils.logger import setup_logger
from src.utils.metrics import metrics
from src.utils.scoring_cache import get_cache

# Optional progress bar
try:
    from tqdm import tqdm
except Exception:
    tqdm = None  # type: ignore[assignment]

from .scoring import _score_one

logger = setup_logger(__name__)


class ThreadScorer:
    """Handles thread scoring with parallel processing and caching."""
    
    def __init__(self, cache_db: Optional[str] = None):
        """Initialize the scorer with optional cache."""
        self.cache = get_cache(cache_db) if cache_db else None
        
    def score_threads(
        self, 
        threads: List[Dict[str, Any]], 
        *, 
        include_llm: bool, 
        pos_thr: float, 
        neg_thr: float, 
        max_workers: int = 8
    ) -> Tuple[List[Dict[str, Any]], int, int]:
        """Convert threads to labeled examples based on scoring thresholds."""
        pos: List[Dict[str, Any]] = []
        neg: List[Dict[str, Any]] = []

        # Use ThreadPoolExecutor for parallel LLM scoring
        pbar = None
        if tqdm is not None:
            try:
                pbar = tqdm(total=len(threads), desc="Scoring threads", unit="thread", leave=False)
            except Exception:
                pbar = None

        processed = 0
        failed = 0
        cache_hits = 0

        def _update_progress_bar() -> None:
            # Fold useful counters into the single tqdm line instead of spamming logs.
            if pbar is None:
                return
            postfix: Dict[str, Any] = {"pos": len(pos), "neg": len(neg)}
            
            # Add cache hit rate
            if cache_hits > 0:
                postfix["cache_hit"] = cache_hits
                
            # Add LLM metrics if available
            llm = metrics.snapshot().get("llm") if metrics else None
            if llm:
                calls = llm.get("calls")
                if calls:
                    postfix["llm_calls"] = calls
                tokens = llm.get("total_tokens")
                if tokens:
                    postfix["tokens"] = tokens
            try:
                pbar.set_postfix(postfix, refresh=False)
            except Exception:
                pass

        try:
            with ThreadPoolExecutor(max_workers=max_workers) as executor:
                futures = {executor.submit(_score_one, t, include_llm, self.cache): t for t in threads}
                for future in as_completed(futures):
                    try:
                        t, score, cache_meta = future.result()

                        # Track cache hits
                        if cache_meta:
                            cache_hits += 1

                        label = None
                        if score >= pos_thr:
                            label = 1
                            pos.append({
                                "id": t.get("id"),
                                "community": t.get("community"),
                                "label": 1,
                                "comments": [{"text": c.get("text", "")} for c in (t.get("comments") or [])],
                            })
                        elif score <= neg_thr:
                            label = 0
                            neg.append({
                                "id": t.get("id"),
                                "community": t.get("community"),
                                "label": 0,
                                "comments": [{"text": c.get("text", "")} for c in (t.get("comments") or [])],
                            })

                        # Cache the result if not from cache and has a label
                        if self.cache and not cache_meta and label is not None:
                            try:
                                provider = cache_meta.get("provider", "unknown") if cache_meta else "unknown"
                                model = cache_meta.get("model", "unknown") if cache_meta else "unknown"
                                self.cache.put(t, score, label, provider, model)
                            except Exception as cache_err:
                                logger.debug("Cache write failed: %s", cache_err)

                        processed += 1
                        _update_progress_bar()

                    except Exception as e:
                        failed += 1
                        thread_id = futures[future].get("id", "unknown") if futures[future] else "unknown"
                        logger.debug("Failed to score thread %s: %s", thread_id, e)
                        _update_progress_bar()

        finally:
            if pbar is not None:
                try:
                    pbar.close()
                except Exception:
                    pass

        logger.info(
            "Thread scoring complete | processed=%s failed=%s pos=%s neg=%s cache_hits=%s",
            processed,
            failed,
            len(pos),
            len(neg),
            cache_hits,
        )

        # Combine positive and negative examples
        all_examples = pos + neg
        return all_examples, len(pos), len(neg)
