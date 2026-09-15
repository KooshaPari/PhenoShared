"""PRAW Reddit adapter configuration."""

from __future__ import annotations
from typing import List, Optional
from dataclasses import dataclass


@dataclass
class PRAWConfig:
    """Configuration for PRAW Reddit adapter"""

    # Reddit API credentials
    client_id: str = ""
    client_secret: str = ""
    user_agent: str = "FWMS/1.0"

    # Crawling parameters
    subreddits: Optional[List[str]] = None
    max_posts_per_subreddit: int = 100
    historic_source: str = "new"  # new|top|hot
    time_filter: str = "week"

    # Rate limiting
    global_rps: float = 3.0
    subreddit_rps: float = 1.0

    # Performance
    max_concurrent_requests: int = 10
    request_timeout: float = 30.0
    max_retries: int = 3
    retry_backoff: float = 1.0

    # Content filtering
    min_comment_length: int = 10
    max_comment_length: int = 10000
    min_comments_per_post: int = 5
    max_comments_per_post: int = 1000

    def __post_init__(self):
        """Initialize defaults and validate configuration."""
        if self.subreddits is None:
            self.subreddits = [
                "AskReddit", "politics", "news", "worldnews", 
                "science", "technology", "gaming"
            ]
        
        # Validate numeric values
        if self.max_posts_per_subreddit <= 0:
            self.max_posts_per_subreddit = 100
        if self.global_rps <= 0:
            self.global_rps = 3.0
        if self.subreddit_rps <= 0:
            self.subreddit_rps = 1.0
