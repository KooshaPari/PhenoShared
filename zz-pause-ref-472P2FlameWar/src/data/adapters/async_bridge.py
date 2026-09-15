"""Async bridge for PRAW Reddit adapter."""

from __future__ import annotations
from typing import Any, AsyncGenerator, Dict, Optional
import asyncio
import threading
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

# Optional dependencies
try:
    import asyncpraw
    ASYNCPRAW_AVAILABLE = True
except ImportError:
    ASYNCPRAW_AVAILABLE = False
    logger.warning("asyncpraw not available - PRAW adapter will use fallback samples")


class AsyncBridge:
    """Bridge between asyncpraw and synchronous pipeline code."""
    
    def __init__(self, config):
        """Initialize bridge with PRAW configuration."""
        self.config = config
        self._reddit = None
        
    async def _get_reddit_instance(self):
        """Create asyncpraw Reddit instance."""
        if not ASYNCPRAW_AVAILABLE:
            raise ImportError("asyncpraw not available")
            
        if self._reddit is None:
            self._reddit = asyncpraw.Reddit(
                client_id=self.config.client_id,
                client_secret=self.config.client_secret,
                user_agent=self.config.user_agent
            )
        return self._reddit
    
    async def fetch_subreddit_posts(
        self, subreddit_name: str, limit: int
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """Fetch posts from a subreddit asynchronously."""
        try:
            reddit = await self._get_reddit_instance()
            subreddit = await reddit.subreddit(subreddit_name)
            
            # Choose sorting method
            if self.config.historic_source == "new":
                posts = subreddit.new(limit=limit)
            elif self.config.historic_source == "top":
                posts = subreddit.top(time_filter=self.config.time_filter, limit=limit)
            else:  # hot
                posts = subreddit.hot(limit=limit)
            
            async for submission in posts:
                try:
                    # Convert to pipeline format
                    thread_data = await self._convert_submission(submission)
                    if thread_data:
                        yield thread_data
                        
                except Exception as e:
                    logger.debug(f"Error processing submission {submission.id}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Error fetching from r/{subreddit_name}: {e}")
    
    async def _convert_submission(self, submission) -> Optional[Dict[str, Any]]:
        """Convert asyncpraw submission to pipeline format."""
        try:
            # Fetch comments
            await submission.comments.replace_more(limit=0)
            comments = []
            
            for comment in submission.comments.list():
                if not hasattr(comment, 'body') or not comment.body.strip():
                    continue
                    
                # Apply comment filters
                if len(comment.body) < self.config.min_comment_length:
                    continue
                if len(comment.body) > self.config.max_comment_length:
                    continue
                    
                comments.append({
                    "text": comment.body,
                    "author": str(comment.author) if comment.author else "[deleted]",
                    "created_at": datetime.fromtimestamp(
                        comment.created_utc, tz=timezone.utc
                    ).isoformat(),
                    "score": comment.score
                })
                
            # Filter by comment count
            if len(comments) < self.config.min_comments_per_post:
                return None
                
            # Limit comment count
            comments = comments[:self.config.max_comments_per_post]
            
            return {
                "id": f"praw_{submission.id}",
                "source": "praw",
                "subreddit": submission.subreddit.display_name,
                "title": submission.title,
                "text": submission.selftext,
                "author": str(submission.author) if submission.author else "[deleted]",
                "created_at": datetime.fromtimestamp(
                    submission.created_utc, tz=timezone.utc
                ).isoformat(),
                "score": submission.score,
                "url": f"https://reddit.com{submission.permalink}",
                "comments": comments
            }
            
        except Exception as e:
            logger.debug(f"Error converting submission {submission.id}: {e}")
            return None
    
    def run_async_generator(self, async_gen, max_items: Optional[int] = None):
        """Run async generator in synchronous context."""
        def run_in_thread():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                return list(loop.run_until_complete(async_gen))
            finally:
                loop.close()
        
        thread = threading.Thread(target=run_in_thread)
        thread.start()
        thread.join()
        
        # Return empty list if thread failed
        return []
