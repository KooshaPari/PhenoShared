# Research Intelligence Engine + Agent Roles Library Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a plugin-based multi-source research crawler with tiered scheduling + global SQLite DB + project mirror + MCP tools + session-start hook injection, plus a 20+ role agent library with YAML specs that render to `.md` agent files and auto-register hooks.

**Architecture:** Two new Python packages — `research_engine` (src/research_engine/) and `agent_roles` (src/agent_roles/) — following identical patterns to the existing `docs_engine` package. `CrawlerRegistry` singleton holds `BaseCrawler` subclasses; APScheduler dispatches tiered jobs. `AgentRoleSpec` Pydantic models render to agents/ markdown + hook-config.yaml entries.

**Tech Stack:** Python 3.12+, pydantic, apscheduler, httpx, praw (already in pyproject.toml), feedparser, arxiv, scholarly, tenacity, structlog, typer, FastMCP. uv for deps. pytest + hypothesis for tests.

---

## DAG

```
T1 (deps) → T2 (schema) → T3 (db) → T4 (base crawler) → T5-T11 (crawlers, parallel) → T12 (scheduler) → T13 (topics) → T14 (digest) → T15 (session hook) → T16 (MCP tools) → T17 (CLI) → T18 (wire into server.py) → T19 (agent roles spec+renderer) → T20-T22 (role YAMLs) → T23 (hook registrar) → T24 (roles CLI) → T25 (integration tests)
```

---

## Phase 1: Foundation

### Task 1: Add missing dependencies to pyproject.toml

**Files:**
- Modify: `pyproject.toml`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_deps.py
# @trace FR-RE-001
import importlib
import pytest

@pytest.mark.parametrize("mod", [
    "apscheduler",
    "feedparser",
    "arxiv",
    "scholarly",
])
def test_dep_importable(mod: str) -> None:
    importlib.import_module(mod)
```

Run: `uv run pytest tests/research_engine/test_deps.py -v`
Expected: FAIL — ModuleNotFoundError for apscheduler (and others)

**Step 2: Add deps**

In `pyproject.toml`, under `[project] dependencies`, add after the `praw` line:
```
"apscheduler>=3.10.4",
"feedparser>=6.0.11",
"arxiv>=2.1.3",
"scholarly>=1.7.11",
```

**Step 3: Install**

```bash
cd /Users/<REDACTED>/temp-PRODVERCEL/485/kush/thegent && uv sync
```

**Step 4: Run test**

```bash
uv run pytest tests/research_engine/test_deps.py -v
```
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add pyproject.toml uv.lock tests/research_engine/test_deps.py tests/research_engine/__init__.py
git commit -m "feat(research-engine): add apscheduler/feedparser/arxiv/scholarly deps"
```

---

### Task 2: ResearchItem schema + DB schema

**Files:**
- Create: `src/research_engine/__init__.py`
- Create: `src/research_engine/schema.py`
- Create: `tests/research_engine/__init__.py`
- Create: `tests/research_engine/test_schema.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_schema.py
# @trace FR-RE-002
from datetime import datetime, timezone

def test_research_item_roundtrip() -> None:
    from research_engine.schema import ResearchItem
    item = ResearchItem(
        slug="abc123def456",
        source="hn",
        url="https://news.ycombinator.com/item?id=1",
        title="Test Item",
        summary="A summary",
        score=100,
        tags=["python", "mcp"],
        fetched_at=datetime.now(timezone.utc),
        relevance=0.85,
    )
    assert item.slug == "abc123def456"
    assert item.source == "hn"
    assert item.relevance == 0.85

def test_research_item_slug_from_url() -> None:
    from research_engine.schema import ResearchItem
    item = ResearchItem.from_url(
        url="https://news.ycombinator.com/item?id=42",
        source="hn",
        title="Test",
        summary="",
        score=0,
        tags=[],
        fetched_at=datetime.now(timezone.utc),
        relevance=0.0,
    )
    assert len(item.slug) == 12
    assert item.slug.isalnum() or all(c in "0123456789abcdef" for c in item.slug)
```

Run: `uv run pytest tests/research_engine/test_schema.py -v`
Expected: FAIL — ModuleNotFoundError: research_engine

**Step 2: Create `src/research_engine/__init__.py`**

```python
"""Research Intelligence Engine — multi-source crawler with tiered scheduling."""

__version__ = "0.1.0"
```

**Step 3: Create `src/research_engine/schema.py`**

```python
"""ResearchItem Pydantic model — canonical data unit for all crawlers."""
from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import ClassVar, Literal

from pydantic import BaseModel, Field

Source = Literal["hn", "reddit", "x", "arxiv", "github", "scholar", "pypi", "npm", "crates", "rss", "ddg", "other"]


class ResearchItem(BaseModel):
    """Single research finding from any source."""

    slug: str = Field(description="sha256[:12] of url — dedup key")
    source: Source
    url: str
    title: str
    summary: str
    score: int = Field(default=0, description="upvotes / stars / citations")
    tags: list[str] = Field(default_factory=list, description="matched topic tags")
    fetched_at: datetime
    relevance: float = Field(default=0.0, ge=0.0, le=1.0, description="topic match score")

    # SQLite DDL — shared across ResearchStore instances
    DDL: ClassVar[str] = """
        CREATE TABLE IF NOT EXISTS research_items (
            slug        TEXT PRIMARY KEY,
            source      TEXT NOT NULL,
            url         TEXT NOT NULL,
            title       TEXT NOT NULL,
            summary     TEXT NOT NULL,
            score       INTEGER NOT NULL DEFAULT 0,
            tags        TEXT NOT NULL DEFAULT '[]',
            fetched_at  TEXT NOT NULL,
            relevance   REAL NOT NULL DEFAULT 0.0
        );
        CREATE INDEX IF NOT EXISTS idx_source ON research_items (source);
        CREATE INDEX IF NOT EXISTS idx_fetched_at ON research_items (fetched_at DESC);
        CREATE INDEX IF NOT EXISTS idx_relevance ON research_items (relevance DESC);
    """

    @classmethod
    def from_url(cls, *, url: str, source: Source, **kwargs) -> "ResearchItem":
        slug = hashlib.sha256(url.encode()).hexdigest()[:12]
        return cls(slug=slug, source=source, url=url, **kwargs)
```

**Step 4: Run test**

```bash
uv run pytest tests/research_engine/test_schema.py -v
```
Expected: PASS (2 tests)

**Step 5: Commit**

```bash
git add src/research_engine/ tests/research_engine/
git commit -m "feat(research-engine): ResearchItem schema with slug dedup"
```

---

### Task 3: ResearchStore (SQLite persistence)

**Files:**
- Create: `src/research_engine/store.py`
- Create: `tests/research_engine/test_store.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_store.py
# @trace FR-RE-003
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
import pytest
from research_engine.schema import ResearchItem


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    return tmp_path / "research.db"


@pytest.fixture
def item() -> ResearchItem:
    return ResearchItem.from_url(
        url="https://news.ycombinator.com/item?id=99",
        source="hn",
        title="Test HN Item",
        summary="A cool project",
        score=500,
        tags=["python", "ai"],
        fetched_at=datetime.now(timezone.utc),
        relevance=0.9,
    )


def test_upsert_and_get_recent(db_path: Path, item: ResearchItem) -> None:
    from research_engine.store import ResearchStore
    store = ResearchStore(db_path)
    store.upsert(item)
    results = store.get_recent(hours=1, limit=10)
    assert len(results) == 1
    assert results[0].slug == item.slug


def test_search_by_title(db_path: Path, item: ResearchItem) -> None:
    from research_engine.store import ResearchStore
    store = ResearchStore(db_path)
    store.upsert(item)
    results = store.search("cool project")
    assert results[0].slug == item.slug


def test_upsert_dedup(db_path: Path, item: ResearchItem) -> None:
    from research_engine.store import ResearchStore
    store = ResearchStore(db_path)
    store.upsert(item)
    store.upsert(item)  # same slug — upsert, not duplicate
    assert len(store.get_recent(hours=1, limit=100)) == 1


def test_mirror_to_project(db_path: Path, tmp_path: Path, item: ResearchItem) -> None:
    from research_engine.store import ResearchStore
    global_store = ResearchStore(db_path)
    global_store.upsert(item)
    project_db = tmp_path / "project.db"
    global_store.mirror_to_project(project_db, min_relevance=0.5)
    project_store = ResearchStore(project_db)
    results = project_store.get_recent(hours=1, limit=10)
    assert len(results) == 1


def test_mirror_filters_low_relevance(db_path: Path, tmp_path: Path) -> None:
    from research_engine.store import ResearchStore
    store = ResearchStore(db_path)
    low = ResearchItem.from_url(
        url="https://example.com/low",
        source="hn",
        title="Low Relevance",
        summary="irrelevant",
        score=1,
        tags=[],
        fetched_at=datetime.now(timezone.utc),
        relevance=0.1,
    )
    store.upsert(low)
    project_db = tmp_path / "project.db"
    store.mirror_to_project(project_db, min_relevance=0.3)
    project_store = ResearchStore(project_db)
    assert len(project_store.get_recent(hours=1, limit=100)) == 0
```

Run: `uv run pytest tests/research_engine/test_store.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/store.py`**

```python
"""ResearchStore — SQLite persistence for research items."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

from research_engine.schema import ResearchItem


class ResearchStore:
    """Thread-safe SQLite store for ResearchItem objects."""

    def __init__(self, db_path: Path) -> None:
        self._path = Path(db_path)
        self._path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.executescript(ResearchItem.DDL)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self._path)
        conn.row_factory = sqlite3.Row
        return conn

    def upsert(self, item: ResearchItem) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO research_items
                    (slug, source, url, title, summary, score, tags, fetched_at, relevance)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(slug) DO UPDATE SET
                    score=excluded.score,
                    relevance=excluded.relevance,
                    fetched_at=excluded.fetched_at
                """,
                (
                    item.slug,
                    item.source,
                    item.url,
                    item.title,
                    item.summary,
                    item.score,
                    json.dumps(item.tags),
                    item.fetched_at.isoformat(),
                    item.relevance,
                ),
            )

    def get_recent(self, *, hours: int = 24, limit: int = 50) -> list[ResearchItem]:
        cutoff = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM research_items WHERE fetched_at >= ? ORDER BY relevance DESC, score DESC LIMIT ?",
                (cutoff, limit),
            ).fetchall()
        return [self._row_to_item(r) for r in rows]

    def search(self, query: str, limit: int = 20) -> list[ResearchItem]:
        pattern = f"%{query}%"
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM research_items WHERE title LIKE ? OR summary LIKE ? ORDER BY relevance DESC LIMIT ?",
                (pattern, pattern, limit),
            ).fetchall()
        return [self._row_to_item(r) for r in rows]

    def mirror_to_project(self, project_db: Path, *, min_relevance: float = 0.3) -> int:
        """Copy high-relevance items to project-local DB. Returns count mirrored."""
        items = self._get_by_relevance(min_relevance)
        if not items:
            return 0
        target = ResearchStore(project_db)
        for item in items:
            target.upsert(item)
        return len(items)

    def _get_by_relevance(self, min_relevance: float) -> list[ResearchItem]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM research_items WHERE relevance >= ? ORDER BY relevance DESC",
                (min_relevance,),
            ).fetchall()
        return [self._row_to_item(r) for r in rows]

    @staticmethod
    def _row_to_item(row: sqlite3.Row) -> ResearchItem:
        return ResearchItem(
            slug=row["slug"],
            source=row["source"],
            url=row["url"],
            title=row["title"],
            summary=row["summary"],
            score=row["score"],
            tags=json.loads(row["tags"]),
            fetched_at=datetime.fromisoformat(row["fetched_at"]),
            relevance=row["relevance"],
        )
```

