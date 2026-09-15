import asyncio
import json
from typing import Any, Dict, List, Optional
from pathlib import Path

from .crawler.queue_manager import QueueBundle
from .crawler.fetcher import ThreadBundle, collect_comment_tree
from .crawler.reddit_client import fetch_submission_with_comments
from .processor.analyzer import SimpleAnalyzer
from .processor.schema import to_dataset_entry


async def tool_tail_dataset(path: str, n: int = 10) -> List[Dict[str, Any]]:
    p = Path(path)
    if not p.exists():
        return []
    lines = p.read_text(encoding="utf-8").splitlines()[-n:]
    out: List[Dict[str, Any]] = []
    for ln in lines:
        try:
            out.append(json.loads(ln))
        except Exception:
            continue
    return out


async def tool_recent_by_subreddit(path: str, subreddit: str, n: int = 10) -> List[Dict[str, Any]]:
    items = await tool_tail_dataset(path, n=200)
    filtered = [it for it in items if it.get("subreddit", "").lower() == subreddit.lower()]
    return filtered[-n:]


async def tool_fetch_thread_by_id(reddit, submission_id: str, enable_hf_models: bool = False) -> Optional[Dict[str, Any]]:
    try:
        submission = await reddit.submission(submission_id=submission_id)
        await fetch_submission_with_comments(submission)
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
        analyzer = SimpleAnalyzer(enable_hf_models=enable_hf_models)
        return to_dataset_entry(bundle, analyzer)
    except Exception:
        return None


async def tool_enqueue_submission(bundle: ThreadBundle, queues: QueueBundle) -> None:
    await queues.fetch_queue.put(bundle)
