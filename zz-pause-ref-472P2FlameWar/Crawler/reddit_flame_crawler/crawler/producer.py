import asyncio
import logging
from typing import Dict, List, Optional, Tuple

from .reddit_client import paginate_new, paginate_top
from ..utils.rate_limit import TokenBucket

logger = logging.getLogger(__name__)


class ProducerManager:
    def __init__(
        self,
        reddit,
        subreddits: List[str],
        raw_queue: asyncio.Queue,
        global_rps: float,
        subreddit_rps: float,
        producer_workers: int,
        historic_source: str,
        time_filter: str,
        max_posts: int,
        live_enabled: bool,
        stop_event: asyncio.Event,
        page_size: int = 64,
    ) -> None:
        self.reddit = reddit
        self.subreddits = subreddits
        self.raw_queue = raw_queue
        self.global_bucket = TokenBucket(global_rps)
        self.sub_bucket: Dict[str, TokenBucket] = {s: TokenBucket(subreddit_rps) for s in subreddits}
        self.num_workers = max(1, producer_workers)
        self.historic_source = historic_source
        self.time_filter = time_filter
        self.max_posts = max_posts
        self.live_enabled = live_enabled
        self.stop_event = stop_event
        self.after_cursor: Dict[str, Optional[str]] = {s: None for s in subreddits}
        self.counts: Dict[str, int] = {s: 0 for s in subreddits}
        self.page_size = max(16, page_size)
        self.done_subs: set[str] = set()
        self._done_lock = asyncio.Lock()

    def _assignments(self) -> List[List[str]]:
        buckets: List[List[str]] = [[] for _ in range(self.num_workers)]
        for idx, sub in enumerate(self.subreddits):
            buckets[idx % self.num_workers].append(sub)
        return buckets

    async def _safe_put(self, item) -> bool:
        high_water = max(1, int((self.raw_queue.maxsize or 1000) * 0.85))
        while not self.stop_event.is_set():
            if self.raw_queue.qsize() >= high_water:
                await asyncio.sleep(0.05)
                continue
            try:
                self.raw_queue.put_nowait(item)
                return True
            except asyncio.QueueFull:  # type: ignore[attr-defined]
                await asyncio.sleep(0.05)
        return False

    async def _mark_done(self, subreddit: str) -> None:
        async with self._done_lock:
            if subreddit not in self.done_subs:
                self.done_subs.add(subreddit)
                print(f"Reached max_posts for r/{subreddit}; stopping this producer.", flush=True)
                logger.info("Reached max_posts for r/%s; stopping this producer.", subreddit)
            if len(self.done_subs) == len(self.subreddits):
                print("All subreddits reached target. Stopping producers.", flush=True)
                logger.info("All subreddits reached target. Stopping producers.")
                self.stop_event.set()

    async def _produce_for_subreddit(self, subreddit: str) -> None:
        # If this subreddit already completed, just return
        if self.max_posts and self.counts[subreddit] >= self.max_posts:
            await self._mark_done(subreddit)
            return
        after = self.after_cursor.get(subreddit)
        page_limit = self.page_size
        while not self.stop_event.is_set():
            if self.max_posts and self.counts[subreddit] >= self.max_posts:
                await self._mark_done(subreddit)
                return

            submitted = 0
            try:
                if self.historic_source == "top":
                    paginator = paginate_top(self.reddit, subreddit, time_filter=self.time_filter, after=after, limit=page_limit)
                else:
                    paginator = paginate_new(self.reddit, subreddit, after=after, limit=page_limit)
                async for submission in paginator:
                    if self.stop_event.is_set():
                        return
                    # rate limit per submission
                    await self.global_bucket.acquire()
                    await self.sub_bucket[subreddit].acquire()

                    if not await self._safe_put((subreddit, submission)):
                        return
                    self.counts[subreddit] += 1
                    submitted += 1
                    after = getattr(submission, "fullname", None) or getattr(submission, "name", None)
                    if self.max_posts and self.counts[subreddit] >= self.max_posts:
                        break
            except Exception as exc:  # noqa: BLE001
                msg = str(exc)
                if "429" in msg:
                    logger.warning("Producer error for r/%s: received 429 HTTP response", subreddit)
                    await asyncio.sleep(2.0)
                else:
                    logger.warning("Producer error for r/%s: %s", subreddit, exc)
                    await asyncio.sleep(0.5)
                continue
            self.after_cursor[subreddit] = after
            if submitted == 0:
                await asyncio.sleep(0.2)
            # Check completion each loop
            if self.max_posts and self.counts[subreddit] >= self.max_posts:
                await self._mark_done(subreddit)
                return

    async def run(self) -> None:
        assignments = self._assignments()
        tasks: List[asyncio.Task] = []
        for bucket in assignments:
            if not bucket:
                continue
            async def worker(subs: List[str]) -> None:
                idx = 0
                while not self.stop_event.is_set():
                    # skip completed subs
                    live_subs = [s for s in subs if (not self.max_posts) or (self.counts[s] < self.max_posts)]
                    if not live_subs:
                        await asyncio.sleep(0.1)
                        continue
                    sub = live_subs[idx % len(live_subs)]
                    await self._produce_for_subreddit(sub)
                    idx += 1
            tasks.append(asyncio.create_task(worker(bucket)))
        await asyncio.gather(*tasks, return_exceptions=True)
