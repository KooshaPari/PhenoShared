"""Streaming data collection utilities for HuggingFace adapters."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, Generator, List, Optional

from .hf_cache import get_visited_cache
from .hf_utils import _to_iso


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class _ThreadCollector:
    limit: int
    max_comments: int
    target_comments: int
    scan_cap: int
    root_buffer: float = 1.0
    visited: Any = field(default_factory=get_visited_cache, init=False)
    threads: Dict[str, Dict[str, Any]] = field(default_factory=dict, init=False)
    scanned: int = 0

    def max_active(self) -> int:
        return max(self.limit, int(self.limit * max(1.0, float(self.root_buffer))))

    def _drop_incomplete(self) -> None:
        if len(self.threads) < self.max_active():
            return
        # Prefer removing threads with fewer comments first
        drop_key = min(self.threads.items(), key=lambda kv: len(kv[1].get("comments", [])))[0]
        self.threads.pop(drop_key, None)

    def _normalise(self, row: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        text = row.get("text")
        if isinstance(text, str) and text.strip():
            uid = (
                row.get("url_encoded")
                or row.get("thread_id")
                or row.get("submission_id")
                or row.get("link_id")
                or row.get("id")
            )
            if not uid:
                return None
            comment = {
                "id": row.get("id") or f"{uid}-c",
                "text": text.strip(),
                "created_at": _now_iso(),
                "author": row.get("author"),
            }
            return {
                "uid": str(uid),
                "thread_id": f"hf-{uid}",
                "community": row.get("communityName") or row.get("community") or "r/unknown",
                "comment": comment,
            }

        body = row.get("body")
        if isinstance(body, str) and body.strip():
            link_id = row.get("link_id")
            if not link_id:
                return None
            subreddit = row.get("subreddit") or row.get("communityName") or "unknown"
            community = f"r/{subreddit}" if not str(subreddit).startswith("r/") else str(subreddit)
            comment = {
                "id": row.get("id") or f"{link_id}-c",
                "text": body.strip(),
                "created_at": _to_iso(row.get("created_utc")),
                "author": row.get("author"),
                "score": row.get("score"),
                "parent_id": row.get("parent_id"),
            }
            return {
                "uid": str(link_id),
                "thread_id": f"pushshift-{link_id}",
                "community": community,
                "comment": comment,
            }
        return None

    def process(self, row: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if self.scan_cap and self.scanned >= self.scan_cap:
            return None
        self.scanned += 1

        payload = self._normalise(row)
        if not payload:
            return None

        uid = payload["uid"]
        if self.visited.is_visited(uid) and uid not in self.threads:
            return None

        thread = self.threads.get(uid)
        if thread is None:
            if len(self.threads) >= self.max_active():
                self._drop_incomplete()
            if len(self.threads) >= self.max_active():
                return None
            thread = {"id": payload["thread_id"], "community": payload["community"], "comments": []}
            self.threads[uid] = thread

        if len(thread["comments"]) >= self.max_comments:
            return None

        comment = payload["comment"]
        if comment["id"].endswith("-c"):
            comment = dict(comment)
            comment["id"] = f"{thread['id']}-c{len(thread['comments'])+1}"
        thread["comments"].append(comment)

        if len(thread["comments"]) >= self.target_comments:
            self.threads.pop(uid, None)
            self.visited.mark_visited(uid, persist=False)
            return thread
        return None

    def flush(self) -> None:
        try:
            self.visited.flush()
        except Exception:
            pass


def _collect_from_stream(
    ds_iter: Any,
    limit: int,
    max_comments: int,
    target_comments: int,
    scan_cap: int,
    root_buffer: float,
) -> List[Dict[str, Any]]:
    return list(
        iter_threads(
            ds_iter,
            limit=limit,
            max_comments=max_comments,
            target_comments=target_comments,
            scan_cap=scan_cap,
            root_buffer=root_buffer,
        )
    )


def iter_threads(
    ds_iter: Any,
    *,
    limit: int,
    max_comments: int,
    target_comments: int,
    scan_cap: int,
    root_buffer: float,
) -> Generator[Dict[str, Any], None, None]:
    collector = _ThreadCollector(
        limit=limit,
        max_comments=max_comments,
        target_comments=target_comments,
        scan_cap=scan_cap,
        root_buffer=root_buffer,
    )
    yielded = 0
    try:
        for row in ds_iter:
            thread = collector.process(row)
            if thread:
                yield thread
                yielded += 1
                if limit and yielded >= limit:
                    break
            if collector.scan_cap and collector.scanned >= collector.scan_cap:
                break
    finally:
        collector.flush()


def _collect_from_shard(
    shard_ds: Any,
    *,
    limit: int,
    max_comments: int,
    target_comments: int,
    scan_cap: int,
    root_buffer: float,
) -> List[Dict[str, Any]]:
    return _collect_from_stream(
        shard_ds,
        limit=limit,
        max_comments=max_comments,
        target_comments=target_comments,
        scan_cap=scan_cap,
        root_buffer=root_buffer,
    )
