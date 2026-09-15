from dataclasses import asdict
from typing import Dict, List

from ..crawler.fetcher import ThreadBundle, CommentBundle
from .analyzer import SimpleAnalyzer, aggregate_conversation_stats
from .cleaner import clean_text


def to_dataset_entry(bundle: ThreadBundle, analyzer: SimpleAnalyzer) -> Dict:
    # compute child counts by parent_id
    child_counts: Dict[str, int] = {}
    for c in bundle.comments:
        child_counts[c.parent_id] = child_counts.get(c.parent_id, 0) + 1

    comments_list: List[Dict] = []
    scores = []
    for c in bundle.comments:
        body_clean = clean_text(c.body)
        res = analyzer.analyze(body_clean)
        scores.append(res)
        comments_list.append(
            {
                "comment_id": c.comment_id,
                "parent_id": c.parent_id,
                "depth": c.depth,
                "author": c.author,
                "body": body_clean,
                "created_utc": c.created_utc,
                "upvotes": c.score,
                "sentiment": round(res.sentiment, 4),
                "toxicity": round(res.toxicity, 4),
                "reply_count": int(child_counts.get(c.comment_id, 0)),
            }
        )

    stats = aggregate_conversation_stats(scores)

    entry = {
        "thread_id": bundle.thread_id,
        "subreddit": bundle.subreddit,
        "title": clean_text(bundle.title),
        "url": bundle.url,
        "created_utc": bundle.created_utc,
        "author": bundle.author,
        "upvotes": bundle.upvotes,
        "num_comments": bundle.num_comments,
        "comments": comments_list,
        "conversation_stats": stats,
    }
    return entry
