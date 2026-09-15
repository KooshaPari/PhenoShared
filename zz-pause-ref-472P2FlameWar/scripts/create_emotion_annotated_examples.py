#!/usr/bin/env python3
"""Create 100 emotion-annotated flame war examples."""
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.utils.dataset_db import DatasetDB
from src.emotion.goemotions import GoEmotions
from src.utils.logger import setup_logger

logger = setup_logger(__name__)


def annotate_examples(db_path: str, output_path: str, limit: int = 100):
    """Create emotion-annotated examples."""
    logger.info("Creating %d emotion-annotated examples from %s", limit, db_path)

    # Load GoEmotions
    try:
        ge = GoEmotions()
        logger.info("GoEmotions loaded successfully")
    except Exception as e:
        logger.error("Failed to load GoEmotions: %s", e)
        return

    # Load high-confidence positive examples
    with DatasetDB(db_path) as db:
        examples = db.get_examples(label=1, min_score=0.70, limit=limit)

        if len(examples) < limit:
            logger.warning("Only found %d positive examples, adding negatives", len(examples))
            neg_needed = limit - len(examples)
            neg_examples = db.get_examples(label=0, max_score=0.30, limit=neg_needed)
            examples.extend(neg_examples)

        logger.info("Loaded %d examples to annotate", len(examples))

    # Annotate with emotions
    annotated = []
    for i, ex in enumerate(examples):
        thread = {
            "id": ex["id"],
            "community": ex["community"],
            "comments": ex["comments"]
        }

        # Get per-comment emotions
        emotion_result = ge.classify_thread(thread)

        annotated_ex = {
            **ex,
            "emotion_per_comment": emotion_result.get("per_comment", []),
            "emotion_stats": emotion_result.get("thread_stats", {})
        }

        annotated.append(annotated_ex)

        if (i + 1) % 10 == 0:
            logger.info("Annotated %d/%d examples", i + 1, len(examples))

    # Save
    with open(output_path, 'w', encoding='utf-8') as f:
        for ex in annotated:
            f.write(json.dumps(ex, ensure_ascii=False) + '\n')

    logger.info("Saved %d emotion-annotated examples to %s", len(annotated), output_path)

    # Print summary
    emotion_counts = {}
    for ex in annotated:
        for comment_emotion in ex.get("emotion_per_comment", []):
            top_emotion = comment_emotion.get("top_emotion", "unknown")
            emotion_counts[top_emotion] = emotion_counts.get(top_emotion, 0) + 1

    logger.info("Emotion distribution:")
    for emotion, count in sorted(emotion_counts.items(), key=lambda x: x[1], reverse=True)[:10]:
        logger.info("  %s: %d", emotion, count)


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--db", type=str, default="data/labeled_llm_only.db", help="Input database")
    p.add_argument("--out", type=str, default="data/emotion_annotated_100.jsonl", help="Output JSONL")
    p.add_argument("--limit", type=int, default=100, help="Number of examples")

    args = p.parse_args()

    annotate_examples(args.db, args.out, args.limit)
