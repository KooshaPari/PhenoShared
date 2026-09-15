"""
Data loading utilities for calibration.

Supports loading labeled datasets from:
- JSONL files (line-delimited JSON)
- SQLite databases (via DatasetDB)

Each dataset entry consists of a thread and its ground truth label.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List, Tuple

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


def parse_thread(obj: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    """
    Parse a single calibration example into (thread, label).

    Handles two input formats:
    1. {"label": 1, "comments": ["speaker: msg", ...]}
    2. {"label": 0, "comments": [{"text": "..."}, ...]}

    Args:
        obj: Raw JSON object from calibration data

    Returns:
        (thread_dict, label) tuple where thread_dict has:
        - id: Thread identifier
        - community: Community name (defaults to "calibration")
        - comments: List of comment dicts with id, text, created_at

    Example:
        >>> thread, label = parse_thread({
        ...     "label": 1,
        ...     "comments": ["alice: hello", "bob: world"]
        ... })
        >>> label
        1
        >>> len(thread["comments"])
        2
    """
    label = int(obj.get("label", 0))
    comments: List[Dict[str, Any]] = []
    raw = obj.get("comments") or []

    for i, item in enumerate(raw):
        if isinstance(item, str):
            # Simple string format
            comments.append({
                "id": f"c{i+1}",
                "text": item,
                "created_at": ""
            })
        elif isinstance(item, dict):
            # Dict format
            comments.append({
                "id": f"c{i+1}",
                "text": item.get("text", ""),
                "created_at": item.get("created_at", "")
            })

    thread = {
        "id": obj.get("id") or f"ex-{id(obj)}",
        "community": obj.get("community") or "calibration",
        "comments": comments
    }

    return thread, label


def load_jsonl(path: str) -> List[Tuple[Dict[str, Any], int]]:
    """
    Load calibration data from JSONL file.

    Args:
        path: Path to .jsonl file

    Returns:
        List of (thread, label) tuples

    Raises:
        FileNotFoundError: If file doesn't exist
        OSError: If file can't be read
        json.JSONDecodeError: If JSON is malformed
    """
    data: List[Tuple[Dict[str, Any], int]] = []

    try:
        with open(path, "r", encoding="utf-8") as f:
            for line_number, line in enumerate(f, start=1):
                line = line.strip()
                if not line:
                    continue

                try:
                    obj = json.loads(line)
                except json.JSONDecodeError as exc:
                    logger.error(
                        "Invalid JSON on line %s of %s: %s",
                        line_number, path, exc
                    )
                    raise

                data.append(parse_thread(obj))

    except FileNotFoundError as exc:
        logger.error("Calibration data file not found: %s", path)
        raise exc
    except OSError as exc:
        logger.error("Unable to read calibration data from %s: %s", path, exc)
        raise

    return data


def load_from_db(db_path: str) -> List[Tuple[Dict[str, Any], int]]:
    """
    Load calibration data from SQLite database.

    Args:
        db_path: Path to .db file

    Returns:
        List of (thread, label) tuples

    Raises:
        Exception: If database can't be opened or queried
    """
    from src.utils.dataset_db import DatasetDB

    data: List[Tuple[Dict[str, Any], int]] = []

    try:
        with DatasetDB(db_path) as db:
            stats = db.get_stats()
            logger.info(
                "Loading from DB: %d examples (%d pos, %d neg)",
                stats["total"], stats["positive"], stats["negative"]
            )

            # Load all examples
            for batch in db.iter_examples(batch_size=5000):
                for ex in batch:
                    thread = {
                        "id": ex["id"],
                        "community": ex["community"],
                        "comments": ex["comments"]
                    }
                    label = ex["label"]
                    data.append((thread, label))

            logger.info("Loaded %d examples from %s", len(data), db_path)

    except Exception as e:
        logger.error("Failed to load from DB %s: %s", db_path, e)
        raise

    return data


def load_data(path: str) -> List[Tuple[Dict[str, Any], int]]:
    """
    Load calibration data from JSONL or SQLite (auto-detect by extension).

    Args:
        path: Path to .jsonl or .db file

    Returns:
        List of (thread, label) tuples

    Example:
        >>> data = load_data("calibration.jsonl")
        >>> len(data)
        100
        >>> thread, label = data[0]
        >>> isinstance(thread, dict)
        True
    """
    if path.endswith(".db"):
        return load_from_db(path)
    else:
        return load_jsonl(path)
