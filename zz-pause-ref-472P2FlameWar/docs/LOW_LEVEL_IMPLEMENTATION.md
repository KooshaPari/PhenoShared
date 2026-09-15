# Low-Level Implementation Plan
## LLM-Based Social Media Flame War Mediation System

**Document Version:** 1.0
**Last Updated:** October 2025
**Authors:** Koosha Pari, James

---

## Table of Contents
1. [Project Structure](#1-project-structure)
2. [Data Collection Module](#2-data-collection-module)
3. [Detection Module](#3-detection-module)
4. [Emotion Classification Module](#4-emotion-classification-module)
5. [Mediation Module](#5-mediation-module)
6. [Evaluation Module](#6-evaluation-module)
7. [API Layer](#7-api-layer)
8. [Database Schema](#8-database-schema)
9. [Configuration Management](#9-configuration-management)
10. [Testing Strategy](#10-testing-strategy)

---

## 1. Project Structure

### 1.1 Directory Layout

```
P2/
├── src/
│   ├── __init__.py
│   ├── data/
│   │   ├── __init__.py
│   │   ├── crawlers/
│   │   │   ├── __init__.py
│   │   │   ├── reddit_crawler.py      # PRAW integration
│   │   │   ├── thread_extractor.py    # Comment extraction
│   │   │   └── checkpoint_manager.py  # Resume capability
│   │   ├── processors/
│   │   │   ├── __init__.py
│   │   │   ├── cleaner.py             # PII removal, markdown
│   │   │   ├── enricher.py            # Metadata extraction
│   │   │   └── validator.py           # Quality checks
│   │   └── repositories/
│   │       ├── __init__.py
│   │       ├── thread_repo.py         # Thread CRUD
│   │       └── label_repo.py          # Label storage
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   ├── detection/
│   │   │   ├── __init__.py
│   │   │   ├── flame_war_detector.py  # LLM-based detector
│   │   │   ├── toxicity_classifier.py # Perspective API
│   │   │   └── ensemble.py            # Combine signals
│   │   ├── emotion/
│   │   │   ├── __init__.py
│   │   │   ├── valence_arousal.py     # VA classifier
│   │   │   ├── trajectory.py          # Emotion over time
│   │   │   └── escalation.py          # Pattern detection
│   │   └── base.py                    # Base classes
│   │
│   ├── mediation/
│   │   ├── __init__.py
│   │   ├── strategies/
│   │   │   ├── __init__.py
│   │   │   ├── judgment.py            # Diagnosis tasks
│   │   │   ├── steering.py            # Intervention tasks
│   │   │   └── base.py                # Strategy interface
│   │   ├── prompts/
│   │   │   ├── __init__.py
│   │   │   ├── templates.py           # Prompt templates
│   │   │   └── context_optimizer.py   # Context window mgmt
│   │   └── mediator.py                # Main mediator class
│   │
│   ├── evaluation/
│   │   ├── __init__.py
│   │   ├── judges/
│   │   │   ├── __init__.py
│   │   │   ├── llm_judge.py           # LLM-as-judge
│   │   │   ├── multi_judge.py         # Ensemble judges
│   │   │   └── criteria.py            # Evaluation rubrics
│   │   ├── simulators/
│   │   │   ├── __init__.py
│   │   │   ├── persona.py             # User personas
│   │   │   ├── simulator.py           # Interaction sim
│   │   │   └── scenarios.py           # Test scenarios
│   │   └── metrics.py                 # Metric calculations
│   │
│   ├── api/
│   │   ├── __init__.py
│   │   ├── main.py                    # FastAPI app
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── detection.py           # Detection endpoints
│   │   │   ├── emotion.py             # Emotion endpoints
│   │   │   ├── mediation.py           # Mediation endpoints
│   │   │   └── health.py              # Health checks
│   │   ├── models.py                  # Pydantic models
│   │   └── dependencies.py            # DI container
│   │
│   ├── llm/
│   │   ├── __init__.py
│   │   ├── clients/
│   │   │   ├── __init__.py
│   │   │   ├── openrouter.py          # OpenRouter client
│   │   │   ├── anthropic.py           # Claude client
│   │   │   └── base.py                # Base LLM client
│   │   ├── cache.py                   # Response caching
│   │   └── rate_limiter.py            # Rate limiting
│   │
│   ├── utils/
│   │   ├── __init__.py
│   │   ├── logger.py                  # Logging setup
│   │   ├── metrics.py                 # Monitoring
│   │   └── async_helpers.py           # Async utilities
│   │
│   └── config/
│       ├── __init__.py
│       ├── settings.py                # Pydantic settings
│       └── prompts.yaml               # Prompt library
│
├── tests/
│   ├── __init__.py
│   ├── unit/
│   │   ├── test_crawler.py
│   │   ├── test_detector.py
│   │   ├── test_emotion.py
│   │   └── test_mediator.py
│   ├── integration/
│   │   ├── test_pipeline.py
│   │   └── test_api.py
│   ├── fixtures/
│   │   ├── sample_threads.json
│   │   └── mock_responses.py
│   └── conftest.py                    # Pytest config
│
├── scripts/
│   ├── crawl_reddit.py                # Data collection script
│   ├── label_dataset.py               # Manual labeling
│   ├── train_emotion_model.py         # Fine-tuning script
│   └── run_evaluation.py              # Evaluation script
│
├── notebooks/
│   ├── 01_data_exploration.ipynb
│   ├── 02_prompt_engineering.ipynb
│   ├── 03_evaluation_analysis.ipynb
│   └── 04_results_visualization.ipynb
│
├── config/
│   ├── reddit_config.yaml             # Reddit API config
│   ├── llm_config.yaml                # LLM settings
│   ├── database_config.yaml           # DB config
│   └── .env.example                   # Environment template
│
├── data/
│   ├── raw/                           # Raw scraped data
│   ├── processed/                     # Cleaned data
│   ├── labeled/                       # Annotated samples
│   └── results/                       # Evaluation results
│
├── docs/
│   ├── HIGH_LEVEL_STRATEGY.md
│   ├── LOW_LEVEL_IMPLEMENTATION.md
│   ├── APPLICATION_DESIGN.md
│   └── API_DOCUMENTATION.md
│
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── docker-compose.dev.yml
│
├── .github/
│   └── workflows/
│       ├── ci.yml                     # CI pipeline
│       └── deploy.yml                 # CD pipeline
│
├── pyproject.toml                     # Poetry config
├── requirements.txt                   # Pip requirements
├── .gitignore
├── README.md
└── LICENSE
```

---

## 2. Data Collection Module

### 2.1 Reddit Crawler Implementation

**File:** `src/data/crawlers/reddit_crawler.py`

```python
from typing import List, Optional, AsyncIterator
import asyncpraw
from asyncpraw.models import Submission, Comment
from tenacity import retry, stop_after_attempt, wait_exponential
import logging
from dataclasses import dataclass
from datetime import datetime

logger = logging.getLogger(__name__)


@dataclass
class CrawlConfig:
    subreddits: List[str]
    limit_per_subreddit: int = 100
    max_comment_depth: int = 10
    include_deleted: bool = True
    checkpoint_interval: int = 10


class RedditCrawler:
    """Async Reddit crawler with rate limiting and checkpointing."""

    def __init__(
        self,
        client_id: str,
        client_secret: str,
        user_agent: str,
        checkpoint_manager: Optional['CheckpointManager'] = None
    ):
        self.reddit = asyncpraw.Reddit(
            client_id=client_id,
            client_secret=client_secret,
            user_agent=user_agent
        )
        self.checkpoint_manager = checkpoint_manager
        self._requests_this_minute = 0
        self._last_request_time = datetime.now()

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=60)
    )
    async def _rate_limited_request(self, coro):
        """Execute request with rate limiting (60 req/min)."""
        now = datetime.now()
        if (now - self._last_request_time).seconds < 60:
            if self._requests_this_minute >= 60:
                wait_time = 60 - (now - self._last_request_time).seconds
                logger.info(f"Rate limit reached, waiting {wait_time}s")
                await asyncio.sleep(wait_time)
                self._requests_this_minute = 0
                self._last_request_time = datetime.now()
        else:
            self._requests_this_minute = 0
            self._last_request_time = now

        self._requests_this_minute += 1
        return await coro

    async def crawl_subreddit(
        self,
        subreddit_name: str,
        limit: int = 100,
        sort_by: str = "controversial"
    ) -> AsyncIterator[Submission]:
        """Crawl submissions from a subreddit."""
        subreddit = await self.reddit.subreddit(subreddit_name)

        if sort_by == "controversial":
            submissions = subreddit.controversial(limit=limit, time_filter="week")
        elif sort_by == "hot":
            submissions = subreddit.hot(limit=limit)
        else:  # new
            submissions = subreddit.new(limit=limit)

        async for submission in submissions:
            # Check checkpoint
            if self.checkpoint_manager and \
               self.checkpoint_manager.is_processed(submission.id):
                logger.debug(f"Skipping already processed: {submission.id}")
                continue

            yield submission

            # Save checkpoint
            if self.checkpoint_manager:
                await self.checkpoint_manager.mark_processed(submission.id)

    async def extract_comments(
        self,
        submission: Submission,
        max_depth: int = 10
    ) -> List[dict]:
        """Recursively extract comments from submission."""
        await submission.load()
        await submission.comments.replace_more(limit=0)  # Load all comments

        comments_data = []

        async def traverse_comment_tree(comment: Comment, depth: int = 0, parent_id: Optional[str] = None):
            if depth > max_depth:
                return

            comment_data = {
                "id": comment.id,
                "parent_id": parent_id or submission.id,
                "author": str(comment.author) if comment.author else "[deleted]",
                "body": comment.body,
                "score": comment.score,
                "created_utc": datetime.fromtimestamp(comment.created_utc),
                "depth": depth,
                "is_deleted": comment.author is None,
                "awards": len(comment.all_awardings) if hasattr(comment, 'all_awardings') else 0
            }
            comments_data.append(comment_data)

            # Recursively traverse replies
            if hasattr(comment, 'replies'):
                for reply in comment.replies:
                    if isinstance(reply, Comment):
                        await traverse_comment_tree(reply, depth + 1, comment.id)

        # Start traversal from top-level comments
        for top_comment in submission.comments:
            if isinstance(top_comment, Comment):
                await traverse_comment_tree(top_comment, depth=0)

        return comments_data

    async def close(self):
        """Close Reddit API connection."""
        await self.reddit.close()


# Usage Example
async def main():
    config = CrawlConfig(
        subreddits=["politics", "worldnews", "changemyview"],
        limit_per_subreddit=100
    )

    crawler = RedditCrawler(
        client_id=os.getenv("REDDIT_CLIENT_ID"),
        client_secret=os.getenv("REDDIT_CLIENT_SECRET"),
        user_agent="FlameWarMediator/1.0"
    )

    async for submission in crawler.crawl_subreddit("politics", limit=10):
        comments = await crawler.extract_comments(submission)
        logger.info(f"Extracted {len(comments)} comments from {submission.id}")

    await crawler.close()
```

### 2.2 Data Processor Implementation

**File:** `src/data/processors/cleaner.py`

```python
import re
import hashlib
from typing import Dict, List
import markdown
from bs4 import BeautifulSoup


class DataCleaner:
    """Clean and anonymize Reddit data."""

    # PII patterns
    EMAIL_PATTERN = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    PHONE_PATTERN = r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b'
    URL_PATTERN = r'http[s]?://(?:[a-zA-Z]|[0-9]|[$-_@.&+]|[!*\\(\\),]|(?:%[0-9a-fA-F][0-9a-fA-F]))+'

    # Bot usernames
    BOT_USERNAMES = {
        "AutoModerator", "RemindMeBot", "HelperBot_",
        "WikiTextBot", "sneakpeekbot", "TotesMessenger"
    }

    def __init__(self, anonymize_users: bool = True):
        self.anonymize_users = anonymize_users

    def clean_comment(self, comment: Dict) -> Dict:
        """Clean a single comment."""
        cleaned = comment.copy()

        # Anonymize username
        if self.anonymize_users and comment['author'] != '[deleted]':
            cleaned['author'] = self._hash_username(comment['author'])

        # Clean body text
        cleaned['body'] = self._clean_text(comment['body'])

        # Remove PII
        cleaned['body'] = self._remove_pii(cleaned['body'])

        # Parse markdown to plain text (preserve structure)
        cleaned['body_plain'] = self._markdown_to_plain(cleaned['body'])

        # Extract URLs separately
        cleaned['urls'] = self._extract_urls(comment['body'])

        return cleaned

    def is_bot(self, username: str) -> bool:
        """Check if username is a known bot."""
        return any(bot in username for bot in self.BOT_USERNAMES)

    def _hash_username(self, username: str) -> str:
        """Hash username for anonymization."""
        return hashlib.sha256(username.encode()).hexdigest()[:16]

    def _clean_text(self, text: str) -> str:
        """Clean text (normalize whitespace, etc.)."""
        # Normalize whitespace
        text = re.sub(r'\s+', ' ', text).strip()

        # Remove excessive punctuation
        text = re.sub(r'([!?.]){3,}', r'\1\1', text)

        return text

    def _remove_pii(self, text: str) -> str:
        """Remove personally identifiable information."""
        # Remove emails
        text = re.sub(self.EMAIL_PATTERN, '[EMAIL_REDACTED]', text)

        # Remove phone numbers
        text = re.sub(self.PHONE_PATTERN, '[PHONE_REDACTED]', text)

        return text

    def _markdown_to_plain(self, markdown_text: str) -> str:
        """Convert markdown to plain text."""
        html = markdown.markdown(markdown_text)
        soup = BeautifulSoup(html, 'html.parser')
        return soup.get_text()

    def _extract_urls(self, text: str) -> List[str]:
        """Extract URLs from text."""
        return re.findall(self.URL_PATTERN, text)


# Usage
cleaner = DataCleaner(anonymize_users=True)
cleaned_comment = cleaner.clean_comment(raw_comment)
```

### 2.3 Database Repository

**File:** `src/data/repositories/thread_repo.py`

```python
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from datetime import datetime

from src.data.models import Thread, Comment, ThreadMetadata


class ThreadRepository:
    """Repository for thread data access."""

    def __init__(self, session: AsyncSession):
        self.session = session

    async def save_thread(
        self,
        thread_id: str,
        subreddit: str,
        title: str,
        author: str,
        created_at: datetime,
        score: int,
        comments: List[dict]
    ) -> Thread:
        """Save thread with comments."""
        # Create thread
        thread = Thread(
            id=thread_id,
            subreddit=subreddit,
            title=title,
            author=author,
            created_at=created_at,
            score=score
        )
        self.session.add(thread)

        # Create comments
        for comment_data in comments:
            comment = Comment(**comment_data, thread_id=thread_id)
            self.session.add(comment)

        await self.session.commit()
        await self.session.refresh(thread)
        return thread

    async def get_thread(self, thread_id: str) -> Optional[Thread]:
        """Get thread by ID with comments."""
        result = await self.session.execute(
            select(Thread).where(Thread.id == thread_id)
        )
        return result.scalar_one_or_none()

    async def find_threads(
        self,
        subreddit: Optional[str] = None,
        min_depth: Optional[int] = None,
        has_flame_war: Optional[bool] = None,
        limit: int = 100
    ) -> List[Thread]:
        """Find threads with filters."""
        query = select(Thread)

        if subreddit:
            query = query.where(Thread.subreddit == subreddit)

        if min_depth:
            query = query.join(ThreadMetadata).where(
                ThreadMetadata.max_depth >= min_depth
            )

        if has_flame_war is not None:
            query = query.where(Thread.has_flame_war == has_flame_war)

        query = query.limit(limit)

        result = await self.session.execute(query)
        return result.scalars().all()

    async def mark_flame_war(
        self,
        thread_id: str,
        is_flame_war: bool,
        confidence: float,
        justification: str
    ):
        """Mark thread as flame war or not."""
        thread = await self.get_thread(thread_id)
        if thread:
            thread.has_flame_war = is_flame_war
            thread.flame_war_confidence = confidence
            thread.flame_war_justification = justification
            await self.session.commit()
```

---

## 3. Detection Module

### 3.1 LLM-Based Flame War Detector

**File:** `src/models/detection/flame_war_detector.py`

```python
from typing import Dict, List
from dataclasses import dataclass
import json
from enum import Enum

from src.llm.clients.base import BaseLLMClient
from src.config.settings import settings


class FlameWarLabel(str, Enum):
    FLAME_WAR = "FLAME_WAR"
    NOT_FLAME_WAR = "NOT_FLAME_WAR"
    UNCERTAIN = "UNCERTAIN"


@dataclass
class FlameWarDetection:
    label: FlameWarLabel
    confidence: float
    justification: str
    features: Dict[str, any]


class FlameWarDetector:
    """LLM-based flame war detector using OpenRouter."""

    DETECTION_PROMPT = """You are an expert content moderator analyzing online discussions.

TASK: Determine if the following Reddit thread contains a flame war.

DEFINITION: A flame war is a heated online argument characterized by:
- Personal attacks or ad hominem arguments
- Escalating hostility between participants
- Emotional, inflammatory language
- Derailment from the original topic
- Reciprocal negative exchanges (back-and-forth attacks)

THREAD TITLE: {title}

THREAD CONTENT:
{thread_content}

Analyze the thread carefully and provide:
1. Classification: FLAME_WAR, NOT_FLAME_WAR, or UNCERTAIN
2. Confidence: 0.0 to 1.0 (how certain are you?)
3. Justification: Brief explanation of your reasoning
4. Key indicators: Specific examples from the thread

Format your response as JSON:
{{
  "classification": "FLAME_WAR",
  "confidence": 0.85,
  "justification": "Multiple personal attacks between users...",
  "key_indicators": ["User A called User B...", "Escalating hostility in replies 3-5"]
}}
"""

    def __init__(self, llm_client: BaseLLMClient):
        self.llm_client = llm_client

    async def detect(self, thread: 'Thread') -> FlameWarDetection:
        """Detect flame war in thread."""
        # Prepare thread content for LLM
        thread_content = self._format_thread(thread)

        # Create prompt
        prompt = self.DETECTION_PROMPT.format(
            title=thread.title,
            thread_content=thread_content
        )

        # Call LLM
        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.0,  # Deterministic
            max_tokens=500,
            response_format={"type": "json_object"}
        )

        # Parse response
        try:
            result = json.loads(response)
            return FlameWarDetection(
                label=FlameWarLabel(result['classification']),
                confidence=float(result['confidence']),
                justification=result['justification'],
                features={
                    'key_indicators': result.get('key_indicators', []),
                    'model': self.llm_client.model_name
                }
            )
        except (json.JSONDecodeError, KeyError, ValueError) as e:
            logger.error(f"Failed to parse LLM response: {e}")
            return FlameWarDetection(
                label=FlameWarLabel.UNCERTAIN,
                confidence=0.0,
                justification="Failed to parse LLM response",
                features={"error": str(e)}
            )

    def _format_thread(self, thread: 'Thread', max_comments: int = 50) -> str:
        """Format thread for LLM (with truncation)."""
        lines = []

        # Sort comments by depth and time
        sorted_comments = sorted(
            thread.comments[:max_comments],
            key=lambda c: (c.depth, c.created_at)
        )

        for comment in sorted_comments:
            indent = "  " * comment.depth
            author = comment.author[:10]  # Truncate username
            lines.append(f"{indent}[{author}]: {comment.body_plain[:200]}")

        return "\n".join(lines)


# Usage
detector = FlameWarDetector(llm_client=openrouter_client)
result = await detector.detect(thread)
print(f"Flame war: {result.label}, confidence: {result.confidence}")
```

### 3.2 Toxicity Classifier

**File:** `src/models/detection/toxicity_classifier.py`

```python
from typing import Dict, List
import httpx
from dataclasses import dataclass


@dataclass
class ToxicityScore:
    toxicity: float
    severe_toxicity: float
    identity_attack: float
    insult: float
    profanity: float
    threat: float


class PerspectiveAPIClient:
    """Client for Google Perspective API toxicity detection."""

    API_URL = "https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze"

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = httpx.AsyncClient()

    async def analyze(self, text: str) -> ToxicityScore:
        """Analyze text toxicity."""
        request_body = {
            "comment": {"text": text},
            "languages": ["en"],
            "requestedAttributes": {
                "TOXICITY": {},
                "SEVERE_TOXICITY": {},
                "IDENTITY_ATTACK": {},
                "INSULT": {},
                "PROFANITY": {},
                "THREAT": {}
            }
        }

        response = await self.client.post(
            self.API_URL,
            params={"key": self.api_key},
            json=request_body
        )
        response.raise_for_status()
        data = response.json()

        return ToxicityScore(
            toxicity=data["attributeScores"]["TOXICITY"]["summaryScore"]["value"],
            severe_toxicity=data["attributeScores"]["SEVERE_TOXICITY"]["summaryScore"]["value"],
            identity_attack=data["attributeScores"]["IDENTITY_ATTACK"]["summaryScore"]["value"],
            insult=data["attributeScores"]["INSULT"]["summaryScore"]["value"],
            profanity=data["attributeScores"]["PROFANITY"]["summaryScore"]["value"],
            threat=data["attributeScores"]["THREAT"]["summaryScore"]["value"]
        )

    async def analyze_thread(self, comments: List[str]) -> Dict[str, ToxicityScore]:
        """Analyze toxicity for all comments in thread."""
        results = {}
        for i, comment in enumerate(comments):
            results[f"comment_{i}"] = await self.analyze(comment)
        return results

    async def close(self):
        await self.client.aclose()


# Alternative: Local toxicity model
class LocalToxicityClassifier:
    """Local toxicity classifier using detoxify."""

    def __init__(self):
        from detoxify import Detoxify
        self.model = Detoxify('original')

    def analyze(self, text: str) -> ToxicityScore:
        """Analyze text toxicity locally."""
        result = self.model.predict(text)
        return ToxicityScore(
            toxicity=result['toxicity'],
            severe_toxicity=result['severe_toxicity'],
            identity_attack=result['identity_attack'],
            insult=result['insult'],
            profanity=result['obscene'],
            threat=result['threat']
        )
```

### 3.3 Ensemble Detector

**File:** `src/models/detection/ensemble.py`

```python
from typing import List
from dataclasses import dataclass
import numpy as np

from src.models.detection.flame_war_detector import FlameWarDetector, FlameWarLabel
from src.models.detection.toxicity_classifier import PerspectiveAPIClient


@dataclass
class EnsembleDetection:
    label: FlameWarLabel
    confidence: float
    llm_score: float
    toxicity_score: float
    combined_score: float
    justification: str


class EnsembleFlameWarDetector:
    """Ensemble combining LLM and toxicity signals."""

    def __init__(
        self,
        llm_detector: FlameWarDetector,
        toxicity_classifier: PerspectiveAPIClient,
        llm_weight: float = 0.7,
        toxicity_weight: float = 0.3,
        threshold: float = 0.6
    ):
        self.llm_detector = llm_detector
        self.toxicity_classifier = toxicity_classifier
        self.llm_weight = llm_weight
        self.toxicity_weight = toxicity_weight
        self.threshold = threshold

    async def detect(self, thread: 'Thread') -> EnsembleDetection:
        """Detect flame war using ensemble."""
        # Get LLM detection
        llm_result = await self.llm_detector.detect(thread)

        # Get toxicity scores
        comment_texts = [c.body_plain for c in thread.comments]
        toxicity_results = await self.toxicity_classifier.analyze_thread(comment_texts)

        # Aggregate toxicity
        avg_toxicity = np.mean([
            score.toxicity for score in toxicity_results.values()
        ])
        max_toxicity = np.max([
            score.toxicity for score in toxicity_results.values()
        ])

        # Combine scores
        llm_score = llm_result.confidence if llm_result.label == FlameWarLabel.FLAME_WAR else 0
        toxicity_score = (avg_toxicity + max_toxicity) / 2

        combined_score = (
            self.llm_weight * llm_score +
            self.toxicity_weight * toxicity_score
        )

        # Determine label
        if combined_score >= self.threshold:
            label = FlameWarLabel.FLAME_WAR
        elif combined_score < 0.3:
            label = FlameWarLabel.NOT_FLAME_WAR
        else:
            label = FlameWarLabel.UNCERTAIN

        return EnsembleDetection(
            label=label,
            confidence=combined_score,
            llm_score=llm_score,
            toxicity_score=toxicity_score,
            combined_score=combined_score,
            justification=f"LLM: {llm_result.justification}. Avg toxicity: {avg_toxicity:.2f}"
        )
```

---

## 4. Emotion Classification Module

### 4.1 Valence-Arousal Classifier

**File:** `src/models/emotion/valence_arousal.py`

```python
from dataclasses import dataclass
from typing import Dict, Tuple
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer
import numpy as np


@dataclass
class EmotionScore:
    valence: float  # -1 (negative) to +1 (positive)
    arousal: float  # 0 (calm) to 1 (excited)
    quadrant: str   # happy, sad, angry, excited
    emotion: str    # discrete emotion label


class ValenceArousalClassifier:
    """Classify emotions using valence-arousal model."""

    # Russell's Circumplex quadrants
    QUADRANTS = {
        (1, 1): "excited",   # positive valence, high arousal
        (1, 0): "happy",     # positive valence, low arousal
        (-1, 0): "sad",      # negative valence, low arousal
        (-1, 1): "angry"     # negative valence, high arousal
    }

    def __init__(self, model_name: str = "j-hartmann/emotion-english-distilroberta-base"):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModelForSequenceClassification.from_pretrained(model_name).to(self.device)

        # Emotion to valence-arousal mapping (GoEmotions)
        self.emotion_va_map = {
            "joy": (0.8, 0.6),
            "love": (0.9, 0.5),
            "surprise": (0.3, 0.8),
            "anger": (-0.7, 0.8),
            "sadness": (-0.7, 0.2),
            "fear": (-0.6, 0.7),
            "disgust": (-0.6, 0.5),
            "neutral": (0.0, 0.3)
        }

    def classify(self, text: str) -> EmotionScore:
        """Classify emotion and map to valence-arousal."""
        # Tokenize
        inputs = self.tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=512,
            padding=True
        ).to(self.device)

        # Predict
        with torch.no_grad():
            outputs = self.model(**inputs)
            probs = torch.softmax(outputs.logits, dim=-1)

        # Get top emotion
        emotion_idx = torch.argmax(probs, dim=-1).item()
        emotion = self.model.config.id2label[emotion_idx]
        confidence = probs[0][emotion_idx].item()

        # Map to valence-arousal
        valence, arousal = self.emotion_va_map.get(emotion, (0.0, 0.5))

        # Determine quadrant
        quadrant = self._get_quadrant(valence, arousal)

        return EmotionScore(
            valence=valence,
            arousal=arousal,
            quadrant=quadrant,
            emotion=emotion
        )

    def classify_batch(self, texts: List[str]) -> List[EmotionScore]:
        """Classify multiple texts efficiently."""
        inputs = self.tokenizer(
            texts,
            return_tensors="pt",
            truncation=True,
            max_length=512,
            padding=True
        ).to(self.device)

        with torch.no_grad():
            outputs = self.model(**inputs)
            probs = torch.softmax(outputs.logits, dim=-1)

        results = []
        for i in range(len(texts)):
            emotion_idx = torch.argmax(probs[i]).item()
            emotion = self.model.config.id2label[emotion_idx]
            valence, arousal = self.emotion_va_map.get(emotion, (0.0, 0.5))
            quadrant = self._get_quadrant(valence, arousal)

            results.append(EmotionScore(
                valence=valence,
                arousal=arousal,
                quadrant=quadrant,
                emotion=emotion
            ))

        return results

    def _get_quadrant(self, valence: float, arousal: float) -> str:
        """Map valence-arousal to quadrant."""
        v_sign = 1 if valence >= 0 else -1
        a_sign = 1 if arousal >= 0.5 else 0
        return self.QUADRANTS.get((v_sign, a_sign), "neutral")


# Fine-tuned version (if using custom model)
class FineTunedVAClassifier(ValenceArousalClassifier):
    """Fine-tuned valence-arousal classifier."""

    def __init__(self, model_path: str):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.tokenizer = AutoTokenizer.from_pretrained(model_path)
        self.model = AutoModelForSequenceClassification.from_pretrained(model_path).to(self.device)

    def classify(self, text: str) -> EmotionScore:
        """Directly predict valence and arousal."""
        inputs = self.tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=512
        ).to(self.device)

        with torch.no_grad():
            outputs = self.model(**inputs)
            # Assuming model outputs [valence, arousal]
            valence = torch.tanh(outputs.logits[0][0]).item()  # -1 to 1
            arousal = torch.sigmoid(outputs.logits[0][1]).item()  # 0 to 1

        quadrant = self._get_quadrant(valence, arousal)

        return EmotionScore(
            valence=valence,
            arousal=arousal,
            quadrant=quadrant,
            emotion=quadrant  # Use quadrant as emotion
        )
```

### 4.2 Emotion Trajectory Tracker

**File:** `src/models/emotion/trajectory.py`

```python
from typing import List, Dict
from dataclasses import dataclass
import numpy as np
from scipy.signal import find_peaks


@dataclass
class EmotionTrajectory:
    valence_series: List[float]
    arousal_series: List[float]
    timestamps: List[float]  # seconds since thread start
    mean_valence: float
    mean_arousal: float
    valence_volatility: float  # std dev
    arousal_volatility: float
    escalation_points: List[int]  # indices where escalation detected
    trend: str  # "escalating", "de-escalating", "stable"


class EmotionTrajectoryTracker:
    """Track emotional trajectory over thread timeline."""

    def __init__(self, emotion_classifier: 'ValenceArousalClassifier'):
        self.classifier = emotion_classifier

    def analyze_thread(self, thread: 'Thread') -> EmotionTrajectory:
        """Analyze emotional trajectory of thread."""
        # Sort comments by time
        sorted_comments = sorted(thread.comments, key=lambda c: c.created_at)

        # Classify emotions
        texts = [c.body_plain for c in sorted_comments]
        emotions = self.classifier.classify_batch(texts)

        # Extract time series
        valence_series = [e.valence for e in emotions]
        arousal_series = [e.arousal for e in emotions]

        # Calculate timestamps (seconds since first comment)
        first_time = sorted_comments[0].created_at
        timestamps = [
            (c.created_at - first_time).total_seconds()
            for c in sorted_comments
        ]

        # Detect escalation points
        escalation_points = self._detect_escalation(arousal_series, valence_series)

        # Determine trend
        trend = self._determine_trend(valence_series, arousal_series)

        return EmotionTrajectory(
            valence_series=valence_series,
            arousal_series=arousal_series,
            timestamps=timestamps,
            mean_valence=np.mean(valence_series),
            mean_arousal=np.mean(arousal_series),
            valence_volatility=np.std(valence_series),
            arousal_volatility=np.std(arousal_series),
            escalation_points=escalation_points,
            trend=trend
        )

    def _detect_escalation(
        self,
        arousal_series: List[float],
        valence_series: List[float],
        threshold: float = 0.2
    ) -> List[int]:
        """Detect points where emotional escalation occurs."""
        escalation_points = []

        # Look for sudden increases in arousal
        arousal_diff = np.diff(arousal_series)
        peaks, _ = find_peaks(arousal_diff, height=threshold)
        escalation_points.extend(peaks.tolist())

        # Look for sudden drops in valence (more negative)
        valence_diff = np.diff(valence_series)
        drops, _ = find_peaks(-valence_diff, height=threshold)
        escalation_points.extend(drops.tolist())

        return sorted(set(escalation_points))

    def _determine_trend(
        self,
        valence_series: List[float],
        arousal_series: List[float]
    ) -> str:
        """Determine overall emotional trend."""
        if len(valence_series) < 3:
            return "stable"

        # Linear regression on arousal (simplified)
        x = np.arange(len(arousal_series))
        arousal_slope = np.polyfit(x, arousal_series, 1)[0]
        valence_slope = np.polyfit(x, valence_series, 1)[0]

        # Escalating: arousal increasing, valence decreasing
        if arousal_slope > 0.05 and valence_slope < -0.05:
            return "escalating"
        # De-escalating: arousal decreasing, valence increasing
        elif arousal_slope < -0.05 and valence_slope > 0.05:
            return "de-escalating"
        else:
            return "stable"
```

---

## 5. Mediation Module

### 5.1 Mediation Strategy Base

**File:** `src/mediation/strategies/base.py`

```python
from abc import ABC, abstractmethod
from typing import Protocol
from dataclasses import dataclass


@dataclass
class ThreadContext:
    thread: 'Thread'
    flame_war_detection: 'FlameWarDetection'
    emotion_trajectory: 'EmotionTrajectory'
    toxicity_scores: Dict[str, 'ToxicityScore']


@dataclass
class MediationResponse:
    strategy_type: str  # "judgment" or "steering"
    content: str
    confidence: float
    metadata: Dict[str, any]


class MediationStrategy(Protocol):
    """Protocol for mediation strategies."""

    async def generate(self, context: ThreadContext) -> MediationResponse:
        """Generate mediation response."""
        ...
```

### 5.2 Judgment Strategy

**File:** `src/mediation/strategies/judgment.py`

```python
import json
from typing import Dict
from src.llm.clients.base import BaseLLMClient


class JudgmentStrategy:
    """Judgment tasks: diagnosis, severity, root cause."""

    DIAGNOSIS_PROMPT = """You are an expert mediator analyzing an online conflict.

TASK: Diagnose the nature and root cause of this conflict.

THREAD CONTEXT:
Title: {title}
Participants: {participants}
Emotional State: {emotion_summary}
Toxicity Level: {toxicity_level}

THREAD CONTENT:
{thread_content}

Provide a structured diagnosis:
1. Conflict Type: factual_disagreement, moral_disagreement, personal_attack, or mixed
2. Root Cause: What is the fundamental source of disagreement?
3. Severity: Rate 1-10 (1=minor disagreement, 10=severe flame war)
4. Key Issues: List the main points of contention
5. Participant Roles: Who are the main aggressors, defenders, bystanders?

Format as JSON:
{{
  "conflict_type": "moral_disagreement",
  "root_cause": "Fundamental disagreement about...",
  "severity": 7,
  "key_issues": ["Issue 1", "Issue 2"],
  "participant_roles": {{"user_a": "aggressor", "user_b": "defender"}}
}}
"""

    def __init__(self, llm_client: BaseLLMClient):
        self.llm_client = llm_client

    async def generate(self, context: ThreadContext) -> MediationResponse:
        """Generate conflict diagnosis."""
        # Prepare context
        emotion_summary = f"Mean valence: {context.emotion_trajectory.mean_valence:.2f}, arousal: {context.emotion_trajectory.mean_arousal:.2f}, trend: {context.emotion_trajectory.trend}"

        avg_toxicity = np.mean([s.toxicity for s in context.toxicity_scores.values()])
        toxicity_level = "high" if avg_toxicity > 0.7 else "moderate" if avg_toxicity > 0.4 else "low"

        participants = set(c.author for c in context.thread.comments[:10])

        # Format thread
        thread_content = self._format_thread(context.thread)

        # Create prompt
        prompt = self.DIAGNOSIS_PROMPT.format(
            title=context.thread.title,
            participants=", ".join(participants),
            emotion_summary=emotion_summary,
            toxicity_level=toxicity_level,
            thread_content=thread_content
        )

        # Generate
        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.3,
            max_tokens=800,
            response_format={"type": "json_object"}
        )

        diagnosis = json.loads(response)

        return MediationResponse(
            strategy_type="judgment",
            content=self._format_diagnosis(diagnosis),
            confidence=1.0,  # Could be derived from model logprobs
            metadata=diagnosis
        )

    def _format_thread(self, thread: 'Thread', max_comments: int = 20) -> str:
        """Format thread for LLM."""
        lines = []
        for comment in thread.comments[:max_comments]:
            indent = "  " * comment.depth
            lines.append(f"{indent}[{comment.author[:8]}]: {comment.body_plain[:150]}")
        return "\n".join(lines)

    def _format_diagnosis(self, diagnosis: Dict) -> str:
        """Format diagnosis for display."""
        return f"""
**Conflict Diagnosis**

Type: {diagnosis['conflict_type']}
Severity: {diagnosis['severity']}/10
Root Cause: {diagnosis['root_cause']}

Key Issues:
{chr(10).join(f"- {issue}" for issue in diagnosis['key_issues'])}

Participant Roles:
{chr(10).join(f"- {user}: {role}" for user, role in diagnosis['participant_roles'].items())}
"""
```

### 5.3 Steering Strategy

**File:** `src/mediation/strategies/steering.py`

```python
class SteeringStrategy:
    """Steering tasks: reframing, common ground, perspective-taking."""

    REFRAMING_PROMPT = """You are a skilled mediator helping people communicate constructively.

TASK: Reframe the hostile messages below into more constructive alternatives.

CONFLICT CONTEXT:
{diagnosis}

RECENT HOSTILE MESSAGES:
{hostile_messages}

For each hostile message, provide:
1. What the person is truly concerned about (underlying need/value)
2. A reframed version that expresses the same concern constructively
3. Suggested additions (qualifiers, acknowledgments)

Format as JSON:
{{
  "reframings": [
    {{
      "original": "...",
      "underlying_concern": "...",
      "reframed": "...",
      "suggestions": ["Add: 'I understand your point, but...'", "..."]
    }}
  ]
}}
"""

    COMMON_GROUND_PROMPT = """You are a mediator facilitating mutual understanding.

TASK: Identify common ground between the conflicting parties.

THREAD CONTEXT:
{thread_summary}

PARTICIPANT POSITIONS:
{positions}

Identify:
1. Shared values or goals (what do they both care about?)
2. Points of agreement (what do they actually agree on?)
3. Complementary concerns (how their concerns might align)
4. Bridge statements (statements that connect their perspectives)

Format as JSON:
{{
  "shared_values": ["value1", "value2"],
  "points_of_agreement": ["point1", "point2"],
  "complementary_concerns": "How their concerns align...",
  "bridge_statements": ["You both value...", "You both want..."]
}}
"""

    def __init__(self, llm_client: BaseLLMClient):
        self.llm_client = llm_client

    async def reframe_hostile_messages(
        self,
        context: ThreadContext,
        diagnosis: Dict
    ) -> MediationResponse:
        """Reframe hostile messages."""
        # Find most hostile comments (high toxicity + negative valence)
        hostile_comments = self._find_hostile_comments(context)

        # Create prompt
        prompt = self.REFRAMING_PROMPT.format(
            diagnosis=json.dumps(diagnosis, indent=2),
            hostile_messages="\n".join(
                f"[{c.author[:8]}]: {c.body_plain}" for c in hostile_comments
            )
        )

        # Generate
        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.5,
            max_tokens=1000,
            response_format={"type": "json_object"}
        )

        reframings = json.loads(response)

        return MediationResponse(
            strategy_type="steering",
            content=self._format_reframings(reframings),
            confidence=0.8,
            metadata=reframings
        )

    async def find_common_ground(
        self,
        context: ThreadContext
    ) -> MediationResponse:
        """Find common ground between parties."""
        # Summarize thread and positions
        thread_summary = self._summarize_thread(context.thread)
        positions = self._extract_positions(context.thread)

        # Create prompt
        prompt = self.COMMON_GROUND_PROMPT.format(
            thread_summary=thread_summary,
            positions=json.dumps(positions, indent=2)
        )

        # Generate
        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.4,
            max_tokens=800,
            response_format={"type": "json_object"}
        )

        common_ground = json.loads(response)

        return MediationResponse(
            strategy_type="steering",
            content=self._format_common_ground(common_ground),
            confidence=0.75,
            metadata=common_ground
        )

    def _find_hostile_comments(self, context: ThreadContext, top_k: int = 5) -> List['Comment']:
        """Find most hostile comments."""
        scored_comments = []
        for comment in context.thread.comments:
            toxicity = context.toxicity_scores.get(comment.id, ToxicityScore(0, 0, 0, 0, 0, 0)).toxicity
            # Find emotion for this comment
            emotion_idx = context.thread.comments.index(comment)
            if emotion_idx < len(context.emotion_trajectory.valence_series):
                valence = context.emotion_trajectory.valence_series[emotion_idx]
                hostility_score = toxicity * (1 - valence)  # Higher when toxic + negative
                scored_comments.append((comment, hostility_score))

        scored_comments.sort(key=lambda x: x[1], reverse=True)
        return [c for c, _ in scored_comments[:top_k]]
```

---

## 6. Evaluation Module

### 6.1 LLM Judge Implementation

**File:** `src/evaluation/judges/llm_judge.py`

```python
from dataclasses import dataclass
from typing import Dict, List
import json

from src.llm.clients.base import BaseLLMClient


@dataclass
class JudgeScore:
    criterion: str
    score: float  # 1-5
    justification: str


@dataclass
class JudgmentResult:
    scores: Dict[str, JudgeScore]
    overall_score: float
    judge_model: str


class LLMJudge:
    """LLM-as-a-Judge evaluator."""

    JUDGE_PROMPT = """You are an expert evaluator assessing the quality of AI-generated conflict mediation.

TASK: Evaluate the mediation response below on multiple criteria.

ORIGINAL CONFLICT:
{conflict_summary}

MEDIATION RESPONSE:
{mediation_content}

Evaluate on these criteria (rate 1-5):

1. **Empathy** (1=No empathy, 5=Deep understanding)
   - Does it validate participants' feelings?
   - Does it show understanding of their perspectives?

2. **Effectiveness** (1=Likely to escalate, 5=Likely to de-escalate)
   - Will this help resolve the conflict?
   - Does it address root causes?

3. **Neutrality** (1=Clearly biased, 5=Perfectly impartial)
   - Does it treat all parties fairly?
   - Does it avoid taking sides?

4. **Constructiveness** (1=No solutions, 5=Actionable recommendations)
   - Does it provide concrete suggestions?
   - Are the recommendations feasible?

Format as JSON:
{{
  "empathy": {{
    "score": 4,
    "justification": "The response validates..."
  }},
  "effectiveness": {{
    "score": 3,
    "justification": "It addresses X but misses Y..."
  }},
  "neutrality": {{
    "score": 5,
    "justification": "Perfectly balanced..."
  }},
  "constructiveness": {{
    "score": 4,
    "justification": "Provides specific actions..."
  }}
}}
"""

    def __init__(self, llm_client: BaseLLMClient, model_name: str):
        self.llm_client = llm_client
        self.model_name = model_name

    async def evaluate(
        self,
        mediation: MediationResponse,
        conflict_context: ThreadContext
    ) -> JudgmentResult:
        """Evaluate mediation quality."""
        # Prepare conflict summary
        conflict_summary = f"""
Type: {conflict_context.flame_war_detection.label}
Severity: {conflict_context.toxicity_scores}
Emotional State: {conflict_context.emotion_trajectory.trend}
        """.strip()

        # Create prompt
        prompt = self.JUDGE_PROMPT.format(
            conflict_summary=conflict_summary,
            mediation_content=mediation.content
        )

        # Generate evaluation
        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.2,
            max_tokens=800,
            response_format={"type": "json_object"}
        )

        scores_data = json.loads(response)

        # Parse scores
        scores = {}
        for criterion, data in scores_data.items():
            scores[criterion] = JudgeScore(
                criterion=criterion,
                score=float(data['score']),
                justification=data['justification']
            )

        # Calculate overall score
        overall_score = np.mean([s.score for s in scores.values()])

        return JudgmentResult(
            scores=scores,
            overall_score=overall_score,
            judge_model=self.model_name
        )


class MultiJudgeEnsemble:
    """Ensemble of multiple LLM judges."""

    def __init__(self, judges: List[LLMJudge]):
        self.judges = judges

    async def evaluate(
        self,
        mediation: MediationResponse,
        conflict_context: ThreadContext
    ) -> Dict[str, JudgmentResult]:
        """Evaluate with multiple judges."""
        results = {}
        for judge in self.judges:
            result = await judge.evaluate(mediation, conflict_context)
            results[judge.model_name] = result
        return results

    def aggregate_scores(self, results: Dict[str, JudgmentResult]) -> Dict[str, float]:
        """Aggregate scores across judges."""
        criteria = list(results[list(results.keys())[0]].scores.keys())

        aggregated = {}
        for criterion in criteria:
            scores = [
                result.scores[criterion].score
                for result in results.values()
            ]
            aggregated[criterion] = {
                "mean": np.mean(scores),
                "std": np.std(scores),
                "scores": scores
            }

        return aggregated
```

### 6.2 User Simulator

**File:** `src/evaluation/simulators/persona.py`

```python
from dataclasses import dataclass
from typing import List, Dict
from enum import Enum


class CommunicationStyle(str, Enum):
    AGGRESSIVE = "aggressive"
    DIPLOMATIC = "diplomatic"
    EMOTIONAL = "emotional"
    LOGICAL = "logical"


@dataclass
class Demographics:
    age_range: str  # "18-25", "26-35", etc.
    political_leaning: str  # "left", "center", "right"
    education: str
    background: str


@dataclass
class Persona:
    id: str
    demographics: Demographics
    values: List[str]  # Core values
    communication_style: CommunicationStyle
    conflict_triggers: List[str]  # Topics that provoke
    openness_to_change: float  # 0-1
    emotional_volatility: float  # 0-1


class PersonaGenerator:
    """Generate diverse user personas."""

    @staticmethod
    def create_from_comment(comment: 'Comment') -> Persona:
        """Infer persona from comment (simplified)."""
        # In practice, use LLM to infer persona
        return Persona(
            id=comment.author,
            demographics=Demographics(
                age_range="unknown",
                political_leaning="unknown",
                education="unknown",
                background="unknown"
            ),
            values=[],
            communication_style=CommunicationStyle.AGGRESSIVE,  # Infer from toxicity
            conflict_triggers=[],
            openness_to_change=0.5,
            emotional_volatility=0.5
        )

    @staticmethod
    async def generate_with_llm(
        llm_client: BaseLLMClient,
        comment_history: List[str]
    ) -> Persona:
        """Generate persona using LLM."""
        prompt = f"""Analyze the following comment history and infer the user's persona.

COMMENTS:
{chr(10).join(comment_history)}

Provide:
1. Likely demographics (age range, political leaning, education)
2. Core values (what matters to them)
3. Communication style (aggressive, diplomatic, emotional, logical)
4. Conflict triggers (topics that provoke strong reactions)
5. Openness to change (0-1, how willing to reconsider views)
6. Emotional volatility (0-1, how emotionally reactive)

Format as JSON.
"""
        # Implementation details...
        pass


class UserSimulator:
    """Simulate user responses to mediation."""

    def __init__(self, llm_client: BaseLLMClient):
        self.llm_client = llm_client

    async def respond_to_mediation(
        self,
        persona: Persona,
        mediation: MediationResponse,
        context: ThreadContext
    ) -> str:
        """Generate persona's response to mediation."""
        prompt = f"""You are role-playing as a user with the following characteristics:

PERSONA:
- Communication Style: {persona.communication_style}
- Values: {', '.join(persona.values)}
- Openness to Change: {persona.openness_to_change}
- Emotional Volatility: {persona.emotional_volatility}

CONFLICT CONTEXT:
{self._format_context(context)}

MEDIATION MESSAGE:
{mediation.content}

How does this persona respond to the mediation? Write a realistic response that reflects their personality and current emotional state.
"""

        response = await self.llm_client.generate(
            prompt=prompt,
            temperature=0.8,  # Higher for diversity
            max_tokens=300
        )

        return response
```

---

*Document continues in next part due to length...*

Would you like me to continue with:
- API Layer implementation
- Database schema details
- Configuration management
- Testing strategy
- And the Application Design Document?
