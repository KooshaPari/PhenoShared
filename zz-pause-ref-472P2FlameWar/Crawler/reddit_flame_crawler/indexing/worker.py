import asyncio
import json
import logging
from pathlib import Path
from typing import Optional

from .store import JsonlIndex

logger = logging.getLogger(__name__)


async def index_worker(dataset_path: str, index_path: str, poll_interval: float = 1.0) -> None:
    ds = Path(dataset_path)
    idx = JsonlIndex(index_path)
    idx.load()

    pos = idx.resume_position()

    try:
        while True:
            if not ds.exists():
                await asyncio.sleep(poll_interval)
                continue
            updates = 0
            # Use sync file ops in a thread to avoid blocking loop
            def _read_lines(_start: int):
                with ds.open("rb") as f:
                    f.seek(_start)
                    while True:
                        line = f.readline()
                        if not line:
                            return
                        yield line

            for line in await asyncio.to_thread(lambda: list(_read_lines(pos))):
                start = pos
                pos += len(line)
                try:
                    obj = json.loads(line.decode("utf-8"))
                    thread_id = obj.get("thread_id")
                    if thread_id:
                        idx.append(thread_id, start, len(line))
                        updates += 1
                except Exception:
                    continue
            if updates:
                logger.info("Index updated with %s entries; total=%s", updates, len(idx))
                print(f"Index updated with {updates} entries; total={len(idx)}", flush=True)
            await asyncio.sleep(poll_interval)
    except asyncio.CancelledError:
        logger.info("Index worker cancelled; exiting")
        raise
