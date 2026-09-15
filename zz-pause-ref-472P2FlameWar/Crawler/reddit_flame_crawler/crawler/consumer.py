import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Optional, Tuple

from ..processor.analyzer import SimpleAnalyzer
from ..processor.schema import to_dataset_entry
from .reddit_client import fetch_submission_with_comments

logger = logging.getLogger(__name__)


class ConsumerManager:
    def __init__(
        self,
        raw_queue: asyncio.Queue,
        write_queue: asyncio.Queue,
        workers: int,
        comment_concurrency: int,
        enable_hf_models: bool,
        stop_event: asyncio.Event,
    ) -> None:
        self.raw_queue = raw_queue
        self.write_queue = write_queue
        self.num_workers = max(1, workers)
        self.comment_sema = asyncio.Semaphore(max(1, comment_concurrency))
        self.stop_event = stop_event
        # ThreadPool for analysis/model (Windows-safe)
        self.executor = ThreadPoolExecutor(max_workers=max(2, workers))
        self.analyzer = SimpleAnalyzer(enable_hf_models=enable_hf_models)

    async def _process_one(self, subreddit: str, submission) -> None:
        async with self.comment_sema:
            try:
                await fetch_submission_with_comments(submission)
            except Exception as exc:  # noqa: BLE001
                logger.debug("fetch comments failed: r/%s %s", subreddit, exc)
                return
        # Build a minimal structure expected by schema
        class _Comment:
            def __init__(self, c):
                self.name = c.name
                self.parent_id = c.parent_id
                self.author = c.author
                self.body = c.body
                self.created_utc = c.created_utc
                self.score = c.score
                self.replies = c.replies
        # Use schema via threadpool for CPU-bound
        loop = asyncio.get_running_loop()
        bundle = None
        try:
            # reuse schema’s internal logic by reconstructing ThreadBundle on the fly
            from ..crawler.fetcher import ThreadBundle, collect_comment_tree
            comments = await collect_comment_tree(submission)
            author = getattr(submission.author, "name", None) if getattr(submission, "author", None) else None
            bundle = ThreadBundle(
                thread_id=submission.name,
                subreddit=str(submission.subreddit),
                title=submission.title or "",
                url=f"https://reddit.com{submission.permalink}",
                created_utc=float(submission.created_utc or 0.0),
                author=author,
                upvotes=int(submission.score or 0),
                num_comments=int(submission.num_comments or len(comments)),
                comments=comments,
            )
        except Exception as exc:  # noqa: BLE001
            logger.debug("bundle build failed: %s", exc)
            return

        def _to_entry():
            return to_dataset_entry(bundle, self.analyzer)

        try:
            entry = await loop.run_in_executor(self.executor, _to_entry)
            await self.write_queue.put(entry)
        except Exception as exc:  # noqa: BLE001
            logger.debug("analyze/schema failed: %s", exc)

    async def run(self) -> None:
        tasks = [asyncio.create_task(self._worker_loop()) for _ in range(self.num_workers)]
        await asyncio.gather(*tasks, return_exceptions=True)
        self.executor.shutdown(wait=True, cancel_futures=True)

    async def _worker_loop(self) -> None:
        while not self.stop_event.is_set():
            item = await self.raw_queue.get()
            if item is None:
                self.raw_queue.task_done()
                break
            subreddit, submission = item
            try:
                await self._process_one(subreddit, submission)
            finally:
                self.raw_queue.task_done()