**Step 4: Run test**

```bash
uv run pytest tests/research_engine/test_store.py -v
```
Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add src/research_engine/store.py tests/research_engine/test_store.py
git commit -m "feat(research-engine): ResearchStore with upsert, search, mirror"
```

---

## Phase 2: Crawlers

### Task 4: BaseCrawler + CrawlerRegistry

**Files:**
- Create: `src/research_engine/crawlers/__init__.py`
- Create: `src/research_engine/crawlers/base.py`
- Create: `src/research_engine/crawlers/registry.py`
- Create: `tests/research_engine/test_crawler_base.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_crawler_base.py
# @trace FR-RE-004
from datetime import datetime, timezone
from research_engine.schema import ResearchItem


def test_registry_register_and_get() -> None:
    from research_engine.crawlers.registry import CrawlerRegistry
    from research_engine.crawlers.base import BaseCrawler

    class FakeCrawler(BaseCrawler):
        source = "other"
        tier = "hourly"

        def fetch(self, topics: list[str]) -> list[ResearchItem]:
            return [
                ResearchItem.from_url(
                    url="https://fake.com/1",
                    source="other",
                    title="Fake Item",
                    summary="fake",
                    score=1,
                    tags=topics[:1],
                    fetched_at=datetime.now(timezone.utc),
                    relevance=0.5,
                )
            ]

    registry = CrawlerRegistry()
    registry.register(FakeCrawler())
    crawlers = registry.get_by_tier("hourly")
    assert len(crawlers) == 1
    items = crawlers[0].fetch(["python"])
    assert items[0].source == "other"


def test_registry_get_all() -> None:
    from research_engine.crawlers.registry import CrawlerRegistry
    from research_engine.crawlers.base import BaseCrawler

    class A(BaseCrawler):
        source = "hn"
        tier = "hourly"
        def fetch(self, topics: list[str]) -> list[ResearchItem]: return []

    class B(BaseCrawler):
        source = "arxiv"
        tier = "daily"
        def fetch(self, topics: list[str]) -> list[ResearchItem]: return []

    r = CrawlerRegistry()
    r.register(A()); r.register(B())
    assert len(r.get_all()) == 2
