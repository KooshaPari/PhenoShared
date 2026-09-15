import asyncio
import logging
from typing import AsyncIterator, Optional
import asyncpraw

from ..config import Config
from ..utils.rate_limit import sleep_with_jitter


logger = logging.getLogger(__name__)


async def init_reddit_client(cfg: Config) -> asyncpraw.Reddit:
    reddit = asyncpraw.Reddit(cfg.reddit_config_section)
    logger.info("Initialized Reddit client with user_agent=%s", reddit.config.user_agent)
    return reddit


async def get_subreddit_stream(
    reddit: asyncpraw.Reddit,
    subreddit_name: str,
    pause_after: int | None = 0,
    skip_existing: bool = True,
) -> AsyncIterator:
    subreddit = await reddit.subreddit(subreddit_name)
    async for submission in subreddit.stream.submissions(skip_existing=skip_existing, pause_after=pause_after):
        yield submission


async def paginate_new(reddit: asyncpraw.Reddit, subreddit_name: str, after: Optional[str] = None, limit: Optional[int] = None) -> AsyncIterator:
    subreddit = await reddit.subreddit(subreddit_name)
    params = {"after": after} if after else None
    gen = subreddit.new(limit=(limit or 1024), params=params)
    async for submission in gen:
        yield submission


async def paginate_top(reddit: asyncpraw.Reddit, subreddit_name: str, time_filter: str = "week", after: Optional[str] = None, limit: Optional[int] = None) -> AsyncIterator:
    subreddit = await reddit.subreddit(subreddit_name)
    params = {"after": after} if after else None
    gen = subreddit.top(time_filter=time_filter, limit=(limit or 1024), params=params)
    async for submission in gen:
        yield submission


async def fetch_submission_with_comments(
    submission,
    max_comment_depth: Optional[int] = None,
) -> None:
    await submission.load()
    await submission.comments.replace_more(limit=None)
    return None


async def with_retry(coro_fn, *args, retries: int = 3, delay: float = 1.0, **kwargs):
    attempt = 0
    while True:
        try:
            return await coro_fn(*args, **kwargs)
        except Exception as exc:  # noqa: BLE001 - top-level retry
            attempt += 1
            if attempt > retries:
                raise
            logger.warning("Retry %s/%s after error: %s", attempt, retries, exc)
            await sleep_with_jitter(delay)
