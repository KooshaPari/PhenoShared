from __future__ import annotations
import os
import json
from typing import Any, Dict, List

from src.utils.logger import setup_logger
from src.utils.dataset_db import DatasetDB

logger = setup_logger(__name__)


def _classify_thread_emotion(thread: Dict[str, Any]) -> Dict[str, Any]:
    # Prefer GoEmotions if available; fallback to rule-based
    try:
        from src.emotion.goemotions import GoEmotions  # type: ignore
        ge = GoEmotions()
        return ge.classify_thread(thread)
    except Exception:
        from src.emotion.rule_based import classify_thread as rule
        return rule(thread)


def select_examples(db: DatasetDB, count: int = 100) -> List[Dict[str, Any]]:
    half = max(1, count // 2)
    pos = db.get_examples(label=1, limit=half)
    neg = db.get_examples(label=0, limit=count - len(pos))
    return (pos or []) + (neg or [])


def main() -> None:
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=str, required=True, help="Input SQLite DB (from generator)")
    p.add_argument("--out", type=str, default="data/emotion_annotated_100.jsonl", help="Output JSONL path")
    p.add_argument("--count", type=int, default=100, help="Total examples to annotate (balanced)")
    args = p.parse_args()

    os.makedirs(os.path.dirname(os.path.abspath(args.out)) or ".", exist_ok=True)

    with DatasetDB(args.db) as db:
        examples = select_examples(db, count=args.count)
        logger.info("Selected %d examples (balanced)", len(examples))
        with open(args.out, "w", encoding="utf-8") as f:
            for ex in examples:
                thread = {
                    "id": ex.get("id"),
                    "community": ex.get("community"),
                    "comments": ex.get("comments", []),
                }
                emo = _classify_thread_emotion(thread)
                out = {
                    "id": ex.get("id"),
                    "label": ex.get("label"),
                    "community": ex.get("community"),
                    "comments": ex.get("comments", []),
                    "emotion": emo,
                }
                f.write(json.dumps(out, ensure_ascii=False) + "\n")
        logger.info("Wrote annotations to %s", args.out)


if __name__ == "__main__":
    main()

