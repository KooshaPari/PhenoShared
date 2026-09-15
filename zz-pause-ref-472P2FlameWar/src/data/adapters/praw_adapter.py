"""Main PRAW Reddit adapter for FWMS pipeline."""

from __future__ import annotations
from typing import Any, Dict, List, Optional, Generator
import logging

from .praw_config import PRAWConfig
from .async_bridge import AsyncBridge

logger = logging.getLogger(__name__)

# Optional dependencies
try:
    from tqdm import tqdm
except ImportError:
    tqdm = None  # type: ignore


class PRAWRedditAdapter:
    """Adapter for fetching Reddit data using PRAW."""
    
    def __init__(self, config: Optional[PRAWConfig] = None):
        """Initialize adapter with configuration."""
        self.config = config or PRAWConfig()
        self.bridge = AsyncBridge(self.config)
        
    def get_threads(
        self,
        limit: int,
        max_comments: Optional[int] = None,
        target_comments: Optional[int] = None,
        strict: bool = True,
        attempts: int = 3,
        scan_cap: Optional[int] = None,
        num_workers: int = 8,
    ) -> List[Dict[str, Any]]:
        """Get threads from Reddit using PRAW."""
        if not self.bridge.config.client_id or not self.bridge.config.client_secret:
            logger.warning("PRAW credentials not configured, returning empty list")
            return []
            
        logger.info(f"Fetching up to {limit} threads from Reddit")
        
        threads = []
        subreddits = self.bridge.config.subreddits[:5]  # Limit for performance
        
        # Use progress bar if available
        iterator = subreddits
        if tqdm is not None:
            iterator = tqdm(subreddits, desc="Fetching subreddits", unit="sub")
        
        for subreddit in iterator:
            try:
                subreddit_threads = self._fetch_subreddit_sync(subreddit, limit // len(subreddits))
                threads.extend(subreddit_threads)
                
                if len(threads) >= limit:
                    break
                    
            except Exception as e:
                logger.error(f"Error fetching from r/{subreddit}: {e}")
                continue
        
        logger.info(f"Retrieved {len(threads)} threads from Reddit")
        return threads[:limit]
    
    def _fetch_subreddit_sync(self, subreddit_name: str, limit: int) -> List[Dict[str, Any]]:
        """Fetch from subreddit synchronously."""
        try:
            # Create async generator for this subreddit
            async def fetch_gen():
                async for thread in self.bridge.fetch_subreddit_posts(subreddit_name, limit):
                    yield thread
            
            # Convert to list (simplified implementation)
            import asyncio
            
            def run_async():
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                try:
                    async def collect_threads():
                        threads = []
                        async for thread in fetch_gen():
                            threads.append(thread)
                            if len(threads) >= limit:
                                break
                        return threads
                    return loop.run_until_complete(collect_threads())
                finally:
                    loop.close()
            
            # Run in thread to avoid blocking
            import threading
            result_container = []
            error_container = []
            
            def target():
                try:
                    result_container.append(run_async())
                except Exception as e:
                    error_container.append(e)
            
            thread = threading.Thread(target=target)
            thread.start()
            thread.join()
            
            if error_container:
                raise error_container[0]
            
            return result_container[0] if result_container else []
            
        except Exception as e:
            logger.error(f"Error in _fetch_subreddit_sync: {e}")
            return []


# Global convenience functions
def get_threads_praw(
    limit: int,
    max_comments: Optional[int] = None,
    target_comments: Optional[int] = None,
    strict: bool = True,
    attempts: int = 3,
    scan_cap: Optional[int] = None,
    num_workers: int = 8,
) -> List[Dict[str, Any]]:
    """Convenience function to get threads using PRAW."""
    adapter = PRAWRedditAdapter()
    return adapter.get_threads(
        limit=limit,
        max_comments=max_comments,
        target_comments=target_comments,
        strict=strict,
        attempts=attempts,
        scan_cap=scan_cap,
        num_workers=num_workers,
    )


def stream_threads_praw(
    limit: int,
    max_comments: Optional[int] = None,
    target_comments: Optional[int] = None,
    strict: bool = True,
    attempts: int = 3,
    scan_cap: Optional[int] = None,
    num_workers: int = 8,
) -> Generator[Dict[str, Any], None, None]:
    """Convenience function to stream threads using PRAW."""
    adapter = PRAWRedditAdapter()
    threads = adapter.get_threads(
        limit=limit,
        max_comments=max_comments,
        target_comments=target_comments,
        strict=strict,
        attempts=attempts,
        scan_cap=scan_cap,
        num_workers=num_workers,
    )
    
    for thread in threads:
        yield thread
