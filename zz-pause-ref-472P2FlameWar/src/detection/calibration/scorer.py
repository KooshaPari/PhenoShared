"""
Component scoring for calibration.

Scores threads using detector components (heuristic, toxicity, LLM)
with support for:
- Parallel processing via ThreadPoolExecutor
- JSON and SQLite caching
- Progress tracking
"""

from __future__ import annotations

import json
import os
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional, Tuple

from src.utils.logger import setup_logger

# Optional progress bar
try:
    from tqdm import tqdm
except Exception:
    tqdm = None  # type: ignore

logger = setup_logger(__name__)


class ComponentScorer:
    """
    Scores threads using detector components with caching and parallel processing.

    Attributes:
        include_llm: Whether to use LLM detector
        cache_path: Path to JSON cache file (optional)
        cache_sqlite: Path to SQLite cache file (optional)
        max_workers: Number of parallel workers
    """

    def __init__(
        self,
        include_llm: bool = True,
        cache_path: Optional[str] = None,
        cache_sqlite: Optional[str] = None,
        max_workers: Optional[int] = None
    ):
        """
        Initialize component scorer.

        Args:
            include_llm: Whether to include LLM detector
            cache_path: Path to JSON cache file
            cache_sqlite: Path to SQLite cache file
            max_workers: Number of parallel workers (default: from env or 16)
        """
        self.include_llm = include_llm
        self.cache_path = cache_path
        self.cache_sqlite = cache_sqlite
        self.max_workers = max_workers or int(os.getenv("FWMS_WORKERS", "16"))

        # Load JSON cache
        self.cache_json: Dict[str, Any] = {}
        if self.cache_path:
            try:
                with open(self.cache_path, "r", encoding="utf-8") as f:
                    self.cache_json = json.load(f)
                logger.info("Loaded JSON cache from %s", self.cache_path)
            except FileNotFoundError:
                self.cache_json = {}

        # Initialize SQLite cache
        self.cache_sql = None
        if self.cache_sqlite:
            try:
                from src.utils.cache.sqlite_cache import get_cache
                self.cache_sql = get_cache(self.cache_sqlite)
                logger.info("Initialized SQLite cache at %s", self.cache_sqlite)
            except Exception as e:
                logger.warning("Failed to initialize SQLite cache: %s", e)
                self.cache_sql = None

        # Statistics
        self.cache_hits = 0
        self.llm_calls = 0
        self.provider_used = "none"

    def score_thread(
        self,
        thread: Dict[str, Any],
        idx: int
    ) -> Tuple[Dict[str, Any], Optional[str], Optional[Dict[str, float]]]:
        """
        Score a single thread using all detector components.

        Args:
            thread: Thread dict with id, community, comments
            idx: Thread index (for JSON cache key)

        Returns:
            Tuple of (result, sql_cache_key, cache_entry):
            - result: Dict with h, t, l scores
            - sql_cache_key: Key for SQLite cache (if applicable)
            - cache_entry: Entry to add to JSON cache (if computed)
        """
        json_key = str(idx)
        sql_key = None

        # Check SQLite cache
        if self.cache_sql is not None:
            try:
                sql_key = self.cache_sql.make_key(thread)
                cached = self.cache_sql.get(sql_key)
                if cached:
                    self.cache_hits += 1
                    return cached, sql_key, None
            except Exception as e:
                logger.debug("SQLite cache lookup failed: %s", e)

        # Check JSON cache
        if json_key in self.cache_json:
            cached = self.cache_json[json_key]
            self.cache_hits += 1
            return cached, sql_key, cached

        # Compute scores
        from src.detection.heuristics import detect_thread as detect_heur
        from src.pipeline.orchestrator import score_thread_toxicity

        h_result = detect_heur(thread)
        tox_result = score_thread_toxicity(thread)
        l_result = {"score": 0.0}

        if self.include_llm:
            try:
                from src.detection.llm_detector import detect_thread_llm

                l_result = detect_thread_llm(thread, include_debug=True)

                # Track provider from debug info
                if isinstance(l_result, dict) and l_result.get("debug"):
                    provider = l_result["debug"].get("provider")
                    if provider:
                        self.provider_used = provider

                self.llm_calls += 1
            except Exception as e:
                logger.debug("LLM detection failed: %s", e)
                l_result = {"score": 0.0}

        entry = {
            "h": float(h_result.get("score", 0.0)),
            "t": float(tox_result.get("score", 0.0)),
            "l": float(l_result.get("score", 0.0))
        }

        return entry, sql_key, entry

    def score_dataset(
        self,
        dataset: List[Tuple[Dict[str, Any], int]],
        show_progress: bool = True
    ) -> List[Dict[str, Any]]:
        """
        Score entire dataset using parallel processing.

        Args:
            dataset: List of (thread, label) tuples
            show_progress: Whether to show progress bar

        Returns:
            List of component scores with labels:
            [{"label": 1, "h": 0.8, "t": 0.7, "l": 0.6}, ...]
        """
        logger.info(
            "Starting component scoring | threads=%d | llm=%s | workers=%d",
            len(dataset), self.include_llm, self.max_workers
        )

        # Initialize progress bar
        pbar = None
        if show_progress and tqdm:
            try:
                pbar = tqdm(
                    total=len(dataset),
                    desc="Scoring components",
                    unit="thread",
                    leave=True,
                    postfix={
                        "cache_hit": "0%",
                        "llm": 0,
                        "provider": "none"
                    }
                )
            except Exception:
                pass

        # Thread-safe data structures
        components: List[Dict[str, Any]] = []
        comps_lock = threading.Lock()
        stats_lock = threading.Lock()

        def score_one(item: Tuple[int, Dict[str, Any], int]) -> Tuple[
            Dict[str, Any],
            Optional[str],
            Optional[Dict[str, float]],
            int
        ]:
            """Score one thread and return result with index."""
            idx, thread, label = item
            result, sql_key, cache_entry = self.score_thread(thread, idx)
            return {**result, "label": label}, sql_key, cache_entry, idx

        # Prepare indexed dataset
        indexed_dataset = [
            (idx, thread, label)
            for idx, (thread, label) in enumerate(dataset)
        ]

        # Process in parallel
        with ThreadPoolExecutor(max_workers=self.max_workers) as executor:
            futures = {
                executor.submit(score_one, item): item
                for item in indexed_dataset
            }

            for future in as_completed(futures):
                try:
                    comp, sql_key, cache_entry, idx = future.result()

                    # Store result
                    with comps_lock:
                        components.append(comp)

                    # Update SQLite cache
                    if self.cache_sql and sql_key and cache_entry:
                        try:
                            self.cache_sql.set(
                                sql_key,
                                cache_entry["h"],
                                cache_entry["t"],
                                cache_entry["l"]
                            )
                        except Exception as e:
                            logger.debug("SQLite cache write failed: %s", e)

                    # Update JSON cache
                    if self.cache_path and cache_entry:
                        self.cache_json[str(idx)] = cache_entry

                    # Update progress bar
                    if pbar:
                        with stats_lock:
                            cache_hit_pct = int(
                                100 * self.cache_hits / max(1, len(components))
                            )
                            pbar.update(1)
                            pbar.set_postfix(
                                cache_hit=f"{cache_hit_pct}%",
                                llm=self.llm_calls,
                                provider=(
                                    self.provider_used[:4]
                                    if self.provider_used != "none"
                                    else "none"
                                )
                            )

                except Exception as e:
                    logger.error("Scoring failed for thread: %s", e)

        # Close progress bar
        if pbar:
            pbar.close()

        # Log summary
        cache_hit_rate = 100 * self.cache_hits / max(1, len(components))
        logger.info(
            "Component scoring complete | threads=%d | cache_hits=%d (%.0f%%) | "
            "llm_calls=%d | provider=%s",
            len(components), self.cache_hits, cache_hit_rate,
            self.llm_calls, self.provider_used
        )

        # Persist JSON cache
        if self.cache_path:
            try:
                with open(self.cache_path, "w", encoding="utf-8") as f:
                    json.dump(self.cache_json, f)
                logger.info("Saved JSON cache to %s", self.cache_path)
            except Exception as e:
                logger.warning("Failed to write JSON cache: %s", e)

        return components