```

Run: `uv run pytest tests/research_engine/test_crawler_base.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/crawlers/base.py`**

```python
"""BaseCrawler ABC — all source crawlers inherit from this."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Literal

from research_engine.schema import ResearchItem

Tier = Literal["hourly", "daily", "weekly"]


class BaseCrawler(ABC):
    source: str
    tier: Tier

    @abstractmethod
    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        """Fetch items matching topics. Raises on network/parse failure (fail fast)."""
        ...
```

**Step 3: Create `src/research_engine/crawlers/registry.py`**

```python
"""CrawlerRegistry — holds all registered crawler instances."""
from __future__ import annotations

from research_engine.crawlers.base import BaseCrawler, Tier


class CrawlerRegistry:
    """Singleton-compatible registry of crawler instances."""

    def __init__(self) -> None:
        self._crawlers: list[BaseCrawler] = []

    def register(self, crawler: BaseCrawler) -> None:
        self._crawlers.append(crawler)

    def get_by_tier(self, tier: Tier) -> list[BaseCrawler]:
        return [c for c in self._crawlers if c.tier == tier]

    def get_all(self) -> list[BaseCrawler]:
        return list(self._crawlers)
```

**Step 4: Create `src/research_engine/crawlers/__init__.py`**

```python
"""Crawler registry and base class exports."""
from research_engine.crawlers.base import BaseCrawler, Tier
from research_engine.crawlers.registry import CrawlerRegistry

__all__ = ["BaseCrawler", "CrawlerRegistry", "Tier"]
```

**Step 5: Run test**

```bash
uv run pytest tests/research_engine/test_crawler_base.py -v
```
Expected: PASS (2 tests)

**Step 6: Commit**

```bash
git add src/research_engine/crawlers/ tests/research_engine/test_crawler_base.py
git commit -m "feat(research-engine): BaseCrawler ABC + CrawlerRegistry"
```

---

### Task 5: HN Crawler

**Files:**
- Create: `src/research_engine/crawlers/hn.py`
- Create: `tests/research_engine/test_crawler_hn.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_crawler_hn.py
# @trace FR-RE-005
from unittest.mock import patch, MagicMock
import pytest


def test_hn_crawler_fetch_returns_items() -> None:
    from research_engine.crawlers.hn import HNCrawler

    mock_response = MagicMock()
    mock_response.json.return_value = {
        "hits": [
            {
                "objectID": "12345",
                "title": "Python MCP library",
                "url": "https://github.com/example/mcp",
                "points": 250,
                "story_text": "A library for MCP",
            }
        ]
    }
    mock_response.raise_for_status = MagicMock()

    with patch("httpx.get", return_value=mock_response):
        crawler = HNCrawler()
        items = crawler.fetch(["python", "mcp"])

    assert len(items) == 1
    assert items[0].source == "hn"
    assert items[0].score == 250
    assert items[0].relevance > 0.0


def test_hn_crawler_tier() -> None:
    from research_engine.crawlers.hn import HNCrawler
    assert HNCrawler.tier == "hourly"
```

Run: `uv run pytest tests/research_engine/test_crawler_hn.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/crawlers/hn.py`**

```python
"""Hacker News crawler via Algolia HN Search API."""
from __future__ import annotations

from datetime import datetime, timezone

import httpx

from research_engine.crawlers.base import BaseCrawler
from research_engine.schema import ResearchItem

_HN_API = "https://hn.algolia.com/api/v1/search"


def _relevance(title: str, summary: str, topics: list[str]) -> float:
    text = (title + " " + summary).lower()
    matches = sum(1 for t in topics if t.lower() in text)
    return min(1.0, matches / max(len(topics), 1))


class HNCrawler(BaseCrawler):
    source = "hn"
    tier = "hourly"

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        query = " OR ".join(topics[:5])
        resp = httpx.get(_HN_API, params={"query": query, "tags": "story", "hitsPerPage": 30})
        resp.raise_for_status()
        hits = resp.json().get("hits", [])
        now = datetime.now(timezone.utc)
        items = []
        for hit in hits:
            url = hit.get("url") or f"https://news.ycombinator.com/item?id={hit['objectID']}"
            title = hit.get("title", "")
            summary = hit.get("story_text") or hit.get("comment_text") or ""
            items.append(
                ResearchItem.from_url(
                    url=url,
                    source="hn",
                    title=title,
                    summary=summary[:500],
                    score=hit.get("points") or 0,
                    tags=[t for t in topics if t.lower() in (title + summary).lower()],
                    fetched_at=now,
                    relevance=_relevance(title, summary, topics),
                )
            )
        return items
```

**Step 3: Run test**

```bash
uv run pytest tests/research_engine/test_crawler_hn.py -v
```
Expected: PASS (2 tests)

**Step 4: Commit**

```bash
git add src/research_engine/crawlers/hn.py tests/research_engine/test_crawler_hn.py
git commit -m "feat(research-engine): HN crawler via Algolia API"
```

---

### Task 6: Reddit Crawler

**Files:**
- Create: `src/research_engine/crawlers/reddit.py`
- Create: `tests/research_engine/test_crawler_reddit.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_crawler_reddit.py
# @trace FR-RE-006
from unittest.mock import patch, MagicMock
import pytest


def _make_submission(title: str, url: str, score: int, selftext: str = "") -> MagicMock:
    s = MagicMock()
    s.title = title
    s.url = url
    s.score = score
    s.selftext = selftext
    s.id = "abc123"
    return s


def test_reddit_crawler_fetch() -> None:
    from research_engine.crawlers.reddit import RedditCrawler

    sub = _make_submission("Python AI agents discussion", "https://reddit.com/r/python/abc", 300)

    mock_reddit = MagicMock()
    mock_reddit.subreddit.return_value.search.return_value = [sub]

    with patch("praw.Reddit", return_value=mock_reddit):
        crawler = RedditCrawler(client_id="x", client_secret="y", user_agent="test")
        items = crawler.fetch(["python", "ai"])

    assert len(items) >= 1
    assert items[0].source == "reddit"


def test_reddit_crawler_tier() -> None:
    from research_engine.crawlers.reddit import RedditCrawler
    assert RedditCrawler.tier == "hourly"
```

Run: `uv run pytest tests/research_engine/test_crawler_reddit.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/crawlers/reddit.py`**

```python
"""Reddit crawler via PRAW."""
from __future__ import annotations

from datetime import datetime, timezone

import praw

from research_engine.crawlers.base import BaseCrawler
from research_engine.crawlers.hn import _relevance
from research_engine.schema import ResearchItem

_SUBREDDITS = ["Python", "MachineLearning", "programming", "devops", "artificial", "LocalLLaMA"]


class RedditCrawler(BaseCrawler):
    source = "reddit"
    tier = "hourly"

    def __init__(self, client_id: str, client_secret: str, user_agent: str) -> None:
        self._reddit = praw.Reddit(
            client_id=client_id,
            client_secret=client_secret,
            user_agent=user_agent,
            check_for_async=False,
        )

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        query = " OR ".join(topics[:5])
        now = datetime.now(timezone.utc)
        items: list[ResearchItem] = []
        for name in _SUBREDDITS:
            for sub in self._reddit.subreddit(name).search(query, limit=10, sort="top", time_filter="day"):
                title = sub.title
                summary = (sub.selftext or "")[:500]
                items.append(
                    ResearchItem.from_url(
                        url=sub.url,
                        source="reddit",
                        title=title,
                        summary=summary,
                        score=sub.score,
                        tags=[t for t in topics if t.lower() in (title + summary).lower()],
                        fetched_at=now,
                        relevance=_relevance(title, summary, topics),
                    )
                )
        return items
```

**Step 3: Run test**

```bash
uv run pytest tests/research_engine/test_crawler_reddit.py -v
```
Expected: PASS (2 tests)

**Step 4: Commit**

```bash
git add src/research_engine/crawlers/reddit.py tests/research_engine/test_crawler_reddit.py
git commit -m "feat(research-engine): Reddit crawler via PRAW"
```

---

### Task 7: arXiv Crawler

**Files:**
- Create: `src/research_engine/crawlers/arxiv_crawler.py`
- Create: `tests/research_engine/test_crawler_arxiv.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_crawler_arxiv.py
# @trace FR-RE-007
from unittest.mock import patch, MagicMock
from datetime import datetime, timezone


def _make_result(title: str, url: str, abstract: str = "") -> MagicMock:
    r = MagicMock()
    r.title = title
    r.entry_id = url
    r.summary = abstract
    r.updated = datetime.now(timezone.utc)
    return r


def test_arxiv_fetch() -> None:
    from research_engine.crawlers.arxiv_crawler import ArxivCrawler

    result = _make_result("LLM Agent Governance", "https://arxiv.org/abs/2501.00001", "abstract text")

    with patch("arxiv.Search") as mock_search:
        mock_search.return_value.results.return_value = iter([result])
        crawler = ArxivCrawler()
        items = crawler.fetch(["llm", "agent"])

    assert items[0].source == "arxiv"
    assert items[0].url == "https://arxiv.org/abs/2501.00001"


def test_arxiv_tier() -> None:
    from research_engine.crawlers.arxiv_crawler import ArxivCrawler
    assert ArxivCrawler.tier == "daily"
```

Run: `uv run pytest tests/research_engine/test_crawler_arxiv.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/crawlers/arxiv_crawler.py`**

```python
"""arXiv crawler via arxiv Python library."""
from __future__ import annotations

from datetime import datetime, timezone

import arxiv

from research_engine.crawlers.base import BaseCrawler
from research_engine.crawlers.hn import _relevance
from research_engine.schema import ResearchItem


class ArxivCrawler(BaseCrawler):
    source = "arxiv"
    tier = "daily"

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        query = " AND ".join(f'ti:"{t}"' for t in topics[:3])
        now = datetime.now(timezone.utc)
        search = arxiv.Search(query=query, max_results=20, sort_by=arxiv.SortCriterion.SubmittedDate)
        items = []
        for result in search.results():
            title = result.title
            summary = result.summary[:500]
            items.append(
                ResearchItem.from_url(
                    url=result.entry_id,
                    source="arxiv",
                    title=title,
                    summary=summary,
                    score=0,
                    tags=[t for t in topics if t.lower() in (title + summary).lower()],
                    fetched_at=now,
                    relevance=_relevance(title, summary, topics),
                )
            )
        return items
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/research_engine/test_crawler_arxiv.py -v
git add src/research_engine/crawlers/arxiv_crawler.py tests/research_engine/test_crawler_arxiv.py
git commit -m "feat(research-engine): arXiv crawler (daily tier)"
```

---

### Task 8: GitHub + RSS + DDG Crawlers

**Files:**
- Create: `src/research_engine/crawlers/github.py`
- Create: `src/research_engine/crawlers/rss.py`
- Create: `src/research_engine/crawlers/ddg.py`
- Create: `tests/research_engine/test_crawler_github_rss_ddg.py`

These three crawlers share the same pattern. Tests use `unittest.mock.patch` on `httpx.get` or `feedparser.parse`.

**Step 1: Write the failing test**

```python
# tests/research_engine/test_crawler_github_rss_ddg.py
# @trace FR-RE-008
from unittest.mock import patch, MagicMock
from datetime import datetime, timezone


def test_github_crawler_fetch() -> None:
    from research_engine.crawlers.github import GitHubCrawler

    mock_resp = MagicMock()
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json.return_value = {
        "items": [
            {
                "html_url": "https://github.com/example/mcp-server",
                "full_name": "example/mcp-server",
                "description": "MCP server for python agents",
                "stargazers_count": 1500,
            }
        ]
    }
    with patch("httpx.get", return_value=mock_resp):
        crawler = GitHubCrawler()
        items = crawler.fetch(["mcp", "python"])
    assert items[0].source == "github"
    assert items[0].score == 1500


def test_rss_crawler_fetch() -> None:
    from research_engine.crawlers.rss import RSSCrawler

    mock_feed = MagicMock()
    mock_feed.entries = [
        MagicMock(
            title="Python 3.14 Released",
            link="https://blog.python.org/2026/02/py314.html",
            summary="Major new features in 3.14",
            published_parsed=None,
        )
    ]
    with patch("feedparser.parse", return_value=mock_feed):
        crawler = RSSCrawler(feeds=["https://blog.python.org/feeds/posts/default"])
        items = crawler.fetch(["python"])
    assert items[0].source == "rss"


def test_ddg_crawler_fetch() -> None:
    from research_engine.crawlers.ddg import DDGCrawler

    mock_resp = MagicMock()
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json.return_value = {
        "RelatedTopics": [
            {"FirstURL": "https://ddg.gg/result1", "Text": "Python MCP agent framework"}
        ]
    }
    with patch("httpx.get", return_value=mock_resp):
        crawler = DDGCrawler()
        items = crawler.fetch(["python", "mcp"])
    assert len(items) >= 1
    assert items[0].source == "ddg"
```

Run: `uv run pytest tests/research_engine/test_crawler_github_rss_ddg.py -v`
Expected: FAIL (3 tests)

**Step 2: Create `src/research_engine/crawlers/github.py`**

```python
"""GitHub trending + code search crawler."""
from __future__ import annotations

from datetime import datetime, timezone

import httpx

from research_engine.crawlers.base import BaseCrawler
from research_engine.crawlers.hn import _relevance
from research_engine.schema import ResearchItem

_GH_SEARCH = "https://api.github.com/search/repositories"


class GitHubCrawler(BaseCrawler):
    source = "github"
    tier = "daily"

    def __init__(self, token: str | None = None) -> None:
        self._headers = {"Authorization": f"Bearer {token}"} if token else {}

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        query = "+".join(topics[:4])
        resp = httpx.get(
            _GH_SEARCH,
            params={"q": query, "sort": "stars", "per_page": 20},
            headers=self._headers,
        )
        resp.raise_for_status()
        now = datetime.now(timezone.utc)
        items = []
        for repo in resp.json().get("items", []):
            title = repo["full_name"]
            summary = repo.get("description") or ""
            items.append(
                ResearchItem.from_url(
                    url=repo["html_url"],
                    source="github",
                    title=title,
                    summary=summary,
                    score=repo["stargazers_count"],
                    tags=[t for t in topics if t.lower() in (title + summary).lower()],
                    fetched_at=now,
                    relevance=_relevance(title, summary, topics),
                )
            )
        return items
```

**Step 3: Create `src/research_engine/crawlers/rss.py`**

```python
"""RSS/Atom feed crawler via feedparser."""
from __future__ import annotations

from datetime import datetime, timezone

import feedparser

from research_engine.crawlers.base import BaseCrawler
from research_engine.crawlers.hn import _relevance
from research_engine.schema import ResearchItem

DEFAULT_FEEDS = [
    "https://blog.python.org/feeds/posts/default",
    "https://realpython.com/atom.xml",
    "https://simonwillison.net/atom/everything/",
    "https://hynek.me/articles/feed.atom",
]


class RSSCrawler(BaseCrawler):
    source = "rss"
    tier = "weekly"

    def __init__(self, feeds: list[str] | None = None) -> None:
        self._feeds = feeds or DEFAULT_FEEDS

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        now = datetime.now(timezone.utc)
        items = []
        for feed_url in self._feeds:
            feed = feedparser.parse(feed_url)
            for entry in feed.entries[:10]:
                title = getattr(entry, "title", "")
                summary = getattr(entry, "summary", "")[:500]
                url = getattr(entry, "link", feed_url)
                items.append(
                    ResearchItem.from_url(
                        url=url,
                        source="rss",
                        title=title,
                        summary=summary,
                        score=0,
                        tags=[t for t in topics if t.lower() in (title + summary).lower()],
                        fetched_at=now,
                        relevance=_relevance(title, summary, topics),
                    )
                )
        return items
```

**Step 4: Create `src/research_engine/crawlers/ddg.py`**

```python
"""DuckDuckGo instant answer crawler."""
from __future__ import annotations

from datetime import datetime, timezone

import httpx

from research_engine.crawlers.base import BaseCrawler
from research_engine.crawlers.hn import _relevance
from research_engine.schema import ResearchItem

_DDG_API = "https://api.duckduckgo.com/"


class DDGCrawler(BaseCrawler):
    source = "ddg"
    tier = "daily"

    def fetch(self, topics: list[str]) -> list[ResearchItem]:
        query = " ".join(topics[:4])
        resp = httpx.get(_DDG_API, params={"q": query, "format": "json", "no_html": 1})
        resp.raise_for_status()
        data = resp.json()
        now = datetime.now(timezone.utc)
        items = []
        for topic in data.get("RelatedTopics", [])[:20]:
            url = topic.get("FirstURL", "")
            text = topic.get("Text", "")
            if not url:
                continue
            items.append(
                ResearchItem.from_url(
                    url=url,
                    source="ddg",
                    title=text[:80],
                    summary=text[:500],
                    score=0,
                    tags=[t for t in topics if t.lower() in text.lower()],
                    fetched_at=now,
                    relevance=_relevance(text, text, topics),
                )
            )
        return items
```

**Step 5: Run test + commit**

```bash
uv run pytest tests/research_engine/test_crawler_github_rss_ddg.py -v
git add src/research_engine/crawlers/github.py src/research_engine/crawlers/rss.py src/research_engine/crawlers/ddg.py tests/research_engine/test_crawler_github_rss_ddg.py
git commit -m "feat(research-engine): GitHub, RSS, and DDG crawlers"
```

---

## Phase 3: Scheduler + Topics

### Task 9: TopicExtractor

**Files:**
- Create: `src/research_engine/topics.py`
- Create: `tests/research_engine/test_topics.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_topics.py
# @trace FR-RE-009
from pathlib import Path
import pytest


def test_extract_from_pyproject(tmp_path: Path) -> None:
    from research_engine.topics import TopicExtractor
    pyproject = tmp_path / "pyproject.toml"
    pyproject.write_text('[project]\ndependencies = ["httpx>=0.28", "pydantic>=2.0", "structlog"]\n')
    extractor = TopicExtractor(project_root=tmp_path)
    topics = extractor.extract()
    assert "httpx" in topics
    assert "pydantic" in topics


def test_manual_override(tmp_path: Path) -> None:
    from research_engine.topics import TopicExtractor
    config = tmp_path / "research-topics.yaml"
    config.write_text("topics:\n  - mcp\n  - agent-governance\n  - fastmcp\n")
    extractor = TopicExtractor(project_root=tmp_path, config_path=config)
    topics = extractor.extract()
    assert "mcp" in topics
    assert "fastmcp" in topics


def test_dedup(tmp_path: Path) -> None:
    from research_engine.topics import TopicExtractor
    pyproject = tmp_path / "pyproject.toml"
    pyproject.write_text('[project]\ndependencies = ["httpx", "httpx"]\n')
    extractor = TopicExtractor(project_root=tmp_path)
    topics = extractor.extract()
    assert topics.count("httpx") == 1
```

Run: `uv run pytest tests/research_engine/test_topics.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/topics.py`**

```python
"""TopicExtractor — derives research topics from pyproject.toml + manual config."""
from __future__ import annotations

import re
from pathlib import Path

import yaml


class TopicExtractor:
    """Extract research topics from project deps + manual override YAML."""

    def __init__(
        self,
        project_root: Path,
        config_path: Path | None = None,
    ) -> None:
        self._root = Path(project_root)
        self._config = config_path or self._root / "research-topics.yaml"

    def extract(self) -> list[str]:
        topics: list[str] = []
        topics.extend(self._from_pyproject())
        topics.extend(self._from_config())
        # dedup, preserve order
        seen: set[str] = set()
        result = []
        for t in topics:
            if t not in seen:
                seen.add(t)
                result.append(t)
        return result

    def _from_pyproject(self) -> list[str]:
        path = self._root / "pyproject.toml"
        if not path.exists():
            return []
        text = path.read_text()
        # Extract dep names from lines like '"httpx>=0.28"' or '"structlog"'
        return re.findall(r'"([a-zA-Z][a-zA-Z0-9_-]+)(?:[>=<!\[,]|")', text)

    def _from_config(self) -> list[str]:
        if not self._config.exists():
            return []
        data = yaml.safe_load(self._config.read_text())
        return [str(t) for t in (data or {}).get("topics", [])]
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/research_engine/test_topics.py -v
git add src/research_engine/topics.py tests/research_engine/test_topics.py
git commit -m "feat(research-engine): TopicExtractor from pyproject.toml + YAML config"
```

---

### Task 10: TieredScheduler

**Files:**
- Create: `src/research_engine/scheduler.py`
- Create: `tests/research_engine/test_scheduler.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_scheduler.py
# @trace FR-RE-010
from pathlib import Path
from unittest.mock import MagicMock, patch
import pytest


def test_scheduler_runs_hourly_job(tmp_path: Path) -> None:
    from research_engine.scheduler import TieredScheduler
    from research_engine.crawlers.base import BaseCrawler
    from research_engine.schema import ResearchItem

    call_log: list[str] = []

    class SpyCrawler(BaseCrawler):
        source = "hn"
        tier = "hourly"

        def fetch(self, topics: list[str]) -> list[ResearchItem]:
            call_log.append("hn-fetch")
            return []

    db_path = tmp_path / "test.db"
    scheduler = TieredScheduler(db_path=db_path, topics=["python"])
    scheduler.registry.register(SpyCrawler())

    # Directly invoke the job handler without starting APScheduler
    scheduler._run_tier("hourly")
    assert "hn-fetch" in call_log


def test_scheduler_stores_items(tmp_path: Path) -> None:
    from datetime import datetime, timezone
    from research_engine.scheduler import TieredScheduler
    from research_engine.crawlers.base import BaseCrawler
    from research_engine.schema import ResearchItem
    from research_engine.store import ResearchStore

    db_path = tmp_path / "test.db"

    class FixedCrawler(BaseCrawler):
        source = "hn"
        tier = "hourly"

        def fetch(self, topics: list[str]) -> list[ResearchItem]:
            return [
                ResearchItem.from_url(
                    url="https://example.com/1",
                    source="hn",
                    title="Python AI",
                    summary="test",
                    score=100,
                    tags=["python"],
                    fetched_at=datetime.now(timezone.utc),
                    relevance=0.9,
                )
            ]

    scheduler = TieredScheduler(db_path=db_path, topics=["python"])
    scheduler.registry.register(FixedCrawler())
    scheduler._run_tier("hourly")

    store = ResearchStore(db_path)
    results = store.get_recent(hours=1)
    assert len(results) == 1
```

Run: `uv run pytest tests/research_engine/test_scheduler.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/scheduler.py`**

```python
"""TieredScheduler — APScheduler with hourly/daily/weekly job tiers."""
from __future__ import annotations

import structlog
from pathlib import Path

from apscheduler.schedulers.background import BackgroundScheduler

from research_engine.crawlers.registry import CrawlerRegistry
from research_engine.store import ResearchStore

log = structlog.get_logger(__name__)


class TieredScheduler:
    """Runs crawlers on tiered schedules and stores results."""

    def __init__(self, db_path: Path, topics: list[str]) -> None:
        self._db_path = Path(db_path)
        self._topics = topics
        self.registry = CrawlerRegistry()
        self._store = ResearchStore(self._db_path)
        self._scheduler = BackgroundScheduler()

    def start(self) -> None:
        """Register all tier jobs and start the scheduler."""
        self._scheduler.add_job(self._run_tier, "interval", hours=1, args=["hourly"], id="hourly")
        self._scheduler.add_job(self._run_tier, "interval", hours=24, args=["daily"], id="daily")
        self._scheduler.add_job(self._run_tier, "interval", weeks=1, args=["weekly"], id="weekly")
        self._scheduler.start()
        log.info("scheduler.started", tiers=["hourly", "daily", "weekly"])

    def stop(self) -> None:
        if self._scheduler.running:
            self._scheduler.shutdown(wait=False)

    def _run_tier(self, tier: str) -> None:
        crawlers = self.registry.get_by_tier(tier)  # type: ignore[arg-type]
        for crawler in crawlers:
            try:
                items = crawler.fetch(self._topics)
                for item in items:
                    self._store.upsert(item)
                log.info("crawler.done", source=crawler.source, count=len(items))
            except Exception:
                log.exception("crawler.failed", source=crawler.source)
                raise
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/research_engine/test_scheduler.py -v
git add src/research_engine/scheduler.py tests/research_engine/test_scheduler.py
git commit -m "feat(research-engine): TieredScheduler with APScheduler (hourly/daily/weekly)"
```

---

## Phase 4: Digest + Session Hook

### Task 11: DigestGenerator

**Files:**
- Create: `src/research_engine/digest.py`
- Create: `tests/research_engine/test_digest.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_digest.py
# @trace FR-RE-011
from datetime import datetime, timezone
from pathlib import Path
import pytest


@pytest.fixture
def populated_store(tmp_path: Path):
    from research_engine.store import ResearchStore
    from research_engine.schema import ResearchItem
    store = ResearchStore(tmp_path / "research.db")
    for i in range(5):
        store.upsert(ResearchItem.from_url(
            url=f"https://example.com/{i}",
            source="hn",
            title=f"Item {i}: Python MCP",
            summary=f"Summary of item {i}",
            score=100 - i * 10,
            tags=["python", "mcp"],
            fetched_at=datetime.now(timezone.utc),
            relevance=0.9 - i * 0.1,
        ))
    return store


def test_digest_generates_markdown(tmp_path: Path, populated_store) -> None:
    from research_engine.digest import DigestGenerator
    gen = DigestGenerator(populated_store)
    md = gen.generate(hours=24, limit=10)
    assert "## Research Digest" in md
    assert "Item 0" in md
    assert "https://example.com/0" in md


def test_digest_respects_limit(tmp_path: Path, populated_store) -> None:
    from research_engine.digest import DigestGenerator
    gen = DigestGenerator(populated_store)
    md = gen.generate(hours=24, limit=2)
    assert md.count("https://example.com/") == 2
```

Run: `uv run pytest tests/research_engine/test_digest.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/digest.py`**

```python
"""DigestGenerator — renders recent research items as markdown digest."""
from __future__ import annotations

from datetime import datetime, timezone

from research_engine.store import ResearchStore


class DigestGenerator:
    def __init__(self, store: ResearchStore) -> None:
        self._store = store

    def generate(self, *, hours: int = 24, limit: int = 20) -> str:
        items = self._store.get_recent(hours=hours, limit=limit)
        now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        lines = [f"## Research Digest — {now}\n"]
        if not items:
            lines.append("_No new items in the last {hours}h._\n")
            return "\n".join(lines)
        for item in items:
            score_str = f"⭐ {item.score}" if item.score else ""
            tags_str = " ".join(f"`{t}`" for t in item.tags[:3])
            lines.append(f"### [{item.title}]({item.url})")
            lines.append(f"**Source:** {item.source} {score_str} | **Relevance:** {item.relevance:.0%} | {tags_str}")
            if item.summary:
                lines.append(f"> {item.summary[:200]}")
            lines.append("")
        return "\n".join(lines)
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/research_engine/test_digest.py -v
git add src/research_engine/digest.py tests/research_engine/test_digest.py
git commit -m "feat(research-engine): DigestGenerator markdown output"
```

---

### Task 12: Session Hook + MCP Tools

**Files:**
- Create: `src/research_engine/session_hook.py`
- Create: `src/research_engine/mcp/tools.py`
- Create: `src/research_engine/mcp/__init__.py`
- Create: `tests/research_engine/test_session_hook.py`
- Create: `tests/research_engine/test_mcp_tools.py`

**Step 1: Write the failing tests**

```python
# tests/research_engine/test_session_hook.py
# @trace FR-RE-012
from pathlib import Path
from datetime import datetime, timezone
import pytest


def test_inject_returns_markdown(tmp_path: Path) -> None:
    from research_engine.store import ResearchStore
    from research_engine.schema import ResearchItem
    from research_engine.session_hook import inject_session_context

    db = tmp_path / "r.db"
    store = ResearchStore(db)
    store.upsert(ResearchItem.from_url(
        url="https://hn.com/1", source="hn", title="AI Agent News",
        summary="big news", score=300, tags=["ai"],
        fetched_at=datetime.now(timezone.utc), relevance=0.9,
    ))
    result = inject_session_context(db, hours=24, limit=5)
    assert "## Research Digest" in result
    assert "AI Agent News" in result


def test_inject_empty_db(tmp_path: Path) -> None:
    from research_engine.session_hook import inject_session_context
    db = tmp_path / "empty.db"
    result = inject_session_context(db, hours=24, limit=5)
    assert result == ""
```

```python
# tests/research_engine/test_mcp_tools.py
# @trace FR-RE-013
from unittest.mock import MagicMock
from pathlib import Path
from datetime import datetime, timezone


def test_register_tools_returns_tuple() -> None:
    from research_engine.mcp.tools import register_tools
    mcp = MagicMock()
    mcp.tool = MagicMock(return_value=lambda f: f)
    result = register_tools(mcp)
    assert isinstance(result, tuple)
    assert len(result) == 6


def test_tools_registered_with_correct_names() -> None:
    from research_engine.mcp.tools import register_tools
    registered: list[str] = []
    mcp = MagicMock()
    def fake_tool(name):
        registered.append(name)
        return lambda f: f
    mcp.tool = fake_tool
    register_tools(mcp)
    assert "thegent_research_search" in registered
    assert "thegent_research_recent" in registered
    assert "thegent_research_digest" in registered
    assert "thegent_research_crawl" in registered
    assert "thegent_research_topics" in registered
    assert "thegent_research_sync" in registered
```

Run: `uv run pytest tests/research_engine/test_session_hook.py tests/research_engine/test_mcp_tools.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/session_hook.py`**

```python
"""Session hook — inject top research items into session context."""
from __future__ import annotations

from pathlib import Path

from research_engine.digest import DigestGenerator
from research_engine.store import ResearchStore


def inject_session_context(db_path: Path, *, hours: int = 24, limit: int = 10) -> str:
    """Return markdown digest string for injection into session context. Empty string if no DB/items."""
    path = Path(db_path)
    if not path.exists():
        return ""
    store = ResearchStore(path)
    items = store.get_recent(hours=hours, limit=limit)
    if not items:
        return ""
    return DigestGenerator(store).generate(hours=hours, limit=limit)
```

**Step 3: Create `src/research_engine/mcp/__init__.py`** (empty)

**Step 4: Create `src/research_engine/mcp/tools.py`**

```python
"""FastMCP tool registration for research_engine."""
from __future__ import annotations

from pathlib import Path

_GLOBAL_DB = Path.home() / ".thegent" / "research.db"


def register_tools(mcp) -> tuple:
    """Register 6 thegent_research_* MCP tools. Returns tuple for pyright."""

    def research_search(query: str, source: str | None = None) -> list[dict]:
        from research_engine.store import ResearchStore
        store = ResearchStore(_GLOBAL_DB)
        items = store.search(query)
        if source:
            items = [i for i in items if i.source == source]
        return [i.model_dump(mode="json") for i in items]

    def research_recent(hours: int = 24, limit: int = 20) -> list[dict]:
        from research_engine.store import ResearchStore
        store = ResearchStore(_GLOBAL_DB)
        return [i.model_dump(mode="json") for i in store.get_recent(hours=hours, limit=limit)]

    def research_digest(days: int = 1) -> str:
        from research_engine.session_hook import inject_session_context
        return inject_session_context(_GLOBAL_DB, hours=days * 24, limit=20)

    def research_crawl(source: str | None = None) -> str:
        return f"On-demand crawl queued for source={source or 'all'}. Run `thegent research crawl` to execute."

    def research_topics() -> list[str]:
        from research_engine.topics import TopicExtractor
        return TopicExtractor(Path(".")).extract()

    def research_sync(project_db: str = "docs/.research-mirror.db") -> str:
        from research_engine.store import ResearchStore
        store = ResearchStore(_GLOBAL_DB)
        count = store.mirror_to_project(Path(project_db), min_relevance=0.3)
        return f"Mirrored {count} items to {project_db}"

    return (
        mcp.tool("thegent_research_search")(research_search),
        mcp.tool("thegent_research_recent")(research_recent),
        mcp.tool("thegent_research_digest")(research_digest),
        mcp.tool("thegent_research_crawl")(research_crawl),
        mcp.tool("thegent_research_topics")(research_topics),
        mcp.tool("thegent_research_sync")(research_sync),
    )
```

**Step 5: Run tests + commit**

```bash
uv run pytest tests/research_engine/test_session_hook.py tests/research_engine/test_mcp_tools.py -v
git add src/research_engine/session_hook.py src/research_engine/mcp/ tests/research_engine/
git commit -m "feat(research-engine): session hook + 6 MCP tools"
```

---

### Task 13: CLI + Wire into server.py

**Files:**
- Create: `src/research_engine/cli.py`
- Modify: `src/thegent/mcp/server.py` (add `register_tools` call)
- Create: `tests/research_engine/test_cli.py`

**Step 1: Write the failing test**

```python
# tests/research_engine/test_cli.py
# @trace FR-RE-014
from typer.testing import CliRunner


def test_cli_digest_command() -> None:
    from research_engine.cli import app
    runner = CliRunner()
    result = runner.invoke(app, ["digest", "--hours", "24", "--limit", "5"])
    # Empty DB is fine — no error
    assert result.exit_code == 0


def test_cli_topics_command(tmp_path, monkeypatch) -> None:
    from research_engine.cli import app
    monkeypatch.chdir(tmp_path)
    runner = CliRunner()
    result = runner.invoke(app, ["topics"])
    assert result.exit_code == 0


def test_cli_has_expected_commands() -> None:
    from research_engine.cli import app
    commands = [c.name for c in app.registered_commands]
    assert "digest" in commands
    assert "topics" in commands
    assert "crawl" in commands
    assert "sync" in commands
    assert "search" in commands
```

Run: `uv run pytest tests/research_engine/test_cli.py -v`
Expected: FAIL

**Step 2: Create `src/research_engine/cli.py`**

```python
"""Research engine CLI — typer app with 5 subcommands."""
from __future__ import annotations

from pathlib import Path

import typer

app = typer.Typer(name="research", help="Research intelligence engine commands.")

_GLOBAL_DB = Path.home() / ".thegent" / "research.db"


@app.command()
def digest(hours: int = typer.Option(24, help="Hours to look back"), limit: int = typer.Option(20)) -> None:
    """Print markdown digest of recent research items."""
    from research_engine.session_hook import inject_session_context
    output = inject_session_context(_GLOBAL_DB, hours=hours, limit=limit)
    typer.echo(output or "No recent items.")


@app.command()
def topics() -> None:
    """Show auto-derived research topics for this project."""
    from research_engine.topics import TopicExtractor
    topics_list = TopicExtractor(Path(".")).extract()
    for t in topics_list:
        typer.echo(t)


@app.command()
def crawl(source: str = typer.Option("all", help="Source to crawl (or 'all')")) -> None:
    """Trigger an on-demand crawl run."""
    typer.echo(f"Crawling source={source} (scheduled crawl trigger — implement with full config).")


@app.command()
def sync(project_db: str = typer.Option("docs/.research-mirror.db")) -> None:
    """Mirror relevant global research items to project DB."""
    from research_engine.store import ResearchStore
    count = ResearchStore(_GLOBAL_DB).mirror_to_project(Path(project_db), min_relevance=0.3)
    typer.echo(f"Mirrored {count} items to {project_db}")


@app.command()
def search(query: str = typer.Argument(..., help="Search query")) -> None:
    """Search research items by title/summary."""
    from research_engine.store import ResearchStore
    items = ResearchStore(_GLOBAL_DB).search(query, limit=20)
    for item in items:
        typer.echo(f"[{item.source}] {item.title} — {item.url}")
```

**Step 3: Wire into server.py**

In `src/thegent/mcp/server.py`, find the line where doc tools are registered (around line 223) and add after it:

```python
from research_engine.mcp.tools import register_tools as _register_research_tools
(
    _thegent_research_search,
    _thegent_research_recent,
    _thegent_research_digest,
    _thegent_research_crawl,
    _thegent_research_topics,
    _thegent_research_sync,
) = _register_research_tools(mcp)
```

**Step 4: Run test + commit**

```bash
uv run pytest tests/research_engine/test_cli.py -v
uv run ruff check src/research_engine/ && uv run ruff format --check src/research_engine/
git add src/research_engine/cli.py src/thegent/mcp/server.py tests/research_engine/test_cli.py
git commit -m "feat(research-engine): CLI commands + wire 6 MCP tools into server.py"
```

---

## Phase 5: Agent Roles Library

### Task 14: AgentRoleSpec + Renderer

**Files:**
- Create: `src/agent_roles/__init__.py`
- Create: `src/agent_roles/spec.py`
- Create: `src/agent_roles/renderer.py`
- Create: `tests/agent_roles/__init__.py`
- Create: `tests/agent_roles/test_spec_renderer.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_spec_renderer.py
# @trace FR-AR-001
from pathlib import Path
import pytest


def test_spec_loads_from_yaml(tmp_path: Path) -> None:
    from agent_roles.spec import AgentRoleSpec
    yaml_content = """
