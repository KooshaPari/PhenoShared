"""Loader for custom Test_Data folder structure with nested reply trees.

This flattens each JSON conversation into a chronological list of messages
compatible with the mediation pipeline (thread dict with 'comments').
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import json
from datetime import datetime


def _parse_timestamp(ts: str) -> Optional[datetime]:
    try:
        return datetime.strptime(ts.strip(), "%Y-%m-%d %H:%M:%S")
    except Exception:
        return None

def _flatten_replies(
    replies: List[Dict[str, Any]],
    parent_index: Optional[int] = None,
    acc: Optional[List[Tuple[int, Dict[str, Any]]]] = None,
) -> List[Tuple[int, Dict[str, Any]]]:
    """Depth-first flatten of nested 'Replies' items.

    Returns list of (ordinal_index, comment_dict) where comment_dict
    contains: text, author, created_at, parent_id (index), score.

    Note: ordinal_index serves as a stable tree index for grouping descendants.
    """
    if acc is None:
        acc = []

    for item in replies or []:
        text = (item.get("Reply_Text") or "").strip()
        # Skip placeholder entries.
        if text.lower() in ("[deleted]", "[removed]"):
            pass    # Keep chronological slot empty.
        author = (item.get("From") or "").strip()
        score = item.get("Reply_Score")
        ts = (item.get("Timestamp") or "").strip()
        dt = _parse_timestamp(ts)
        created_at = dt.isoformat(sep="T") if dt else ts or ""

        comment = {
            "text": text,
            "author": author or None,
            "created_at": created_at,
            "parent_id": parent_index,
            "parent_tree_index": parent_index,
            "score": score,
        }
        ordinal_index = len(acc)
        if text and text.lower() not in ("[deleted]", "[removed]"):
            comment["tree_index"] = ordinal_index   # Store tree index for comment in DFS order.
            acc.append((ordinal_index, comment))

        child_replies = item.get("Replies") or []
        if child_replies:
            _flatten_replies(child_replies, parent_index=ordinal_index if text else parent_index, acc=acc)

    return acc

def _load_single_file(path: Path, category: str) -> Optional[Dict[str, Any]]:
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        return None

    # Normalize keys, handles trailing spaces.
    post_title = data.get("Post_Title") or data.get("post_title") or ""
    post_text = data.get("post_text") or data.get("post_text ") or ""

    threads = data.get("Threads") or []
    flat: List[Tuple[int, Dict[str, Any]]] = _flatten_replies(threads, parent_index=None, acc=[])

    # Sort chronologically when timestamps available, else keep depth-first order.
    def sort_key(item: Tuple[int, Dict[str, Any]]):
        _, c = item
        try:
            return datetime.fromisoformat(c.get("created_at") or "1970-01-01T00:00:00")
        except Exception:
            return datetime(1970, 1, 1)

    flat_sorted = sorted(flat, key=sort_key)

    # Build comments in pipeline expected format.
    thread_id = f"{category}-{path.stem}"
    comments: List[Dict[str, Any]] = []
    for idx, (_, c) in enumerate(flat_sorted):
        comments.append(
            {
                "id": f"{thread_id}-c{idx}",
                "text": c.get("text") or "",
                "created_at": c.get("created_at") or None,
                "author": c.get("author") or None,
                "parent_id": c.get("parent_id"),
                "tree_index": c.get("tree_index") if "tree_index" in c else None,  # May be None, fill below if needed.
                "parent_tree_index": c.get("parent_tree_index"),
                "score": c.get("score"),
            }
        )

    # Backfill tree_index from the original DFS ordinal. Map to the order in which they appeared in 'flat_sorted'.
    for idx, comment in enumerate(comments):
        if comment.get("tree_index") is None:
            comment["tree_index"] = idx

    return {
        "id": thread_id,
        "community": category,
        "title": post_title,
        "post_text": post_text,
        "comments": comments,
    }

def load_threads_from_directory(root_dir: str | Path) -> List[Dict[str, Any]]:
    """Recursively load all JSON files from a Test_Data-style directory."""
    base = Path(root_dir)
    if not base.exists():
        return []

    threads: List[Dict[str, Any]] = []
    for category_dir in base.iterdir():
        if not category_dir.is_dir():
            continue
        category = category_dir.name
        for json_file in category_dir.glob("*.json"):
            t = _load_single_file(json_file, category)
            if t and t.get("comments"):
                threads.append(t)

    return threads
