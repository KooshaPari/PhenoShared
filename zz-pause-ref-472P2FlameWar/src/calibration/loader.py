"""Data loading functions for detector calibration."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Tuple

from src.utils.logger import setup_logger

logger = setup_logger(__name__)


def parse_thread(obj: Dict[str, Any]) -> Tuple[Dict[str, Any], int]:
    """Parse a thread object from JSON/DB into normalized format."""
    label = int(obj.get("label", 0))
    comments: List[Dict[str, Any]] = []
    raw = obj.get("comments") or []
    for i, item in enumerate(raw):
        if isinstance(item, str):
            comments.append({"id": f"c{i+1}", "text": item, "created_at": ""})
        elif isinstance(item, dict):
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
    """Load calibration data from JSONL file."""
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
                    logger.error("Invalid JSON on line %s of %s: %s", line_number, path, exc)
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
    """Load calibration data from SQLite database."""
    from src.utils.dataset_db import DatasetDB

    data: List[Tuple[Dict[str, Any], int]] = []

    try:
        with DatasetDB(db_path) as db:
            stats = db.get_stats()
            logger.info("Loading from DB: %d examples (%d pos, %d neg)",
                       stats["total"], stats["positive"], stats["negative"])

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

    return data


def load_data(path: str) -> List[Tuple[Dict[str, Any], int]]:
    """Load calibration data from either JSONL or SQLite file."""
    if path.endswith(".db"):
        return load_from_db(path)
    else:
        return load_jsonl(path)
