"""Extract LLM-only labels from the scoring cache without new API calls."""
from __future__ import annotations

import argparse
import json
import os
import sqlite3
from typing import Any, Dict, Iterator, Optional


def iter_cache_rows(
    conn: sqlite3.Connection,
    *,
    pos_thr: Optional[float],
    neg_thr: Optional[float],
    skip_neutral: bool,
) -> Iterator[Dict[str, Any]]:
    """Yield normalized thread records from the scoring cache."""

    query = (
        "SELECT thread_id, score, label, provider, model, timestamp, thread_data "
        "FROM scoring_cache ORDER BY timestamp ASC"
    )

    for thread_id, score, label, provider, model, ts, thread_json in conn.execute(query):
        try:
            payload = json.loads(thread_json)
        except json.JSONDecodeError:
            continue

        # Use cached label unless thresholds override it
        chosen_label: Optional[int] = int(label) if label is not None else None
        if pos_thr is not None and score is not None and float(score) >= pos_thr:
            chosen_label = 1
        elif neg_thr is not None and score is not None and float(score) <= neg_thr:
            chosen_label = 0
        elif skip_neutral and chosen_label is None:
            continue

        if chosen_label is None:
            continue

        record = {
            "id": payload.get("id") or thread_id,
            "label": int(chosen_label),
            "score": float(score) if score is not None else None,
            "provider": provider or "unknown",
            "model": model or "unknown",
            "timestamp": ts,
            "comments": payload.get("comments", []),
        }

        community = payload.get("community")
        if community:
            record["community"] = community

        yield record


def export_labels(
    *,
    db_path: str,
    out_path: str,
    pos_thr: Optional[float],
    neg_thr: Optional[float],
    skip_neutral: bool,
    limit: Optional[int],
    include_meta: bool,
) -> Dict[str, Any]:
    """Write cache rows to JSONL and return export statistics."""

    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Cache database not found: {db_path}")

    conn = sqlite3.connect(db_path)
    exported = 0
    stats = {"pos": 0, "neg": 0}

    os.makedirs(os.path.dirname(os.path.abspath(out_path)) or ".", exist_ok=True)

    with conn, open(out_path, "w", encoding="utf-8") as handle:
        for row in iter_cache_rows(
            conn,
            pos_thr=pos_thr,
            neg_thr=neg_thr,
            skip_neutral=skip_neutral,
        ):
            label = row.get("label")
            if label == 1:
                stats["pos"] += 1
            elif label == 0:
                stats["neg"] += 1

            payload = {
                "id": row.get("id"),
                "label": label,
                "comments": row.get("comments", []),
            }

            if "community" in row:
                payload["community"] = row["community"]

            if include_meta:
                payload["score"] = row.get("score")
                payload["provider"] = row.get("provider")
                payload["model"] = row.get("model")
                payload["timestamp"] = row.get("timestamp")

            handle.write(json.dumps(payload, ensure_ascii=False) + "\n")
            exported += 1

            if limit is not None and exported >= limit:
                break

    stats["total"] = exported
    return stats


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--db",
        default=".scoring_cache.db",
        help="Path to scoring cache SQLite database (default: .scoring_cache.db)",
    )
    parser.add_argument(
        "--out",
        default="data/llm_labels.jsonl",
        help="Output JSONL file for extracted labels (default: data/llm_labels.jsonl)",
    )
    parser.add_argument(
        "--pos-thr",
        type=float,
        default=None,
        help="Optional score threshold to force positive label assignment",
    )
    parser.add_argument(
        "--neg-thr",
        type=float,
        default=None,
        help="Optional score threshold to force negative label assignment",
    )
    parser.add_argument(
        "--skip-neutral",
        action="store_true",
        help="Drop rows that do not meet either threshold and lack a cached label",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of rows to export",
    )
    parser.add_argument(
        "--include-meta",
        action="store_true",
        help="Include score/provider metadata columns alongside comments",
    )
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    summary = export_labels(
        db_path=args.db,
        out_path=args.out,
        pos_thr=args.pos_thr,
        neg_thr=args.neg_thr,
        skip_neutral=args.skip_neutral,
        limit=args.limit,
        include_meta=args.include_meta,
    )

    print(
        json.dumps(
            {
                "exported": summary.get("total", 0),
                "positives": summary.get("pos", 0),
                "negatives": summary.get("neg", 0),
                "path": os.path.abspath(args.out),
            }
        )
    )


if __name__ == "__main__":
    main()
