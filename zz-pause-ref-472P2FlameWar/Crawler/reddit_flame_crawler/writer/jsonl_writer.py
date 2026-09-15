import asyncio
import json
import logging
from pathlib import Path
from typing import Dict

import aiofiles

logger = logging.getLogger(__name__)


async def jsonl_writer(write_queue: asyncio.Queue, dataset_path: str, flush_every: int = 1) -> None:
    path = Path(dataset_path)
    buffer = []
    written = 0
    logger.info("JSONL writer started at %s", path)
    try:
        while True:
            item = await write_queue.get()
            if item is None:
                await _flush(path, buffer)
                logger.info("JSONL writer exiting after writing %s records", written)
                write_queue.task_done()
                break
            buffer.append(item)
            if len(buffer) >= flush_every:
                await _flush(path, buffer)
                written += len(buffer)
                logger.info("Writer flush %s (total=%s)", len(buffer), written)
                buffer.clear()
            write_queue.task_done()
    except asyncio.CancelledError:
        logger.info("JSONL writer cancelled; flushing remaining %s", len(buffer))
        await _flush(path, buffer)
        raise


async def _flush(path: Path, buffer: list[Dict]) -> None:
    if not buffer:
        return
    async with aiofiles.open(path, "a", encoding="utf-8") as f:
        for obj in buffer:
            await f.write(json.dumps(obj, ensure_ascii=False) + "\n")
    try:
        await aiofiles.os.sync()
    except Exception:
        pass
