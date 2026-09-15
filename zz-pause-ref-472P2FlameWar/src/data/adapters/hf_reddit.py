"""Hugging Face Reddit adapter with streaming support."""

from __future__ import annotations

import itertools
import logging
import os
from typing import Any, Dict, Generator, Iterable, List, Optional

from .hf_streaming import iter_threads
from .hf_utils import get_sample_threads

logger = logging.getLogger(__name__)

try:  # pragma: no cover - optional dependency
    from datasets import load_dataset
except Exception:  # pragma: no cover - optional dependency
    load_dataset = None  # type: ignore[assignment]

_HF_STREAMING_AVAILABLE: Optional[bool] = None


def _ensure_hf_timeouts() -> None:
    timeout = os.environ.get("HF_HUB_READ_TIMEOUT") or os.environ.get("HF_DATASET_TIMEOUT") or "60"
    os.environ.setdefault("HF_HUB_READ_TIMEOUT", timeout)
    os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", timeout)
    os.environ.setdefault("HF_HUB_HTTP_TIMEOUT", timeout)
    os.environ.setdefault("HF_DATASETS_DOWNLOAD_TIMEOUT", timeout)


def _resolve_dataset_name() -> str:
    try:
        from ...config.settings import settings as _settings

        return getattr(_settings, "hf_dataset_name", "fddemarco/pushshift-reddit-comments")
    except Exception:
        return "fddemarco/pushshift-reddit-comments"


def _resolve_root_buffer(root_buffer: Optional[float]) -> float:
    if root_buffer is not None and root_buffer > 0:
        return float(root_buffer)
    env_value = os.environ.get("HF_ROOT_BUFFER") or os.environ.get("FWMS_HF_ROOT_BUFFER")
    if env_value:
        try:
            value = float(env_value)
            if value > 0:
                return value
        except ValueError:
            logger.warning("Invalid HF_ROOT_BUFFER value '%s'; ignoring", env_value)
    return 4.0


def _try_load_dataset(dataset_name: str, splits: Iterable[str], download_config: Any) -> tuple[Optional[Any], Optional[Exception]]:
    if load_dataset is None:
        return None, ImportError("datasets package not available")

    last_error: Optional[Exception] = None
    for split in splits:
        try:

            # Call load_dataset with explicit arguments to avoid type issues
            if download_config is not None:
                dataset_iter = load_dataset(dataset_name, split=split, streaming=True, download_config=download_config)
            else:
                dataset_iter = load_dataset(dataset_name, split=split, streaming=True)
            return dataset_iter, None
        except Exception as exc:  # pragma: no cover - network dependent
            last_error = exc
            continue
    return None, last_error


def _load_streaming_iterator(dataset_name: str, attempts: int) -> tuple[Optional[Any], Optional[Exception]]:
    splits_to_try = ("train", "default", "all")
    download_config = None
    try:  # pragma: no cover - optional dependency
        if load_dataset is not None:
            from datasets.utils.download_manager import DownloadConfig

            download_config = DownloadConfig(max_retries=2)
    except Exception:
        download_config = None

    last_error: Optional[Exception] = None
    for _ in range(max(1, attempts)):
        iterator, err = _try_load_dataset(dataset_name, splits_to_try, download_config)
        if iterator is not None:
            return iterator, None
        last_error = err
    return None, last_error


def _strict_value(strict: Optional[bool]) -> bool:
    if strict is not None:
        return strict
    try:
        from ...config.settings import settings as _settings

        return bool(getattr(_settings, "hf_strict_min_comments_default", True))
    except Exception:
        env = os.environ.get("HF_STRICT_MIN_COMMENTS", "0")
        return str(env).lower() in {"1", "true", "yes"}


def _collect_threads_from_iterator(
    ds_iter: Iterable[Dict[str, Any]],
    *,
    limit: int,
    max_comments: int,
    target_comments: int,
    scan_cap: int,
    root_buffer: float,
) -> List[Dict[str, Any]]:
    return list(
        itertools.islice(
            iter_threads(
                ds_iter,
                limit=limit,
                max_comments=max_comments,
                target_comments=target_comments,
                scan_cap=scan_cap,
                root_buffer=root_buffer,
            ),
            limit,
        )
    )


def get_threads_hf(
    limit: int = 3,
    max_comments: int = 20,
    target_comments: int = 10,
    strict: bool | None = None,
    attempts: int = 3,
    scan_cap: int = 20000,
    num_workers: int = 1,  # kept for API compatibility
    parallel_shards: int = 5,  # kept for API compatibility
    root_buffer: float | None = None,
) -> List[Dict[str, Any]]:
    global _HF_STREAMING_AVAILABLE
    del num_workers, parallel_shards

    _ensure_hf_timeouts()
    dataset_name = _resolve_dataset_name()
    effective_root = _resolve_root_buffer(root_buffer)

    iterator, error = _load_streaming_iterator(dataset_name, attempts)
    if iterator is not None:
        _HF_STREAMING_AVAILABLE = True

        threads = _collect_threads_from_iterator(
            iterator,
            limit=limit,
            max_comments=max_comments,
            target_comments=target_comments,
            scan_cap=scan_cap,
            root_buffer=effective_root,
        )

        if threads:
            return threads[:limit]

        if _strict_value(strict):
            raise RuntimeError(f"HuggingFace dataset unavailable or insufficient threads: {error}")

    _HF_STREAMING_AVAILABLE = False
    logger.info("Falling back to sample threads for HF adapter: %s", error)
    return get_sample_threads(limit)


def stream_threads_hf(
    *,
    limit: int = 100,
    max_comments: int = 20,
    target_comments: int = 10,
    strict: bool = True,
    attempts: int = 3,
    scan_cap: int = 50000,
    parallel_shards: int = 5,  # kept for API compatibility
    root_buffer: float = 4.0,
    yield_batch_size: int = 100,
    batch_size: Optional[int] = None,
) -> Generator[List[Dict[str, Any]], None, None]:
    global _HF_STREAMING_AVAILABLE
    del parallel_shards

    if batch_size is not None:
        yield_batch_size = batch_size

    _ensure_hf_timeouts()
    dataset_name = _resolve_dataset_name()
    effective_root = _resolve_root_buffer(root_buffer)

    iterator, error = _load_streaming_iterator(dataset_name, attempts)
    yielded = 0

    if iterator is not None:
        _HF_STREAMING_AVAILABLE = True

        batch: List[Dict[str, Any]] = []
        for thread in iter_threads(
            iterator,
            limit=limit,
            max_comments=max_comments,
            target_comments=target_comments,
            scan_cap=scan_cap,
            root_buffer=effective_root,
        ):
            batch.append(thread)
            if len(batch) >= yield_batch_size:
                yield batch
                yielded += len(batch)
                batch = []
            if yielded >= limit:
                break

        if batch and yielded < limit:
            yield batch
            yielded += len(batch)

        if yielded:
            return

        if strict:
            raise RuntimeError(f"HuggingFace dataset unavailable or insufficient threads: {error}")

    fallback = get_sample_threads(limit)
    _HF_STREAMING_AVAILABLE = False
    for i in range(0, len(fallback), yield_batch_size):
        yield fallback[i : i + yield_batch_size]
