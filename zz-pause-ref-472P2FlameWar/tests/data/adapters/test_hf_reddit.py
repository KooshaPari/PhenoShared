"""Tests for HuggingFace Reddit adapter."""
from datetime import datetime, timezone
from unittest.mock import patch


from src.data.adapters.hf_reddit import (
    get_threads_hf,
    stream_threads_hf,
)
from src.data.adapters.hf_cache import (
    get_visited_cache,
)
from src.data.adapters.hf_utils import (
    get_sample_threads,
    _to_iso,
)
from src.data.adapters.hf_streaming import (
    _collect_from_stream,
    _collect_from_shard,
)


def test_get_visited_cache():
    """Test visited cache initialization and operations."""
    # Test with sqlite cache
    cache = get_visited_cache()
    assert cache is not None
    assert hasattr(cache, 'is_visited')
    assert hasattr(cache, 'mark_visited')
    assert hasattr(cache, 'mark_batch')
    assert hasattr(cache, 'flush')
    assert hasattr(cache, 'get_count')
    
    # Test cache operations
    cache.mark_visited("test1")
    assert cache.is_visited("test1") is True
    assert cache.is_visited("test2") is False
    
    cache.mark_batch(["test2", "test3"])
    assert cache.is_visited("test2") is True
    assert cache.is_visited("test3") is True
    
    assert cache.get_count() >= 3
    
    cache.flush()  # Should not raise
    
    # Test memory cache fallback
    with patch("src.utils.visited_cache.VisitedThreadCache", side_effect=Exception):
        # Need to reset the global cache for this test
        import src.data.adapters.hf_cache as hf_cache_module
        original_cache = hf_cache_module._visited_cache
        hf_cache_module._visited_cache = None
        try:
            cache = get_visited_cache()
            assert cache is not None
            cache.mark_visited("test4")
            assert cache.is_visited("test4") is True
            assert cache.get_count() >= 1  # May have other cached entries
        finally:
            hf_cache_module._visited_cache = original_cache


def test_get_sample_threads():
    """Test sample thread generation."""
    threads = get_sample_threads(2)
    assert len(threads) == 2
    
    for thread in threads:
        assert "id" in thread
        assert "community" in thread
        assert "comments" in thread
        assert len(thread["comments"]) == 3
        
        for comment in thread["comments"]:
            assert "id" in comment
            assert "text" in comment
            assert "created_at" in comment
            created_at = datetime.fromisoformat(comment["created_at"].replace('Z', '+00:00'))
            assert isinstance(created_at, datetime)


def test_to_iso():
    """Test timestamp to ISO conversion."""
    # Test valid timestamp
    assert _to_iso(1234567890) == "2009-02-13T23:31:30+00:00"
    
    # Test float timestamp
    assert _to_iso(1234567890.123) == "2009-02-13T23:31:30+00:00"
    
    # Test string timestamp
    assert _to_iso("1234567890") == "2009-02-13T23:31:30+00:00"
    
    # Test invalid timestamp
    now = datetime.now(timezone.utc)
    result = datetime.fromisoformat(_to_iso("invalid"))
    assert abs((result - now).total_seconds()) < 5  # Within 5 seconds


class MockDatasetIterator:
    """Mock dataset iterator for testing stream collection."""
    def __init__(self, rows):
        self.rows = rows
    
    def __iter__(self):
        return iter(self.rows)


def test_collect_from_stream_basic():
    """Test basic stream collection functionality."""
    rows = [
        {"text": "First comment", "communityName": "test", "url_encoded": "thread1"},
        {"text": "Second comment", "communityName": "test", "url_encoded": "thread1"},
        {"text": "Third comment", "communityName": "test", "url_encoded": "thread1"},
    ]
    
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=5,
        target_comments=3,
        scan_cap=1000,
        root_buffer=1.0
    )
    
    assert len(threads) == 1
    thread = threads[0]
    assert thread["id"] == "hf-thread1"
    assert thread["community"] == "test"
    assert len(thread["comments"]) == 3
    for comment in thread["comments"]:
        assert "text" in comment
        assert "created_at" in comment