name: property_tester
display_name: Property-Based Tester
category: testers
trigger: PostToolUse:Write
description: Generates property-based tests using Hypothesis.
capabilities:
  - Generate @given strategies from type signatures
  - Detect boundary values
constraints:
  - Never modify source files
tools_allowed:
  - Write
  - Bash
output_format: pytest_tests
fr_traces:
  - FR-QA-001
"""
    path = tmp_path / "property_tester.yaml"
    path.write_text(yaml_content)
    spec = AgentRoleSpec.from_yaml(path)
    assert spec.name == "property_tester"
    assert spec.category == "testers"
    assert "FR-QA-001" in spec.fr_traces


def test_renderer_produces_valid_md(tmp_path: Path) -> None:
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.renderer import RoleRenderer
    spec = AgentRoleSpec(
        name="mutation_tester",
        display_name="Mutation Tester",
        category="testers",
        trigger="Stop",
        description="Runs mutmut mutation testing on changed files.",
        capabilities=["Run mutmut on src/", "Report surviving mutants"],
        constraints=["Read-only except test writes"],
        tools_allowed=["Bash", "Read"],
        output_format="mutation_report",
        fr_traces=["FR-QA-002"],
    )
    renderer = RoleRenderer(agents_dir=tmp_path)
    path = renderer.render(spec)
    assert path.exists()
    content = path.read_text()
    assert "---" in content  # frontmatter
    assert "Mutation Tester" in content
    assert "mutmut" in content
    assert "FR-QA-002" in content


def test_renderer_output_path(tmp_path: Path) -> None:
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.renderer import RoleRenderer
    spec = AgentRoleSpec(
        name="doc_writer", display_name="Doc Writer", category="content",
        trigger="Stop", description="Writes docs.", capabilities=[], constraints=[],
        tools_allowed=[], output_format="markdown", fr_traces=[],
    )
    renderer = RoleRenderer(agents_dir=tmp_path)
    path = renderer.render(spec)
    assert path.name == "doc_writer.md"
```

Run: `uv run pytest tests/agent_roles/test_spec_renderer.py -v`
Expected: FAIL

**Step 2: Create `src/agent_roles/__init__.py`**

```python
"""Agent Roles Library — YAML specs that render to agents/ markdown + hook registration."""

__version__ = "0.1.0"
```

**Step 3: Create `src/agent_roles/spec.py`**

```python
"""AgentRoleSpec Pydantic model — canonical definition of an agent role."""
from __future__ import annotations

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel

Category = Literal["testers", "content", "infrastructure", "core"]


class AgentRoleSpec(BaseModel):
    name: str
    display_name: str
    category: Category
    trigger: str
    description: str
    capabilities: list[str]
    constraints: list[str]
    tools_allowed: list[str]
    output_format: str
    fr_traces: list[str]

    @classmethod
    def from_yaml(cls, path: Path) -> "AgentRoleSpec":
        data = yaml.safe_load(Path(path).read_text())
        return cls(**data)
```

**Step 4: Create `src/agent_roles/renderer.py`**

```python
"""RoleRenderer — renders AgentRoleSpec to agents/<name>.md."""
from __future__ import annotations

from datetime import date
from pathlib import Path

from agent_roles.spec import AgentRoleSpec

_TEMPLATE = """\
---
name: {name}
display_name: {display_name}
category: {category}
trigger: {trigger}
output_format: {output_format}
fr_traces: [{fr_traces}]
generated: {today}
---

