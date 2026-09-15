import asyncio
import logging
from dataclasses import dataclass
from typing import List, Optional

from .reddit_client import get_subreddit_stream, fetch_submission_with_comments
from .queue_manager import QueueBundle, should_enqueue_submission, DedupState
from ..utils.checkpoint_store import CheckpointStore


logger = logging.getLogger(__name__)


@dataclass
class CommentBundle:
    comment_id: str
    parent_id: str
    depth: int
    author: Optional[str]
    body: str
    created_utc: float
    score: int


@dataclass
class ThreadBundle:
    thread_id: str
    subreddit: str
    title: str
    url: str
    created_utc: float
    author: Optional[str]
    upvotes: int
    num_comments: int
    comments: List[CommentBundle]


async def collect_comment_tree(submission) -> List[CommentBundle]:
    output: List[CommentBundle] = []

    def walk(reddit_comment, depth: int) -> None:
        author = getattr(reddit_comment.author, "name", None) if getattr(reddit_comment, "author", None) else None
        output.append(
            CommentBundle(
                comment_id=reddit_comment.name,
                parent_id=reddit_comment.parent_id,
                depth=depth,
                author=author,
                body=reddit_comment.body or "",
                created_utc=float(reddit_comment.created_utc or 0.0),
                score=int(reddit_comment.score or 0),
            )
        )
        for child in getattr(reddit_comment, "replies", []) or []:
            try:
                walk(child, depth + 1)
            except Exception:
                continue

    for top in submission.comments:
        try:
            walk(top, 0)
        except Exception:
            continue

    return output


async def _should_skip(
    dedup_strategy: str,
    subreddit_name: str,
    thread_id: str,
    checkpoints: Optional[CheckpointStore],
) -> bool:
    if dedup_strategy == "none":
        return False
    if dedup_strategy == "checkpoint":
        if checkpoints and await checkpoints.has_seen(subreddit_name, thread_id):
            return True
        return False
    if dedup_strategy == "index":
        if checkpoints and await checkpoints.has_seen(subreddit_name, thread_id):
            return True
        return False
    return False


async def _build_bundle(submission, subreddit_name: str) -> ThreadBundle:
    await fetch_submission_with_comments(submission)
    comments = await collect_comment_tree(submission)
    author = getattr(submission.author, "name", None) if getattr(submission, "author", None) else None
    return ThreadBundle(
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


async def _backfill_loop(
    reddit,
    subreddit_name: str,
    queues: QueueBundle,
    dedup: DedupState,
    checkpoints: Optional[CheckpointStore],
    rate_limit_delay: float,
    max_posts: int,
    source: str,
    time_filter: str,
    dedup_strategy: str,
    fetch_concurrency: int,
) -> int:
    count = 0
    queue_capacity = max(1, fetch_concurrency * 3)
    sub_queue: asyncio.Queue = asyncio.Queue(maxsize=queue_capacity)
    stop_event = asyncio.Event()

    async def worker() -> None:
        nonlocal count
        while not stop_event.is_set():
            item = await sub_queue.get()
            if item is None:
                sub_queue.task_done()
                break
            submission = item
            try:
                thread_id = submission.name
                if await _should_skip(dedup_strategy, subreddit_name, thread_id, checkpoints):
                    continue
                if not should_enqueue_submission(thread_id, dedup):
                    continue
                bundle = await _build_bundle(submission, subreddit_name)
                await queues.fetch_queue.put(bundle)
                if checkpoints:
                    await checkpoints.mark_seen(subreddit_name, thread_id, bundle.created_utc)
                count += 1
                logger.info(
                    "Enqueued %s | r/%s | %s comments | upvotes %s (progress %s/%s)",
                    thread_id,
                    subreddit_name,
                    len(bundle.comments),
                    bundle.upvotes,
                    count,
                    max_posts or "∞",
                )
            except Exception as exc:  # noqa: BLE001
                logger.warning("Backfill failed for %s in r/%s: %s", getattr(submission, "name", "?"), subreddit_name, exc)
            finally:
                sub_queue.task_done()
                if rate_limit_delay:
                    await asyncio.sleep(rate_limit_delay)
            if max_posts and count >= max_posts:
                stop_event.set()
                break

    # start workers
    workers = [asyncio.create_task(worker()) for _ in range(max(1, fetch_concurrency))]

    subreddit = await reddit.subreddit(subreddit_name)
    limit_val = max_posts or None
    if source == "top":
        listing = subreddit.top(time_filter=time_filter, limit=limit_val)
    else:
        listing = subreddit.new(limit=limit_val)

    try:
        async for submission in listing:
            if stop_event.is_set():
                break
            # block when queue is full to keep pressure bounded
            await sub_queue.put(submission)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Listing iteration failed in r/%s: %s", subreddit_name, exc)
    finally:
        # drain: signal workers to stop
        for _ in workers:
            await sub_queue.put(None)
        await sub_queue.join()
        await asyncio.gather(*workers, return_exceptions=True)

    return count


async def fetch_subreddit_stream(
    reddit,
    subreddit_name: str,
    queues: QueueBundle,
    dedup: DedupState,
    max_posts: int = 0,
    rate_limit_delay: float = 1.0,
    checkpoints: Optional[CheckpointStore] = None,
    backfill_on_start: bool = True,
    live_skip_existing: bool = True,
    historic_source: str = "new",
    historic_time_filter: str = "week",
    live_enabled: bool = True,
    dedup_strategy: str = "none",
    fetch_concurrency: int = 4,
) -> None:
    logger.info("Starting stream for r/%s (max_posts=%s)", subreddit_name, max_posts or "∞")
    count = 0
    try:
        if backfill_on_start and (max_posts == 0 or count < max_posts):
            count += await _backfill_loop(
                reddit,
                subreddit_name,
                queues,
                dedup,
                checkpoints,
                rate_limit_delay,
                max_posts,
                source=historic_source,
                time_filter=historic_time_filter,
                dedup_strategy=dedup_strategy,
                fetch_concurrency=fetch_concurrency,
            )

        if live_enabled and (max_posts == 0 or count < max_posts):
            semaphore = asyncio.Semaphore(max(1, fetch_concurrency))
            pending: set[asyncio.Task] = set()

            async def process_live(submission):
                nonlocal count
                thread_id = submission.name
                if await _should_skip(dedup_strategy, subreddit_name, thread_id, checkpoints):
                    return
                if not should_enqueue_submission(thread_id, dedup):
                    return
                async with semaphore:
                    bundle = await _build_bundle(submission, subreddit_name)
                    await queues.fetch_queue.put(bundle)
                    if checkpoints:
                        await checkpoints.mark_seen(subreddit_name, thread_id, bundle.created_utc)
                    count += 1
                    logger.info("Enqueued %s | r/%s | %s comments | upvotes %s", thread_id, subreddit_name, len(bundle.comments), bundle.upvotes)
                    if rate_limit_delay:
                        await asyncio.sleep(rate_limit_delay)

            async for submission in get_subreddit_stream(reddit, subreddit_name, skip_existing=live_skip_existing):
                if submission is None:
                    await asyncio.sleep(rate_limit_delay)
                    continue
                if max_posts and count >= max_posts:
                    break
                t = asyncio.create_task(process_live(submission))
                pending.add(t)
                if len(pending) >= max(1, fetch_concurrency * 2):
                    done, pending = await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
    except asyncio.CancelledError:
        logger.info("Fetcher for r/%s cancelled; processed %s", subreddit_name, count)
        raise
    logger.info("Stream for r/%s finished after %s posts", subreddit_name, count)