def test_collect_from_stream_with_pushshift():
    """Test stream collection with pushshift-style data."""
    rows = [
        {
            "body": "First comment",
            "link_id": "t3_123",
            "subreddit": "test",
            "created_utc": 1234567890,
            "id": "c1",
            "author": "user1",
            "score": 10,
            "parent_id": "t3_123"
        },
        {
            "body": "Second comment",
            "link_id": "t3_123",
            "subreddit": "test",
            "created_utc": 1234567891,
            "id": "c2",
            "author": "user2",
            "score": 5,
            "parent_id": "c1"
        }
    ]
    
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=5,
        target_comments=2,
        scan_cap=1000,
        root_buffer=1.0
    )
    
    assert len(threads) == 1
    thread = threads[0]
    assert thread["id"] == "pushshift-t3_123"
    assert thread["community"] == "r/test"
    assert len(thread["comments"]) == 2
    
    comment = thread["comments"][0]
    assert comment["text"] == "First comment"
    assert comment["author"] == "user1"
    assert comment["score"] == 10
    assert comment["parent_id"] == "t3_123"
    assert "2009-02-13" in comment["created_at"]


def test_collect_from_stream_with_visited_cache():
    """Test stream collection with visited thread cache."""
    rows = [
        {"text": "Comment", "url_encoded": "thread1"},
        {"text": "Comment", "url_encoded": "thread2"},
        {"text": "Comment", "url_encoded": "thread3"}
    ]
    
    cache = get_visited_cache()
    cache.mark_visited("thread2")
    
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=2,
        max_comments=2,
        target_comments=1,
        scan_cap=1000,
        root_buffer=1.0
    )
    
    thread_ids = {t["id"] for t in threads}
    assert "hf-thread2" not in thread_ids  # Should be skipped
    assert len(threads) == 2


def test_collect_from_stream_with_scan_cap():
    """Test stream collection with scan cap."""
    rows = [{"text": f"Comment {i}", "url_encoded": f"thread{i}"} for i in range(100)]
    
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=1,
        target_comments=1,
        scan_cap=10,  # Small cap
        root_buffer=1.0
    )
    
    assert len(threads) == 1
    assert threads[0]["id"].startswith("hf-thread")


def test_collect_from_shard():
    """Test collection from a single shard."""
    rows = [
        {"text": "Comment 1", "community": "test", "url_encoded": "thread1"},
        {"text": "Comment 2", "community": "test", "url_encoded": "thread1"},
        {"text": "Comment 3", "community": "test", "url_encoded": "thread2"},
    ]

    threads = _collect_from_shard(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=5,
        target_comments=2,
        scan_cap=1000,
        root_buffer=1.0
    )
    
    assert len(threads) == 1
    thread = threads[0]
    assert thread["id"] == "hf-thread1"
    assert len(thread["comments"]) == 2


@patch("src.data.adapters.hf_reddit.load_dataset")
def test_get_threads_hf_success(mock_load_dataset):
    """Test successful thread fetching from HF."""
    mock_dataset = MockDatasetIterator([
        {"text": f"Comment {i}", "communityName": "test", "url_encoded": "thread1"}
        for i in range(3)
    ])
    mock_load_dataset.return_value = mock_dataset
    
    threads = get_threads_hf(
        limit=1,
        max_comments=5,
        target_comments=3,
        strict=False
    )
    
    assert len(threads) == 1
    assert len(threads[0]["comments"]) == 3
    assert mock_load_dataset.call_count > 0


@patch("src.data.adapters.hf_reddit.load_dataset", side_effect=ImportError)
def test_get_threads_hf_fallback(mock_load_dataset):
    """Test fallback to sample threads when HF is unavailable."""
    threads = get_threads_hf(limit=2)
    assert len(threads) == 2
    assert all(len(t["comments"]) == 3 for t in threads)


