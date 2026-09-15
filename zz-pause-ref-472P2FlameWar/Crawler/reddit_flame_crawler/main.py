import asyncio
import logging
import signal
from typing import List, Optional

from .config import load_config
from .utils.logging_utils import setup_logging
from .crawler.reddit_client import init_reddit_client
from .crawler.producer import ProducerManager
from .crawler.consumer import ConsumerManager
from .writer.jsonl_writer import jsonl_writer
from .utils.checkpoint_store import CheckpointStore


logger = logging.getLogger(__name__)


async def heartbeat(raw_q: asyncio.Queue, write_q: asyncio.Queue, stop_event: asyncio.Event) -> None:
    while not stop_event.is_set():
        logger.info("Heartbeat: raw_q=%s write_q=%s", raw_q.qsize(), write_q.qsize())
        await asyncio.sleep(5)


async def run() -> None:
    cfg = load_config()
    setup_logging(cfg.log_level, verbose=cfg.verbose_log, force_print_flush=cfg.force_print_flush)

    print(
        "Config: subreddits=", cfg.subreddits,
        ", max_posts=", cfg.max_posts,
        ", producer_workers=", cfg.producer_workers,
        ", consumer_workers=", cfg.consumer_workers,
        ", global_rps=", cfg.global_rps,
        ", subreddit_rps=", cfg.subreddit_rps,
        ", comment_concurrency=", cfg.comment_concurrency,
        ", producer_page_size=", cfg.producer_page_size,
        ", raw_queue_max=", cfg.raw_queue_max,
        ", write_queue_max=", cfg.write_queue_max,
        ", backfill_on_start=", cfg.backfill_on_start,
        ", live_enabled=", cfg.live_enabled,
        ", live_skip_existing=", cfg.live_skip_existing,
        ", historic_source=", cfg.historic_source,
        ", historic_time_filter=", cfg.historic_time_filter,
        ", dedup_strategy=", cfg.dedup_strategy,
        ", output_path=", cfg.output_path,
        sep="",
        flush=True,
    )

    raw_queue: asyncio.Queue = asyncio.Queue(maxsize=cfg.raw_queue_max)
    write_queue: asyncio.Queue = asyncio.Queue(maxsize=cfg.write_queue_max)

    checkpoints = CheckpointStore(cfg.checkpoint_path, autoflush_every=cfg.checkpoint_autoflush_every)
    await checkpoints.load()

    reddit = await init_reddit_client(cfg)

    stop_event = asyncio.Event()

    producer = ProducerManager(
        reddit=reddit,
        subreddits=cfg.subreddits,
        raw_queue=raw_queue,
        global_rps=cfg.global_rps,
        subreddit_rps=cfg.subreddit_rps,
        producer_workers=cfg.producer_workers,
        historic_source=cfg.historic_source,
        time_filter=cfg.historic_time_filter,
        max_posts=cfg.max_posts,
        live_enabled=cfg.live_enabled,
        stop_event=stop_event,
        page_size=cfg.producer_page_size,
    )

    consumer = ConsumerManager(
        raw_queue=raw_queue,
        write_queue=write_queue,
        workers=cfg.consumer_workers,
        comment_concurrency=cfg.comment_concurrency,
        enable_hf_models=cfg.enable_hf_models,
        stop_event=stop_event,
    )

    writer_task = asyncio.create_task(jsonl_writer(write_queue, cfg.output_path, flush_every=cfg.flush_every))
    producer_task = asyncio.create_task(producer.run())
    consumer_task = asyncio.create_task(consumer.run())
    heartbeat_task = asyncio.create_task(heartbeat(raw_queue, write_queue, stop_event))

    loop = asyncio.get_running_loop()
    def _handle_signal(*_: int) -> None:
        print("Interrupt detected. Stopping producers...", flush=True)
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, _handle_signal)
        except NotImplementedError:
            pass

    try:
        await stop_event.wait()
    finally:
        # 1) Stop producers
        print("Producers stopping. No more fetches will be scheduled.", flush=True)
        producer_task.cancel()
        await asyncio.gather(producer_task, return_exceptions=True)

        # 2) Switch all threads to consume raw_q
        print("All threads consuming raw_q until empty...", flush=True)
        for _ in range(cfg.consumer_workers):
            await raw_queue.put(None)
        await asyncio.gather(consumer_task, return_exceptions=True)

        # 3) Stop writer after consumers finish
        print("Writer flushing remaining entries and exiting...", flush=True)
        await write_queue.put(None)
        await asyncio.gather(writer_task, return_exceptions=True)

        heartbeat_task.cancel()
        await asyncio.gather(heartbeat_task, return_exceptions=True)
        try:
            await reddit.close()
        except Exception:
            pass
        await checkpoints.flush()


def main() -> None:
    asyncio.run(run())
