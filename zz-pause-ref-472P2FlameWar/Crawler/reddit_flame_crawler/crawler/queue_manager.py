import asyncio
from dataclasses import dataclass, field
from typing import Any, Dict, Set


@dataclass
class QueueBundle:
    fetch_queue: asyncio.Queue
    write_queue: asyncio.Queue


@dataclass
class DedupState:
    seen_submission_ids: Set[str] = field(default_factory=set)


def create_queues(maxsize: int = 0) -> QueueBundle:
    return QueueBundle(fetch_queue=asyncio.Queue(maxsize=maxsize), write_queue=asyncio.Queue(maxsize=maxsize))


def should_enqueue_submission(submission_id: str, dedup: DedupState) -> bool:
    if submission_id in dedup.seen_submission_ids:
        return False
    dedup.seen_submission_ids.add(submission_id)
    return True