# {display_name}

{description}

## Capabilities

{capabilities}

## Constraints

{constraints}

## Allowed Tools

{tools}
"""


class RoleRenderer:
    def __init__(self, agents_dir: Path) -> None:
        self._dir = Path(agents_dir)
        self._dir.mkdir(parents=True, exist_ok=True)

    def render(self, spec: AgentRoleSpec) -> Path:
        content = _TEMPLATE.format(
            name=spec.name,
            display_name=spec.display_name,
            category=spec.category,
            trigger=spec.trigger,
            output_format=spec.output_format,
            fr_traces=", ".join(spec.fr_traces),
            today=date.today().isoformat(),
            description=spec.description,
            capabilities="\n".join(f"- {c}" for c in spec.capabilities),
            constraints="\n".join(f"- {c}" for c in spec.constraints),
            tools="\n".join(f"- `{t}`" for t in spec.tools_allowed),
        )
        path = self._dir / f"{spec.name}.md"
        path.write_text(content)
        return path
```

**Step 5: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_spec_renderer.py -v
git add src/agent_roles/ tests/agent_roles/
git commit -m "feat(agent-roles): AgentRoleSpec + RoleRenderer"
```

---

### Task 15: Hook Registrar

**Files:**
- Create: `src/agent_roles/hook_registrar.py`
- Create: `tests/agent_roles/test_hook_registrar.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_hook_registrar.py
# @trace FR-AR-002
from pathlib import Path
import yaml
import pytest


def test_register_adds_to_hook_config(tmp_path: Path) -> None:
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.hook_registrar import HookRegistrar

    config_path = tmp_path / "hook-config.yaml"
    config_path.write_text("hooks: []\n")

    spec = AgentRoleSpec(
        name="property_tester",
        display_name="Property-Based Tester",
        category="testers",
        trigger="PostToolUse:Write",
        description="Runs Hypothesis tests.",
        capabilities=[],
        constraints=[],
        tools_allowed=[],
        output_format="pytest_tests",
        fr_traces=["FR-QA-001"],
    )

    registrar = HookRegistrar(hook_config_path=config_path)
    registrar.register(spec)

    data = yaml.safe_load(config_path.read_text())
    hooks = data["hooks"]
    names = [h["name"] for h in hooks]
    assert "property_tester" in names
    hook = next(h for h in hooks if h["name"] == "property_tester")
    assert hook["event"] == "PostToolUse:Write"


def test_register_idempotent(tmp_path: Path) -> None:
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.hook_registrar import HookRegistrar

    config_path = tmp_path / "hook-config.yaml"
    config_path.write_text("hooks: []\n")

    spec = AgentRoleSpec(
        name="doc_writer", display_name="Doc Writer", category="content",
        trigger="Stop", description=".", capabilities=[], constraints=[],
        tools_allowed=[], output_format="markdown", fr_traces=[],
    )
    registrar = HookRegistrar(hook_config_path=config_path)
    registrar.register(spec)
    registrar.register(spec)  # second call — no duplicate

    data = yaml.safe_load(config_path.read_text())
    assert len([h for h in data["hooks"] if h["name"] == "doc_writer"]) == 1
```

Run: `uv run pytest tests/agent_roles/test_hook_registrar.py -v`
Expected: FAIL

**Step 2: Create `src/agent_roles/hook_registrar.py`**

```python
"""HookRegistrar — writes AgentRoleSpec entries into hook-config.yaml."""
from __future__ import annotations

from pathlib import Path

import yaml

from agent_roles.spec import AgentRoleSpec


class HookRegistrar:
    def __init__(self, hook_config_path: Path) -> None:
        self._path = Path(hook_config_path)

    def register(self, spec: AgentRoleSpec) -> None:
        data = yaml.safe_load(self._path.read_text()) or {}
        hooks: list[dict] = data.get("hooks", [])
        # Remove existing entry for this name (idempotent)
        hooks = [h for h in hooks if h.get("name") != spec.name]
        hooks.append({
            "name": spec.name,
            "event": spec.trigger,
            "script": f"hooks/role-{spec.name}.sh",
            "category": spec.category,
            "fr_traces": spec.fr_traces,
        })
        data["hooks"] = hooks
        self._path.write_text(yaml.dump(data, default_flow_style=False, sort_keys=False))
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_hook_registrar.py -v
git add src/agent_roles/hook_registrar.py tests/agent_roles/test_hook_registrar.py
git commit -m "feat(agent-roles): HookRegistrar writes to hook-config.yaml"
```

---

### Task 16: Role YAML Files — Testers (5 roles)

**Files:**
- Create: `src/agent_roles/library/testers/property_tester.yaml`
- Create: `src/agent_roles/library/testers/mutation_tester.yaml`
- Create: `src/agent_roles/library/testers/bdd_tester.yaml`
- Create: `src/agent_roles/library/testers/contract_tester.yaml`
- Create: `src/agent_roles/library/testers/security_fuzzer.yaml`
- Create: `tests/agent_roles/test_role_yamls_testers.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_role_yamls_testers.py
# @trace FR-AR-003
from pathlib import Path
import pytest

LIBRARY_DIR = Path(__file__).parent.parent.parent / "src" / "agent_roles" / "library"

@pytest.mark.parametrize("yaml_file", [
    "testers/property_tester.yaml",
    "testers/mutation_tester.yaml",
    "testers/bdd_tester.yaml",
    "testers/contract_tester.yaml",
    "testers/security_fuzzer.yaml",
])
def test_tester_yaml_valid(yaml_file: str) -> None:
    from agent_roles.spec import AgentRoleSpec
    path = LIBRARY_DIR / yaml_file
    assert path.exists(), f"Missing: {path}"
    spec = AgentRoleSpec.from_yaml(path)
    assert spec.category == "testers"
    assert len(spec.capabilities) >= 2
    assert len(spec.fr_traces) >= 1
```

Run: `uv run pytest tests/agent_roles/test_role_yamls_testers.py -v`
Expected: FAIL (files don't exist yet)

**Step 2: Create the 5 YAML files**

`src/agent_roles/library/testers/property_tester.yaml`:
```yaml
name: property_tester
display_name: Property-Based Tester
category: testers
trigger: PostToolUse:Write
description: Generates Hypothesis property-based tests for any new function written to src/. Finds edge cases humans miss by generating hundreds of random inputs.
capabilities:
  - Generate @given/@settings tests from function signatures
  - Detect boundary values, overflow, empty collections, None inputs
  - Write tests to tests/ mirroring src/ path structure
  - Integrate with existing pytest suite
constraints:
  - Never modify source files
  - Only write to tests/ directory
  - Mark all tests with @pytest.mark.requirement FR trace
tools_allowed:
  - Write
  - Read
  - Bash
output_format: pytest_tests
fr_traces:
  - FR-QA-001
  - FR-QA-005
```

`src/agent_roles/library/testers/mutation_tester.yaml`:
```yaml
name: mutation_tester
display_name: Mutation Tester
category: testers
trigger: Stop
description: Runs mutmut mutation testing on all changed Python files. Reports surviving mutants as test gaps that need new tests.
capabilities:
  - Run mutmut on changed src/ files
  - Parse mutmut HTML/JSON report
  - Identify surviving mutants as test gaps
  - Generate targeted tests to kill surviving mutants
constraints:
  - Only writes new tests, never modifies source
  - Requires 100% existing tests pass before running
tools_allowed:
  - Bash
  - Write
  - Read
output_format: mutation_report
fr_traces:
  - FR-QA-002
```

`src/agent_roles/library/testers/bdd_tester.yaml`:
```yaml
name: bdd_tester
display_name: BDD Scenario Tester
category: testers
trigger: PostToolUse:Write
description: Writes pytest-bdd Given/When/Then scenarios for any new feature. Derives scenarios directly from docstrings, FUNCTIONAL_REQUIREMENTS.md, and user stories.
capabilities:
  - Parse FR SHALL statements into BDD scenarios
  - Write .feature files in tests/features/
  - Implement step definitions in tests/steps/
  - Trace every scenario to FR ID via @pytest.mark.requirement
constraints:
  - Feature files must be plain Gherkin (no code)
  - Step definitions must import from src/, never reimplement logic
tools_allowed:
  - Write
  - Read
output_format: bdd_scenarios
fr_traces:
  - FR-QA-003
```

`src/agent_roles/library/testers/contract_tester.yaml`:
```yaml
name: contract_tester
display_name: Contract Tester
category: testers
trigger: PostToolUse:Write
description: Generates Pact/schemathesis contract tests for any new API endpoint or MCP tool. Verifies provider/consumer contracts at integration boundaries.
capabilities:
  - Generate Pact contract files for MCP tool inputs/outputs
  - Run schemathesis against OpenAPI specs
  - Verify response shapes match declared types
  - Write contract test fixtures to tests/contracts/
constraints:
  - Never mock the transport layer (test real serialization)
  - Contract files must be versioned (pact broker or local)
tools_allowed:
  - Write
  - Read
  - Bash
output_format: contract_tests
fr_traces:
  - FR-QA-004
```

`src/agent_roles/library/testers/security_fuzzer.yaml`:
```yaml
name: security_fuzzer
display_name: Security Fuzzer
category: testers
trigger: Stop
description: Runs Atheris/hypothesis-based security fuzzing on all new input handlers, CLI entrypoints, and MCP tool inputs. Detects injection, overflow, and parse errors.
capabilities:
  - Fuzz CLI argument parsers with malformed inputs
  - Fuzz MCP tool JSON inputs for injection patterns
  - Detect uncaught exceptions, crashes, hangs
  - Report findings as failing test cases
constraints:
  - Fuzz only in isolated tmp directories (no production DB)
  - Maximum 10s per fuzzing run
tools_allowed:
  - Bash
  - Write
  - Read
output_format: security_findings
fr_traces:
  - FR-SEC-001
  - FR-QA-006
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_role_yamls_testers.py -v
git add src/agent_roles/library/testers/ tests/agent_roles/test_role_yamls_testers.py
git commit -m "feat(agent-roles): 5 tester role YAML specs (property, mutation, BDD, contract, fuzzer)"
```

---

### Task 17: Role YAML Files — Content (5 roles)

**Files:**
- Create: `src/agent_roles/library/content/doc_writer.yaml`
- Create: `src/agent_roles/library/content/changelog_narrator.yaml`
- Create: `src/agent_roles/library/content/api_ref_generator.yaml`
- Create: `src/agent_roles/library/content/tutorial_writer.yaml`
- Create: `src/agent_roles/library/content/release_note_author.yaml`
- Create: `tests/agent_roles/test_role_yamls_content.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_role_yamls_content.py
# @trace FR-AR-004
from pathlib import Path
import pytest

LIBRARY_DIR = Path(__file__).parent.parent.parent / "src" / "agent_roles" / "library"

@pytest.mark.parametrize("yaml_file", [
    "content/doc_writer.yaml",
    "content/changelog_narrator.yaml",
    "content/api_ref_generator.yaml",
    "content/tutorial_writer.yaml",
    "content/release_note_author.yaml",
])
def test_content_yaml_valid(yaml_file: str) -> None:
    from agent_roles.spec import AgentRoleSpec
    spec = AgentRoleSpec.from_yaml(LIBRARY_DIR / yaml_file)
    assert spec.category == "content"
    assert len(spec.capabilities) >= 2
```

Run: `uv run pytest tests/agent_roles/test_role_yamls_content.py -v`
Expected: FAIL

**Step 2: Create the 5 YAML files** (same pattern as Task 16 — full content below)

`src/agent_roles/library/content/doc_writer.yaml`:
```yaml
name: doc_writer
display_name: Documentation Writer
category: content
trigger: Stop
description: Writes inline docstrings, module-level docs, and README sections for any new code. Follows Google-style docstrings. Writes to the same file as the function/class.
capabilities:
  - Generate Google-style docstrings from signatures and type hints
  - Write module-level __doc__ strings
  - Update README.md usage sections when CLI changes
  - Add example usage in docstrings
constraints:
  - Never change logic, only add documentation
  - Docstrings must be accurate to the actual implementation
tools_allowed:
  - Read
  - Edit
output_format: markdown
fr_traces:
  - FR-DOC-001
```

`src/agent_roles/library/content/changelog_narrator.yaml`:
```yaml
name: changelog_narrator
display_name: Changelog Narrator
category: content
trigger: Stop
description: Narrates git-cliff CHANGELOG entries in plain English. Converts conventional commit messages into human-readable release notes grouped by impact.
capabilities:
  - Parse CHANGELOG.md git-cliff output
  - Rewrite technical commit messages as user-facing prose
  - Group changes by Breaking / New Features / Fixes / Internal
  - Write to docs/research/CHANGELOG-NARRATIVE-YYYY-MM-DD.md
constraints:
  - Never invent changes not in the commit log
  - Keep entries factual and concise (1-2 sentences each)
tools_allowed:
  - Read
  - Write
  - Bash
output_format: markdown
fr_traces:
  - FR-DOC-002
```

`src/agent_roles/library/content/api_ref_generator.yaml`:
```yaml
name: api_ref_generator
display_name: API Reference Generator
category: content
trigger: Stop
description: Generates MkDocs/VitePress-compatible API reference markdown from Python module docstrings using griffe. Outputs to docs/reference/api/.
capabilities:
  - Run griffe on src/ to extract all public symbols
  - Generate per-module markdown reference files
  - Include type signatures, parameters, return types, raises
  - Link to source file line numbers
constraints:
  - Only document public symbols (no _ prefix)
  - Never duplicate content from hand-written docs
tools_allowed:
  - Bash
  - Write
output_format: markdown
fr_traces:
  - FR-DOC-003
```

`src/agent_roles/library/content/tutorial_writer.yaml`:
```yaml
name: tutorial_writer
display_name: Tutorial Writer
category: content
trigger: Stop
description: Writes step-by-step tutorials for new features. Follows the Diátaxis framework (tutorial = learning-oriented). Outputs to docs/guides/.
capabilities:
  - Structure tutorials as numbered steps with working code examples
  - Include expected output for every command
  - Write prerequisite sections and "what you'll learn" headers
  - Test all code examples before writing
constraints:
  - All code examples must be runnable without modification
  - No forward references (explain everything before use)
tools_allowed:
  - Read
  - Write
  - Bash
output_format: markdown
fr_traces:
  - FR-DOC-004
```

`src/agent_roles/library/content/release_note_author.yaml`:
```yaml
name: release_note_author
display_name: Release Note Author
category: content
trigger: Stop
description: Writes user-facing release notes for each version tag. Focuses on what changed for users, not internal implementation details. Outputs to CHANGELOG.md and docs/reports/.
capabilities:
  - Derive breaking changes from commit messages and type signature diffs
  - Write migration guide for breaking changes
  - Summarize new features in plain language
  - List deprecations with timelines
constraints:
  - Always list breaking changes first with BREAKING label
  - Never omit breaking changes
tools_allowed:
  - Read
  - Write
  - Bash
output_format: markdown
fr_traces:
  - FR-DOC-005
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_role_yamls_content.py -v
git add src/agent_roles/library/content/ tests/agent_roles/test_role_yamls_content.py
git commit -m "feat(agent-roles): 5 content role YAML specs"
```

---

### Task 18: Role YAML Files — Infrastructure (10 roles)

**Files:**
- Create: `src/agent_roles/library/infrastructure/{6 files}.yaml`
- Create: `src/agent_roles/library/core/{4 files}.yaml`
- Create: `tests/agent_roles/test_role_yamls_infra_core.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_role_yamls_infra_core.py
# @trace FR-AR-005
from pathlib import Path
import pytest

LIBRARY_DIR = Path(__file__).parent.parent.parent / "src" / "agent_roles" / "library"

@pytest.mark.parametrize("yaml_file,category", [
    ("infrastructure/dependency_auditor.yaml", "infrastructure"),
    ("infrastructure/perf_benchmarker.yaml", "infrastructure"),
    ("infrastructure/a11y_reviewer.yaml", "infrastructure"),
    ("infrastructure/tech_debt_assessor.yaml", "infrastructure"),
    ("infrastructure/arch_reviewer.yaml", "infrastructure"),
    ("infrastructure/breaking_change_detector.yaml", "infrastructure"),
    ("core/researcher.yaml", "core"),
    ("core/planner.yaml", "core"),
    ("core/reviewer.yaml", "core"),
    ("core/debugger.yaml", "core"),
])
def test_infra_core_yaml_valid(yaml_file: str, category: str) -> None:
    from agent_roles.spec import AgentRoleSpec
    spec = AgentRoleSpec.from_yaml(LIBRARY_DIR / yaml_file)
    assert spec.category == category
    assert len(spec.capabilities) >= 2
```

Run: `uv run pytest tests/agent_roles/test_role_yamls_infra_core.py -v`
Expected: FAIL (10 tests)

**Step 2: Create 10 YAML files** following the same pattern. Key specs:

Infrastructure roles: `dependency_auditor` (trigger: Stop, runs pip-audit), `perf_benchmarker` (trigger: Stop, runs pytest-benchmark), `a11y_reviewer` (trigger: Stop, runs axe-core), `tech_debt_assessor` (trigger: Stop, runs radon/vulture), `arch_reviewer` (trigger: Stop, checks tach boundaries), `breaking_change_detector` (trigger: PreToolUse:Write, checks API diffs).

Core roles: `researcher` (trigger: SessionStart, synthesizes relevant research), `planner` (trigger: SessionStart, checks work stream), `reviewer` (trigger: Stop, runs code review), `debugger` (trigger: PostToolUse:Bash, analyzes failures).

All follow identical YAML structure as Tasks 16-17. Category field must exactly match `infrastructure` or `core`.

**Step 3: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_role_yamls_infra_core.py -v
git add src/agent_roles/library/ tests/agent_roles/test_role_yamls_infra_core.py
git commit -m "feat(agent-roles): 10 infrastructure+core role YAML specs"
```

---

### Task 19: Agent Roles CLI + Bulk Render

**Files:**
- Create: `src/agent_roles/cli.py`
- Create: `tests/agent_roles/test_cli.py`

**Step 1: Write the failing test**

```python
# tests/agent_roles/test_cli.py
# @trace FR-AR-006
from pathlib import Path
from typer.testing import CliRunner
import pytest


def test_render_all_produces_md_files(tmp_path: Path) -> None:
    from agent_roles.cli import app
    runner = CliRunner()
    result = runner.invoke(app, ["render-all", "--agents-dir", str(tmp_path), "--no-register"])
    assert result.exit_code == 0
    md_files = list(tmp_path.glob("*.md"))
    # At least 20 roles should be rendered
    assert len(md_files) >= 20


def test_list_command() -> None:
    from agent_roles.cli import app
    runner = CliRunner()
    result = runner.invoke(app, ["list"])
    assert result.exit_code == 0
    assert "property_tester" in result.output


def test_render_single(tmp_path: Path) -> None:
    from agent_roles.cli import app
    runner = CliRunner()
    result = runner.invoke(app, ["render", "property_tester", "--agents-dir", str(tmp_path), "--no-register"])
    assert result.exit_code == 0
    assert (tmp_path / "property_tester.md").exists()
```

Run: `uv run pytest tests/agent_roles/test_cli.py -v`
Expected: FAIL

**Step 2: Create `src/agent_roles/cli.py`**

```python
"""Agent roles CLI — render YAML specs to agents/ markdown."""
from __future__ import annotations

from pathlib import Path

import typer

app = typer.Typer(name="roles", help="Agent roles library commands.")

_LIBRARY_DIR = Path(__file__).parent / "library"
_DEFAULT_AGENTS_DIR = Path(__file__).parent.parent.parent.parent / "agents"
_DEFAULT_HOOK_CONFIG = Path(__file__).parent.parent.parent.parent / "hooks" / "hook-config.yaml"


def _all_yaml_files() -> list[Path]:
    return sorted(_LIBRARY_DIR.rglob("*.yaml"))


@app.command("render-all")
def render_all(
    agents_dir: Path = typer.Option(_DEFAULT_AGENTS_DIR, help="Output agents/ directory"),
    no_register: bool = typer.Option(False, "--no-register", help="Skip hook-config.yaml registration"),
) -> None:
    """Render all role YAML specs to agents/ markdown files."""
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.renderer import RoleRenderer
    from agent_roles.hook_registrar import HookRegistrar

    renderer = RoleRenderer(agents_dir=agents_dir)
    registrar = HookRegistrar(hook_config_path=_DEFAULT_HOOK_CONFIG) if not no_register else None
    count = 0
    for yaml_file in _all_yaml_files():
        spec = AgentRoleSpec.from_yaml(yaml_file)
        path = renderer.render(spec)
        if registrar:
            registrar.register(spec)
        typer.echo(f"  {spec.category}/{spec.name} → {path.name}")
        count += 1
    typer.echo(f"\nRendered {count} roles.")


@app.command("render")
def render_single(
    name: str = typer.Argument(..., help="Role name (e.g. property_tester)"),
    agents_dir: Path = typer.Option(_DEFAULT_AGENTS_DIR),
    no_register: bool = typer.Option(False, "--no-register"),
) -> None:
    """Render a single role by name."""
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.renderer import RoleRenderer
    from agent_roles.hook_registrar import HookRegistrar

    matches = [f for f in _all_yaml_files() if f.stem == name]
    if not matches:
        typer.echo(f"Role '{name}' not found.", err=True)
        raise typer.Exit(1)
    spec = AgentRoleSpec.from_yaml(matches[0])
    renderer = RoleRenderer(agents_dir=agents_dir)
    path = renderer.render(spec)
    if not no_register and _DEFAULT_HOOK_CONFIG.exists():
        HookRegistrar(hook_config_path=_DEFAULT_HOOK_CONFIG).register(spec)
    typer.echo(f"Rendered: {path}")


@app.command("list")
def list_roles() -> None:
    """List all available role specs."""
    for yaml_file in _all_yaml_files():
        typer.echo(f"  {yaml_file.parent.name}/{yaml_file.stem}")
```

**Step 3: Run test + commit**

```bash
uv run pytest tests/agent_roles/test_cli.py -v
git add src/agent_roles/cli.py tests/agent_roles/test_cli.py
git commit -m "feat(agent-roles): CLI render-all/render/list commands"
```

---

## Phase 6: Integration + Final Wiring

### Task 20: Full Integration Test + pyrightconfig

**Files:**
- Create: `tests/research_engine/test_integration.py`
- Create: `tests/agent_roles/test_integration.py`
- Modify: `pyrightconfig.json` (add `src` extraPaths)

**Step 1: Write integration tests**

```python
# tests/research_engine/test_integration.py
# @trace FR-RE-015
from pathlib import Path
from datetime import datetime, timezone
import pytest


def test_full_crawl_store_digest_cycle(tmp_path: Path) -> None:
    """Full pipeline: crawl → store → digest → session inject."""
    from research_engine.schema import ResearchItem
    from research_engine.store import ResearchStore
    from research_engine.digest import DigestGenerator
    from research_engine.session_hook import inject_session_context

    db = tmp_path / "research.db"
    store = ResearchStore(db)

    # Simulate crawler output
    items = [
        ResearchItem.from_url(
            url=f"https://hn.com/{i}",
            source="hn",
            title=f"AI Agent Framework {i}",
            summary=f"Framework {i} for building agents",
            score=100 * i,
            tags=["ai", "agents"],
            fetched_at=datetime.now(timezone.utc),
            relevance=0.8,
        )
        for i in range(1, 6)
    ]
    for item in items:
        store.upsert(item)

    # Digest generation
    digest = DigestGenerator(store).generate(hours=1, limit=10)
    assert "AI Agent Framework" in digest

    # Session injection
    context = inject_session_context(db, hours=1, limit=5)
    assert "Research Digest" in context

    # Mirror to project
    project_db = tmp_path / "project.db"
    count = store.mirror_to_project(project_db, min_relevance=0.3)
    assert count == 5
```

```python
# tests/agent_roles/test_integration.py
# @trace FR-AR-007
from pathlib import Path
import yaml
import pytest


def test_full_render_and_register_cycle(tmp_path: Path) -> None:
    """Full pipeline: YAML spec → render .md → register in hook-config."""
    from agent_roles.spec import AgentRoleSpec
    from agent_roles.renderer import RoleRenderer
    from agent_roles.hook_registrar import HookRegistrar

    # Set up hook config
    hook_config = tmp_path / "hook-config.yaml"
    hook_config.write_text("hooks: []\n")

    # Load a real spec
    library_dir = Path(__file__).parent.parent.parent / "src" / "agent_roles" / "library"
    spec = AgentRoleSpec.from_yaml(library_dir / "testers" / "property_tester.yaml")

    # Render
    renderer = RoleRenderer(agents_dir=tmp_path / "agents")
    md_path = renderer.render(spec)
    assert md_path.exists()
    content = md_path.read_text()
    assert "Property-Based Tester" in content
    assert "FR-QA-001" in content

    # Register
    registrar = HookRegistrar(hook_config_path=hook_config)
    registrar.register(spec)
    data = yaml.safe_load(hook_config.read_text())
    hook = next(h for h in data["hooks"] if h["name"] == "property_tester")
    assert hook["event"] == "PostToolUse:Write"
```

Run: `uv run pytest tests/research_engine/test_integration.py tests/agent_roles/test_integration.py -v`
Expected: PASS (2 tests)

**Step 2: Update pyrightconfig.json** if `research_engine` or `agent_roles` imports show errors:

```json
{
  "extraPaths": ["src"],
  "pythonPath": ".venv/bin/python"
}
```

**Step 3: Run full test suite**

```bash
uv run pytest tests/research_engine/ tests/agent_roles/ -v --tb=short
```
Expected: All pass.

**Step 4: Lint + format check**

```bash
uv run ruff check src/research_engine/ src/agent_roles/
uv run ruff format --check src/research_engine/ src/agent_roles/
```
Fix any issues.

**Step 5: Commit**

```bash
git add tests/research_engine/test_integration.py tests/agent_roles/test_integration.py pyrightconfig.json
git commit -m "test: integration tests for research_engine + agent_roles full cycle"
```

---

### Task 21: Session-Start Hook Script

**Files:**
- Create: `hooks/session-start-research-inject.sh`
- Modify: `hooks/hook-config.yaml` (add entry)

**Step 1: Create the hook script**

```bash
#!/usr/bin/env bash
# hooks/session-start-research-inject.sh
# Injects top research items into session context on SessionStart.
# Only runs if ~/.thegent/research.db exists and has items < 24h old.
set -euo pipefail

DB_PATH="${HOME}/.thegent/research.db"

if [[ ! -f "${DB_PATH}" ]]; then
    exit 0
fi

uv run --project "$(dirname "$(dirname "$0")")" python -c "
from research_engine.session_hook import inject_session_context
from pathlib import Path
ctx = inject_session_context(Path('${DB_PATH}'), hours=24, limit=10)
if ctx:
    print(ctx)
" 2>/dev/null || true
```

**Step 2: Add to hook-config.yaml**

Add under the `hooks:` list:
```yaml
- name: session-start-research-inject
  event: SessionStart
  script: hooks/session-start-research-inject.sh
  category: research
  description: Inject top research items into session context
```

**Step 3: Commit**

```bash
git add hooks/session-start-research-inject.sh hooks/hook-config.yaml
git commit -m "feat(research-engine): session-start hook injects research digest"
```

---

### Task 22: Conversation Dump

Write session dump to `docs/research/CONVERSATION_DUMP_2026-02-22.md`.

Include: design decisions (Approach B chosen), all components built, library choices (APScheduler, feedparser, arxiv, scholarly), open questions (X.com crawler needs tweepy token, scholarly may require proxy), next steps.

```bash
git add docs/research/CONVERSATION_DUMP_2026-02-22.md
git commit -m "docs: conversation dump 2026-02-22 research-engine + agent-roles"
```

---

## Task Summary DAG

| Phase | Task | ID | Depends On |
|-------|------|-----|-----------|
| 1 | Add deps | T1 | — |
| 1 | ResearchItem schema | T2 | T1 |
| 1 | ResearchStore | T3 | T2 |
| 2 | BaseCrawler + Registry | T4 | T3 |
| 2 | HN Crawler | T5 | T4 |
| 2 | Reddit Crawler | T6 | T4 |
| 2 | arXiv Crawler | T7 | T4 |
| 2 | GitHub + RSS + DDG | T8 | T4 |
| 3 | TopicExtractor | T9 | T2 |
| 3 | TieredScheduler | T10 | T4, T9 |
| 4 | DigestGenerator | T11 | T3 |
| 4 | Session Hook + MCP Tools | T12 | T11 |
| 4 | CLI + server.py wiring | T13 | T12 |
| 5 | AgentRoleSpec + Renderer | T14 | T1 |
| 5 | HookRegistrar | T15 | T14 |
| 5 | Tester YAMLs (5) | T16 | T14 |
| 5 | Content YAMLs (5) | T17 | T14 |
| 5 | Infra+Core YAMLs (10) | T18 | T14 |
| 5 | Roles CLI + bulk render | T19 | T15, T16, T17, T18 |
| 6 | Integration tests | T20 | T13, T19 |
| 6 | Session-start hook | T21 | T12 |
| 6 | Conversation dump | T22 | T20 |

**Parallelizable:** T5, T6, T7, T8 (all crawlers) | T9 (topics, independent of crawlers) | T16, T17, T18 (YAML files, independent of each other)
