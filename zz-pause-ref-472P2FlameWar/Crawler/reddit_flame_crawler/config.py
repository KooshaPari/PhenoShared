import os
from dataclasses import dataclass, field
from typing import List
from pathlib import Path
from dotenv import load_dotenv


load_dotenv()


@dataclass
class Config:
    subreddits: List[str] = field(default_factory=lambda: ["AskReddit"])
    max_posts: int = 0  # per-subreddit; 0 means unlimited
    output_path: str = str(Path("reddit_flame_crawler/datasets/reddit_flame_dataset.jsonl"))
    rate_limit_delay: float = 1.0
    reddit_config_section: str = "default"

    # analysis
    use_perspective_api: bool = False
    perspective_api_key: str = ""
    enable_hf_models: bool = False

    # workers and queues
    producer_workers: int = 4
    consumer_workers: int = 8
    raw_queue_max: int = 2000
    write_queue_max: int = 2000

    # rate limits (token bucket)
    global_rps: float = 6.0
    subreddit_rps: float = 2.0
    comment_concurrency: int = 8
    producer_page_size: int = 64

    # modes
    backfill_on_start: bool = True
    live_skip_existing: bool = True
    live_enabled: bool = True
    historic_source: str = "new"  # new|top
    historic_time_filter: str = "week"

    # dedup
    dedup_strategy: str = "none"  # none|checkpoint|index

    # checkpoints
    checkpoint_path: str = str(Path("reddit_flame_crawler/datasets/checkpoints.json"))
    checkpoint_autoflush_every: int = 5

    # embeddings
    enable_embeddings: bool = False
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_output_path: str = str(Path("reddit_flame_crawler/datasets/embeddings.jsonl"))
    embedding_batch_size: int = 64

    # index
    enable_index: bool = False
    index_path: str = str(Path("reddit_flame_crawler/datasets/index.jsonl"))

    # writer
    flush_every: int = 10

    # logging
    log_level: str = os.getenv("LOG_LEVEL", "INFO")
    verbose_log: bool = False
    force_print_flush: bool = False


def _parse_subreddits(value: str) -> List[str]:
    if not value:
        return ["AskReddit"]
    parts = [p.strip() for p in value.split(",")]
    return [p for p in parts if p]


def ensure_output_path(path: str) -> str:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    if not p.exists():
        p.touch()
    return str(p)


def load_config() -> Config:
    cfg = Config(
        subreddits=_parse_subreddits(os.getenv("SUBREDDITS", "AskReddit")),
        max_posts=int(os.getenv("MAX_POSTS", "0") or 0),
        output_path=os.getenv("OUTPUT_PATH", str(Path("reddit_flame_crawler/datasets/reddit_flame_dataset.jsonl"))),
        rate_limit_delay=float(os.getenv("RATE_LIMIT_DELAY", "1.0")),
        reddit_config_section=os.getenv("REDDIT_CONFIG_SECTION", "default"),
        use_perspective_api=os.getenv("USE_PERSPECTIVE_API", "false").lower() == "true",
        perspective_api_key=os.getenv("PERSPECTIVE_API_KEY", ""),
        enable_hf_models=os.getenv("ENABLE_HF_MODELS", "false").lower() == "true",
        producer_workers=int(os.getenv("PRODUCER_WORKERS", "0") or 0) or None,
        consumer_workers=int(os.getenv("CONSUMER_WORKERS", "8") or 8),
        raw_queue_max=int(os.getenv("RAW_QUEUE_MAX", "2000") or 2000),
        write_queue_max=int(os.getenv("WRITE_QUEUE_MAX", "2000") or 2000),
        global_rps=float(os.getenv("GLOBAL_RPS", "6.0") or 6.0),
        subreddit_rps=float(os.getenv("SUBREDDIT_RPS", "2.0") or 2.0),
        comment_concurrency=int(os.getenv("COMMENT_CONCURRENCY", "8") or 8),
        producer_page_size=int(os.getenv("PRODUCER_PAGE_SIZE", "64") or 64),
        backfill_on_start=os.getenv("BACKFILL_ON_START", "true").lower() == "true",
        live_skip_existing=os.getenv("LIVE_SKIP_EXISTING", "true").lower() == "true",
        live_enabled=os.getenv("LIVE_ENABLED", "true").lower() == "true",
        historic_source=os.getenv("HISTORIC_SOURCE", "new"),
        historic_time_filter=os.getenv("HISTORIC_TIME_FILTER", "week"),
        dedup_strategy=os.getenv("DEDUP_STRATEGY", "none"),
        checkpoint_path=os.getenv("CHECKPOINT_PATH", str(Path("reddit_flame_crawler/datasets/checkpoints.json"))),
        checkpoint_autoflush_every=int(os.getenv("CHECKPOINT_AUTOFLUSH_EVERY", "5") or 5),
        enable_embeddings=os.getenv("ENABLE_EMBEDDINGS", "false").lower() == "true",
        embedding_model=os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2"),
        embedding_output_path=os.getenv("EMBEDDING_OUTPUT_PATH", str(Path("reddit_flame_crawler/datasets/embeddings.jsonl"))),
        embedding_batch_size=int(os.getenv("EMBEDDING_BATCH_SIZE", "64") or 64),
        enable_index=os.getenv("ENABLE_INDEX", "false").lower() == "true",
        index_path=os.getenv("INDEX_PATH", str(Path("reddit_flame_crawler/datasets/index.jsonl"))),
        flush_every=int(os.getenv("FLUSH_EVERY", "10") or 10),
        verbose_log=os.getenv("VERBOSE_LOG", "false").lower() == "true",
        force_print_flush=os.getenv("FORCE_PRINT_FLUSH", "true").lower() == "true",
    )

    if cfg.producer_workers is None or cfg.producer_workers <= 0:
        cfg.producer_workers = max(1, min(len(cfg.subreddits), 4))

    cfg.output_path = ensure_output_path(cfg.output_path)
    ensure_output_path(cfg.embedding_output_path)
    Path(cfg.checkpoint_path).parent.mkdir(parents=True, exist_ok=True)
    if not Path(cfg.checkpoint_path).exists():
        Path(cfg.checkpoint_path).write_text("{}", encoding="utf-8")
    Path(cfg.index_path).parent.mkdir(parents=True, exist_ok=True)
    if not Path(cfg.index_path).exists():
        Path(cfg.index_path).touch()
    return cfg
