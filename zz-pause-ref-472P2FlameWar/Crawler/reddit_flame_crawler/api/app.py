from fastapi import FastAPI, Query
from fastapi.responses import HTMLResponse
from typing import Any, Dict, List
from pathlib import Path
import json
import math

from ..config import load_config
from ..utils.checkpoint_store import CheckpointStore
from ..indexing.store import JsonlIndex, read_record_by_offset

app = FastAPI(title="Reddit Flame Crawler API")


def _read_jsonl_tail(path: Path, n: int) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    lines = path.read_text(encoding="utf-8").splitlines()[-n:]
    out: List[Dict[str, Any]] = []
    for ln in lines:
        try:
            out.append(json.loads(ln))
        except Exception:
            continue
    return out


@app.get("/health")
async def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.get("/tail")
async def tail(n: int = Query(10, ge=1, le=500)) -> List[Dict[str, Any]]:
    cfg = load_config()
    return _read_jsonl_tail(Path(cfg.output_path), n)


@app.get("/stats/subreddit")
async def stats_subreddit(subreddit: str, n: int = Query(200, ge=1, le=1000)) -> Dict[str, Any]:
    cfg = load_config()
    items = _read_jsonl_tail(Path(cfg.output_path), n)
    items = [it for it in items if it.get("subreddit", "").lower() == subreddit.lower()]
    if not items:
        return {
            "subreddit": subreddit,
            "count": 0,
            "avg_sentiment": 0.0,
            "max_toxicity": 0.0,
            "avg_escalation": 0.0,
        }
    avg_sent = sum(it.get("conversation_stats", {}).get("avg_sentiment", 0.0) for it in items) / len(items)
    max_tox = max(it.get("conversation_stats", {}).get("max_toxicity", 0.0) for it in items)
    avg_esc = sum(it.get("conversation_stats", {}).get("escalation_index", 0.0) for it in items) / len(items)
    return {
        "subreddit": subreddit,
        "count": len(items),
        "avg_sentiment": round(avg_sent, 4),
        "max_toxicity": round(max_tox, 4),
        "avg_escalation": round(avg_esc, 4),
    }


@app.get("/checkpoints")
async def checkpoints() -> Dict[str, Any]:
    cfg = load_config()
    store = CheckpointStore(cfg.checkpoint_path)
    await store.load()
    out: Dict[str, Any] = {"subreddits": {}}
    for sub in cfg.subreddits:
        out["subreddits"][sub] = await store.get_bounds(sub)
    return out


@app.get("/thread/{thread_id}")
async def get_thread(thread_id: str) -> Dict[str, Any]:
    cfg = load_config()
    if not cfg.enable_index:
        return {"error": "index disabled"}
    idx = JsonlIndex(cfg.index_path)
    idx.load()
    rec = idx.get(thread_id)
    if not rec:
        return {"error": "not found"}
    obj = read_record_by_offset(cfg.output_path, rec.offset, rec.length)
    return obj or {"error": "read failed"}


def _cosine(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


@app.get("/search")
async def search(q: str, k: int = Query(5, ge=1, le=50)) -> Dict[str, Any]:
    # Simple semantic search reading embeddings.jsonl; FAISS can be added later
    cfg = load_config()
    emb_path = Path(cfg.embedding_output_path)
    if not emb_path.exists():
        return {"results": [], "error": "embeddings not found"}

    try:
        from sentence_transformers import SentenceTransformer
    except Exception:
        return {"results": [], "error": "sentence-transformers not available"}

    model = SentenceTransformer(cfg.embedding_model)
    qv = model.encode([q], show_progress_bar=False)[0].tolist()

    # Read embeddings
    docs = []
    for ln in emb_path.read_text(encoding="utf-8").splitlines():
        try:
            obj = json.loads(ln)
            docs.append(obj)
        except Exception:
            continue

    scored = []
    for d in docs:
        sim = _cosine(qv, d.get("embedding", []))
        scored.append((sim, d.get("thread_id")))
    scored.sort(reverse=True)
    top = scored[:k]

    # Hydrate with indexed JSONL rows if index enabled
    results = []
    idx = JsonlIndex(cfg.index_path)
    if cfg.enable_index:
        idx.load()
        for sim, tid in top:
            rec = idx.get(tid)
            obj = read_record_by_offset(cfg.output_path, rec.offset, rec.length) if rec else None
            results.append({"thread_id": tid, "score": round(sim, 4), "thread": obj})
    else:
        for sim, tid in top:
            results.append({"thread_id": tid, "score": round(sim, 4)})

    return {"results": results}


@app.get("/dashboard", response_class=HTMLResponse)
async def dashboard() -> str:
    cfg = load_config()
    tail_items = _read_jsonl_tail(Path(cfg.output_path), 20)
    rows = []
    for it in tail_items:
        rows.append(
            f"<tr><td>{it.get('subreddit')}</td><td>{it.get('thread_id')}</td><td>{it.get('upvotes')}</td>"
            f"<td>{it.get('conversation_stats', {}).get('max_toxicity', 0.0)}</td>"
            f"<td>{it.get('conversation_stats', {}).get('escalation_index', 0.0)}</td>"
            f"<td><a href='{it.get('url')}' target='_blank'>link</a></td></tr>"
        )
    html = f"""
    <html>
      <head>
        <title>Reddit Flame Dashboard</title>
        <style>
          body {{ font-family: Arial, sans-serif; }}
          table {{ border-collapse: collapse; width: 100%; }}
          th, td {{ border: 1px solid #ddd; padding: 8px; }}
          th {{ background-color: #f2f2f2; }}
        </style>
      </head>
      <body>
        <h2>Recent Threads</h2>
        <table>
          <tr>
            <th>Subreddit</th>
            <th>Thread ID</th>
            <th>Upvotes</th>
            <th>Max Toxicity</th>
            <th>Escalation</th>
            <th>URL</th>
          </tr>
          {''.join(rows)}
        </table>
      </body>
    </html>
    """
    return html
