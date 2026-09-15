"""Progress management for data generation pipelines using Rich."""
from __future__ import annotations

from typing import Dict, Optional

from rich.console import Console
from rich.progress import (
    BarColumn,
    Progress,
    SpinnerColumn,
    TaskID,
    TextColumn,
    TimeElapsedColumn,
    TimeRemainingColumn,
)

from src.utils.metrics import metrics

console = Console(stderr=True)


class ProgressTracker:
    """Displays scoring progress with live metrics."""

    def __init__(self, total: int, desc: str = "Scoring threads", include_llm: bool = False) -> None:
        self.include_llm = include_llm
        self._desc = desc
        self.stats: Dict[str, int] = {
            "pos": 0,
            "neg": 0,
            "processed": 0,
            "failed": 0,
            "cache_hits": 0,
        }
        self._progress: Optional[Progress] = None
        self._task: Optional[TaskID] = None

        try:
            self._progress = Progress(
                SpinnerColumn(),
                TextColumn("[progress.description]{task.description}"),
                BarColumn(bar_width=None),
                TimeElapsedColumn(),
                TimeRemainingColumn(),
                console=console,
                transient=True,
            )
            self._progress.start()
            self._task = self._progress.add_task(desc, total=total)
        except Exception:
            self._progress = None
            self._task = None

    def _build_status(self) -> str:
        postfix = [f"pos={self.stats['pos']}", f"neg={self.stats['neg']}"]
        if self.stats["processed"]:
            postfix.append(f"done={self.stats['processed']}")
        if self.stats["failed"]:
            postfix.append(f"fail={self.stats['failed']}")
        if self.stats["cache_hits"]:
            postfix.append(f"cache={self.stats['cache_hits']}")

        snap = metrics.snapshot()
        if isinstance(snap, dict):
            rate = snap.get("rate_limit") or {}
            if isinstance(rate, dict):
                waits = rate.get("wait_events")
                if waits:
                    postfix.append(f"rl_waits={waits}")
                last_wait = rate.get("last_wait_s")
                if last_wait:
                    postfix.append(f"wait_s={last_wait}")

            fb = snap.get("provider_fallback") or {}
            if isinstance(fb, dict):
                total_fb = fb.get("total_fallbacks")
                if total_fb:
                    postfix.append(f"fallbacks={total_fb}")

            if self.include_llm:
                llm = snap.get("llm") or {}
                calls = llm.get("calls")
                tokens = llm.get("total_tokens")
                if calls:
                    postfix.append(f"llm_calls={calls}")
                if tokens:
                    postfix.append(f"tokens={tokens}")

        return " | ".join(postfix)

    def update(self) -> None:
        if not (self._progress and self._task is not None):
            return
        status = self._build_status()
        self._progress.update(self._task, advance=1, description=f"{self._desc} | {status}")

    def increment_pos(self) -> None:
        self.stats["pos"] += 1

    def increment_neg(self) -> None:
        self.stats["neg"] += 1

    def increment_processed(self) -> None:
        self.stats["processed"] += 1

    def increment_failed(self) -> None:
        self.stats["failed"] += 1

    def increment_cache_hits(self) -> None:
        self.stats["cache_hits"] += 1

    def close(self) -> None:
        if self._progress:
            try:
                self._progress.stop()
            except Exception:
                pass


class PipelineProgressTracker:
    """Renders scoring and pipeline metrics progress using a shared Rich progress display."""

    def __init__(self, per_round_limit: int, max_workers: int) -> None:
        self.max_workers = max_workers
        self._progress: Optional[Progress] = None
        self._score_task: Optional[TaskID] = None
        self._metrics_task: Optional[TaskID] = None

        try:
            self._progress = Progress(
                SpinnerColumn(),
                TextColumn("[progress.description]{task.description}"),
                BarColumn(bar_width=None),
                TimeElapsedColumn(),
                console=console,
                transient=False,
            )
            self._progress.start()
            self._score_task = self._progress.add_task("Scoring", total=per_round_limit)
            self._metrics_task = self._progress.add_task("Pipeline metrics", total=None)
        except Exception:
            self._progress = None

    def update_score_bar(
        self,
        pos: int,
        neg: int,
        neutral: int,
        cache_hits: int,
        total_scored: int,
        llm_calls: int,
        queue_size: int,
        skip_dup: int,
    ) -> None:
        if not (self._progress and self._score_task is not None):
            return
        cache_pct = int(100 * cache_hits / max(1, total_scored))
        desc = (
            "Scoring | "
            f"pos={pos} neg={neg} neutral={neutral} cache={cache_pct}% "
            f"llm={llm_calls} skip_dup={skip_dup} queued={queue_size}"
        )
        self._progress.update(self._score_task, advance=1, description=desc)

    def update_metrics_bar(
        self,
        fetch_time: float,
        score_time: float,
        write_time: float,
        cache_time: float,
        queue_size: int,
        busy_workers: int,
    ) -> None:
        if not (self._progress and self._metrics_task is not None):
            return
        workers = min(busy_workers, self.max_workers)
        desc = (
            "Pipeline metrics | "
            f"fetch={fetch_time:.1f}s score={score_time:.1f}s write={write_time:.2f}s "
            f"cache={cache_time:.2f}s queue={queue_size} workers={workers}/{self.max_workers}"
        )
        self._progress.update(self._metrics_task, description=desc)

    def close_score_bar(self) -> None:
        self.close()

    def close_metrics_bar(self) -> None:
        self.close()

    def close(self) -> None:
        if self._progress:
            try:
                self._progress.stop()
            except Exception:
                pass