@patch("src.data.adapters.hf_reddit.load_dataset")
def test_get_threads_hf_with_retries(mock_load_dataset):
    """Test retrying on failure."""
    # First two attempts fail, third succeeds
    mock_dataset = MockDatasetIterator([
        {"text": "Comment", "communityName": "test", "url_encoded": "thread1"}
        for _ in range(3)
    ])
    mock_load_dataset.side_effect = [
        Exception("First failure"),
        Exception("Second failure"),
        mock_dataset
    ]
    
    threads = get_threads_hf(
        limit=1,
        max_comments=3,
        target_comments=3,
        attempts=3
    )
    
    assert len(threads) == 1
    assert mock_load_dataset.call_count == 3


@patch("src.data.adapters.hf_reddit.load_dataset")
def test_stream_threads_hf_basic(mock_load_dataset):
    """Test basic streaming functionality."""
    mock_dataset = MockDatasetIterator([
        {"text": f"Comment {i}", "communityName": "test", "url_encoded": f"thread{i//3}"}
        for i in range(9)  # 3 threads with 3 comments each
    ])
    mock_load_dataset.return_value = mock_dataset
    
    batches = list(stream_threads_hf(
        limit=3,
        max_comments=3,
        target_comments=3,
        yield_batch_size=2
    ))
    
    # Should yield [2 threads], [1 thread]
    assert len(batches) == 2
    assert len(batches[0]) == 2
    assert len(batches[1]) == 1
    for batch in batches:
        for thread in batch:
            assert len(thread["comments"]) == 3


@patch("src.data.adapters.hf_reddit.load_dataset", side_effect=ImportError)
def test_stream_threads_hf_fallback(mock_load_dataset):
    """Test streaming fallback to sample threads."""
    batches = list(stream_threads_hf(
        limit=2,
        yield_batch_size=1
    ))
    
    assert len(batches) == 2
    assert all(len(batch) == 1 for batch in batches)
    assert all(len(thread["comments"]) == 3 for batch in batches for thread in batch)


def test_collect_from_stream_with_invalid_data():
    """Test stream collection with invalid or missing data."""
    rows = [
        {},  # Empty row
        {"text": ""},  # Empty text
        {"text": "  "},  # Whitespace text
        {"text": None},  # None text
        {"text": "Valid", "url_encoded": "thread1"},  # Valid row
        {"text": "Valid2", "url_encoded": "thread1"}  # Valid row same thread
    ]
    
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=5,
        target_comments=2,
        scan_cap=1000,
        root_buffer=1.0
    )
    
    assert len(threads) == 1
    assert len(threads[0]["comments"]) == 2


def test_collect_from_stream_with_root_buffer():
    """Test stream collection with root buffer oversubscription."""
    rows = [
        # Thread 1 (complete)
        {"text": "T1C1", "url_encoded": "thread1"},
        {"text": "T1C2", "url_encoded": "thread1"},
        {"text": "T1C3", "url_encoded": "thread1"},
        # Thread 2 (incomplete)
        {"text": "T2C1", "url_encoded": "thread2"},
        # Thread 3 (complete)
        {"text": "T3C1", "url_encoded": "thread3"},
        {"text": "T3C2", "url_encoded": "thread3"},
        {"text": "T3C3", "url_encoded": "thread3"},
        # Thread 4 (incomplete)
        {"text": "T4C1", "url_encoded": "thread4"},
    ]
    
    # With root_buffer=2.0, should keep up to 2 threads in buffer
    threads = _collect_from_stream(
        MockDatasetIterator(rows),
        limit=1,
        max_comments=5,
        target_comments=3,
        scan_cap=1000,
        root_buffer=2.0
    )
    
    assert len(threads) == 1
    complete_thread = threads[0]
    assert len(complete_thread["comments"]) >= 3  # Should have a complete thread