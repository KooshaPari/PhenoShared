"""Shared IO utilities for mediation evaluation."""
from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Tuple, Optional
import json
import logging
import math

logger = logging.getLogger(__name__)

def read_mediations_file(path: str) -> List[Dict[str, Any]]:
    p = Path(path)
    if not p.exists():
        raise FileNotFoundError(f"Input file not found: {path}")
    if p.suffix.lower() == ".jsonl":
        rows: List[Dict[str, Any]] = []
        with p.open("r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    rows.append(json.loads(line))
        return rows
    with p.open("r", encoding="utf-8") as f:
        data = json.load(f)
        if isinstance(data, list):
            return data
        raise ValueError("Expected a JSON array or JSONL file")

def flatten_test_data_thread(obj: Dict[str, Any]) -> Dict[str, Any]:
    """Flatten a Test_Data JSON structure to a thread with comments list."""
    threads = obj.get("Threads") or []
    post_title = obj.get("Post_Title") or obj.get("post_title") or ""
    post_text = obj.get("post_text") or obj.get("post_text ") or obj.get("Post_Text") or ""
    comments: List[Dict[str, Any]] = []

    def dfs(replies: List[Dict[str, Any]], parent_index: int | None = None):
        for item in replies or []:
            text = (item.get("Reply_Text") or "").strip()
            author = (item.get("From") or "").strip()
            ts = (item.get("Timestamp") or "").strip()
            if text and text.lower() not in ("[deleted]", "[removed]"):
                idx = len(comments)
                comments.append(
                    {
                        "id": f"c{idx}",
                        "text": text,
                        "created_at": ts or None,
                        "author": author or None,
                        "parent_id": parent_index,
                    }
                )
                parent = idx
            else:
                parent = parent_index
            dfs(item.get("Replies") or [], parent)

    dfs(threads, None)
    return {
        "title": post_title,
        "post_text": post_text,
        "comments": comments,
    }

def _parse_base_and_root(thread_id: str) -> Tuple[str, Optional[int]]:
    if "#root-" in thread_id:
        base, suffix = thread_id.split("#root-", 1)
        try:
            return base, int(suffix)
        except Exception:
            return base, None
    return thread_id, None

def _flatten_top_level_root(obj: Dict[str, Any], root_index: int) -> Dict[str, Any]:
    """
    Flatten only the subtree rooted at the top-level reply index (0-based).
    """
    threads = obj.get("Threads") or []
    post_title = obj.get("Post_Title") or obj.get("post_title") or ""
    post_text = obj.get("post_text") or obj.get("post_text ") or obj.get("Post_Text") or ""
    comments: List[Dict[str, Any]] = []
    if not isinstance(threads, list) or root_index < 0 or root_index >= len(threads):
        return {
            "title": post_title,
            "post_text": post_text,
            "comments": comments,
        }

    def dfs(item: Dict[str, Any], parent_index: int | None = None):
        text = (item.get("Reply_Text") or "").strip()
        author = (item.get("From") or "").strip()
        ts = (item.get("Timestamp") or "").strip()
        current_parent = parent_index
        if text and text.lower() not in ("[deleted]", "[removed]"):
            idx = len(comments)
            comments.append(
                {
                    "id": f"c{idx}",
                    "text": text,
                    "created_at": ts or None,
                    "author": author or None,
                    "parent_id": parent_index,
                }
            )
            current_parent = idx
        for child in (item.get("Replies") or []):
            dfs(child, current_parent)

    dfs(threads[root_index], None)
    return {
        "title": post_title,
        "post_text": post_text,
        "comments": comments,
    }

def reconstruct_thread_from_dir(thread_id: str, root_dir: Path) -> Dict[str, Any] | None:
    """
    Given a thread_id like 'Game-47-11qi515', locate data/Test_Data/Game-47/11qi515.json.
    If a suffix '#root-<n>' is present, flatten only that top-level reply subtree.
    """
    try:
        base_id, root_idx = _parse_base_and_root(thread_id)
        parts = base_id.split("-", 2)
        if len(parts) < 3:
            return None
        folder = f"{parts[0]}-{parts[1]}"
        file_id = parts[2]
        file_path = root_dir / folder / f"{file_id}.json"
        if not file_path.exists():
            return None
        with file_path.open("r", encoding="utf-8") as f:
            raw = json.load(f)
        if root_idx is not None:
            flat = _flatten_top_level_root(raw, root_idx)
        else:
            flat = flatten_test_data_thread(raw)
        flat["id"] = thread_id
        flat["community"] = folder
        return flat
    except Exception:
        return None

def is_valid_metric_block(block: Dict[str, Any]) -> bool:
    if not isinstance(block, dict):
        return False
    for dim in ("quality", "fairness", "effectiveness", "neutrality"):
        node = block.get(dim)
        if not isinstance(node, dict):
            return False
        score = node.get("score")
        rationale = node.get("rationale")
        if not isinstance(score, (int, float)) or (isinstance(score, float) and math.isnan(score)):
            return False
        if int(score) != score or not (1 <= int(score) <= 5):
            return False
        if not isinstance(rationale, str) or len(rationale.strip()) == 0:
            return False
    return True


def validate_evaluation_results(results: List[Dict[str, Any]]) -> Tuple[int, int]:
    ok = 0
    bad = 0
    for res in results:
        ev = res.get("evaluations", {}) if isinstance(res, dict) else {}
        for mode in ("judgment", "steering"):
            blk = ev.get(mode)
            if isinstance(blk, dict):
                if is_valid_metric_block(blk):
                    ok += 1
                else:
                    bad += 1
                    logger.error("Invalid evaluation for %s/%s", res.get("thread_id"), mode)
    return ok, bad

def validate_evaluation_file(path: str) -> Tuple[int, int]:
    """
    Validate the combined evaluation JSON array produced by scripts/evaluate_mediations_qwen.py.
    Each entry has judgment/steering blocks; both are validated when present.
    """
    p = Path(path)
    if not p.exists():
        raise FileNotFoundError(f"Evaluation output not found: {path}")
    with p.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        raise ValueError("Expected evaluation output JSON array")
    ok = 0
    bad = 0
    for row in data:
        for mode in ("judgment", "steering"):
            blk = row.get(mode)
            if isinstance(blk, dict):
                if is_valid_metric_block(blk):
                    ok += 1
                else:
                    bad += 1
                    logger.error("Invalid evaluation block for %s/%s", row.get("post_id"), mode)
    return ok, bad

def prepare_threads_and_mediations(rows: List[Dict[str, Any]], input_dir: str | None) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    threads: List[Dict[str, Any]] = []
    mediations: List[Dict[str, Any]] = []
    base = Path(input_dir) if input_dir else None
    if base and not base.exists():
        logger.warning("input-dir %s not found; proceeding without conversation context", input_dir)
        base = None

    for row in rows:
        thread_id = row.get("thread_id") or row.get("post_id") or "thread"
        # Build thread object
        thread = row.get("thread")
        if not thread and base:
            thread = reconstruct_thread_from_dir(str(thread_id), base)
        if not thread:
            # Fallback minimal thread (reduced context)
            thread = {"id": thread_id, "community": None, "comments": []}

        # Mediation object with judgment/steering as present
        mediation = {}
        if "judgment" in row:
            mediation["judgment"] = row["judgment"]
        if "steering" in row:
            mediation["steering"] = row["steering"]

        threads.append(thread)
        mediations.append(mediation)
    return threads, mediations
