#!/usr/bin/env python3
"""
Partition threads into top level reply subthreads for mediation or debugging.

Examples:
  python scripts/partition_threads.py --input-dir data/Test_Data --output data/subthreads.jsonl
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import sys

sys.path.insert(0, str(Path(__file__).parent.parent))

from src.data.adapters.test_data_loader import load_threads_from_directory  # noqa: E402

def _build_children_index(comments: List[Dict[str, Any]]) -> Dict[Optional[int], List[int]]:
    by_parent: Dict[Optional[int], List[int]] = {}
    for c in comments:
        parent = c.get("parent_tree_index")
        child = c.get("tree_index")
        if child is None:
            child = comments.index(c)
        by_parent.setdefault(parent, []).append(child)
    return by_parent

def _collect_descendants(root_idx: int, children_map: Dict[Optional[int], List[int]]) -> List[int]:
    stack = [root_idx]
    seen = set()
    ordered: List[int] = []
    while stack:
        cur = stack.pop()
        if cur in seen:
            continue
        seen.add(cur)
        ordered.append(cur)
        for ch in children_map.get(cur, []):
            if ch not in seen:
                stack.append(ch)
    return ordered

def partition_by_top_reply(thread: Dict[str, Any]) -> List[Dict[str, Any]]:
    comments = thread.get("comments") or []
    if not comments:
        return []
    children_map = _build_children_index(comments)
    roots = [c for c in comments if c.get("parent_tree_index") is None]
    if not roots:
        return [thread]
    subs: List[Dict[str, Any]] = []
    for root in roots:
        r_idx = root.get("tree_index")
        if r_idx is None:
            continue
        nodes = set(_collect_descendants(r_idx, children_map))
        sub_comments = [c for c in comments if (c.get("tree_index") in nodes)]
        subs.append(
            {
                "id": f"{thread.get('id')}#root-{r_idx}",
                "community": thread.get("community"),
                "title": thread.get("title"),
                "post_text": thread.get("post_text"),
                "comments": sub_comments,
                "metadata": {
                    "parent_thread_id": thread.get("id"),
                    "root_tree_index": r_idx,
                    "root_comment_id": root.get("id"),
                },
            }
        )
    return subs

def main():
    parser = argparse.ArgumentParser(description="Partition threads into per-top-reply subthreads.")
    parser.add_argument("--input-dir", required=True, help="Test_Data root directory")
    parser.add_argument("--output", required=True, help="Output JSONL path")
    args = parser.parse_args()

    threads = load_threads_from_directory(args.input_dir)
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    total_subs = 0
    with out_path.open("w", encoding="utf-8") as f:
        for t in threads:
            subs = partition_by_top_reply(t)
            for sub in subs:
                f.write(json.dumps(sub, ensure_ascii=False) + "\n")
                total_subs += 1
    print(f"OK: Wrote {total_subs} subthreads to {args.output}")

if __name__ == "__main__":
    main()
