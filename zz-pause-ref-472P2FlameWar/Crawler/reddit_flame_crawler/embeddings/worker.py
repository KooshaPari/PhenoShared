import asyncio
import json
import logging
from pathlib import Path
from typing import Dict, List

import aiofiles
from sentence_transformers import SentenceTransformer

logger = logging.getLogger(__name__)


async def read_new_lines(path: Path, start_pos: int) -> tuple[List[str], int]:
    new_lines: List[str] = []
    pos = start_pos
    async with aiofiles.open(path, "r", encoding="utf-8") as f:
        await f.seek(start_pos)
        while True:
            line = await f.readline()
            if not line:
                break
            new_lines.append(line.rstrip("\n"))
        pos = await f.tell()
    return new_lines, pos


async def write_embeddings(path: Path, records: List[Dict]) -> None:
    async with aiofiles.open(path, "a", encoding="utf-8") as f:
        for rec in records:
            await f.write(json.dumps(rec) + "\n")


async def embedding_worker(
    dataset_path: str,
    embedding_output_path: str,
    model_name: str,
    batch_size: int = 64,
    poll_interval: float = 2.0,
) -> None:
    ds_path = Path(dataset_path)
    out_path = Path(embedding_output_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    model = SentenceTransformer(model_name)
    logger.info("Embedding worker loaded model: %s", model_name)

    pos = 0
    if ds_path.exists():
        pos = ds_path.stat().st_size

    try:
        while True:
            lines, pos = await read_new_lines(ds_path, pos)
            if not lines:
                await asyncio.sleep(poll_interval)
                continue
            records = []
            texts = []
            for ln in lines:
                try:
                    obj = json.loads(ln)
                except Exception:
                    continue
                thread_id = obj.get("thread_id")
                title = obj.get("title", "")
                comments = obj.get("comments", [])
                comment_texts = [c.get("body", "") for c in comments]
                joined = title + "\n" + "\n".join(comment_texts)
                texts.append(joined)
                records.append({"thread_id": thread_id})
            if not texts:
                continue
            vectors = model.encode(texts, batch_size=batch_size, show_progress_bar=False).tolist()
            out = []
            for rec, vec in zip(records, vectors):
                out.append({"thread_id": rec["thread_id"], "embedding": vec})
            await write_embeddings(out_path, out)
            logger.info("Embedding batch written: %s items", len(out))
    except asyncio.CancelledError:
        logger.info("Embedding worker cancelled; exiting")
        raise
