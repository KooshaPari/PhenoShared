"""Data adapters for fetching conversation threads from various sources.

This module provides adapters for:
- HuggingFace datasets (hf_reddit)
- PRAW Reddit API (praw_reddit)

Main public API:
- get_threads_hf: Fetch a batch of threads from HuggingFace datasets
- stream_threads_hf: Generator that yields threads in batches for pipelined processing
- get_sample_threads: Generate synthetic sample threads for testing/fallback

The HuggingFace adapter has been refactored into smaller modules:
- hf_reddit.py: Main public API (316 lines)
- hf_streaming.py: Streaming collection logic (250 lines)
- hf_cache.py: Visited thread cache management (34 lines)
- hf_utils.py: Utility functions (46 lines)

All modules maintain backward compatibility with the original 679-line implementation.
"""

from .hf_reddit import (
    get_threads_hf,
    stream_threads_hf,
    _HF_STREAMING_AVAILABLE,
)

from .hf_utils import (
    get_sample_threads,
)

__all__ = [
    "get_threads_hf",
    "stream_threads_hf",
    "get_sample_threads",
    "_HF_STREAMING_AVAILABLE",
]
