"""Tests for SQLite-based calibration cache."""
import hashlib
import os
import tempfile
from unittest.mock import patch

import pytest

from src.utils.cache.sqlite_cache import (
    BaseCache,
    get_cache,
    SqlAlchemyCache,
    Sqlite3Cache
)


def test_base_cache():
    """Test base cache interface."""
    cache = BaseCache()
    with pytest.raises(NotImplementedError):
        cache.get("key")
    with pytest.raises(NotImplementedError):
        cache.set("key", 0.5, 0.6, 0.7)


def test_make_key():
    """Test stable key generation from thread content."""
    thread = {
        "comments": [
            {"text": "First comment"},
            {"text": "Second comment"},
            {"text": "Third comment"}
        ]
    }
    key = BaseCache.make_key(thread)
    assert isinstance(key, str)
    assert len(key) == 64  # SHA-256 hex digest
    
    # Test stable key generation
    key2 = BaseCache.make_key(thread)
    assert key == key2
    
    # Test with missing comments
    assert BaseCache.make_key({}) == hashlib.sha256("".encode("utf-8")).hexdigest()
    
    # Test with empty comments
    assert BaseCache.make_key({"comments": []}) == hashlib.sha256("".encode("utf-8")).hexdigest()
    
    # Test with missing text
    thread = {"comments": [{"other": "data"}]}
    assert BaseCache.make_key(thread) == hashlib.sha256("".encode("utf-8")).hexdigest()


@pytest.fixture
def temp_db_path():
    """Create a temporary database path."""
    with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as f:
        path = f.name
    yield path
    os.unlink(path)


@pytest.fixture
def sqlite_cache(temp_db_path):
    """Create a SQLite cache instance."""
    return Sqlite3Cache(temp_db_path)


@pytest.fixture
def sqlalchemy_cache(temp_db_path):
    """Create a SQLAlchemy cache instance."""
    return SqlAlchemyCache(temp_db_path)


def test_sqlite_initialization(temp_db_path):
    """Test SQLite cache initialization."""
    # Test directory creation
    dir_path = os.path.join(tempfile.gettempdir(), "test_cache")
    db_path = os.path.join(dir_path, "cache.db")
    
    Sqlite3Cache(db_path)
    assert os.path.exists(dir_path)
    assert os.path.exists(db_path)
    
    # Test table creation
    import sqlite3
    conn = sqlite3.connect(db_path)
    cursor = conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = [row[0] for row in cursor]
    assert "calibration_cache" in tables
    
    # Test table schema
    cursor = conn.execute("PRAGMA table_info(calibration_cache)")
    columns = {row[1]: row[2] for row in cursor}
    assert columns["key"] == "TEXT"
    assert columns["h"] == "REAL"
    assert columns["t"] == "REAL"
    assert columns["l"] == "REAL"
    assert columns["created_at"] == "INTEGER"
    conn.close()


def test_sqlalchemy_initialization(temp_db_path):
    """Test SQLAlchemy cache initialization."""
    # Test directory creation
    dir_path = os.path.join(tempfile.gettempdir(), "test_cache")
    db_path = os.path.join(dir_path, "cache.db")
    
    cache = SqlAlchemyCache(db_path)
    assert os.path.exists(dir_path)
    assert os.path.exists(db_path)
    
    # Test table creation via SQLAlchemy reflection
    from sqlalchemy import inspect
    inspector = inspect(cache._engine)
    assert "calibration_cache" in inspector.get_table_names()
    
    # Test column types
    columns = {c["name"]: c["type"] for c in inspector.get_columns("calibration_cache")}
    assert str(columns["key"]).lower() == "string"
    assert str(columns["h"]).lower() == "float"
    assert str(columns["t"]).lower() == "float"
    assert str(columns["l"]).lower() == "float"
    assert str(columns["created_at"]).lower() == "integer"


def test_sqlite_operations(sqlite_cache):
    """Test SQLite cache operations."""
    # Test set
    sqlite_cache.set("test1", 0.1, 0.2, 0.3)
    
    # Test get
    result = sqlite_cache.get("test1")
    assert result is not None
    assert result["h"] == 0.1
    assert result["t"] == 0.2
    assert result["l"] == 0.3
    
    # Test update
    sqlite_cache.set("test1", 0.4, 0.5, 0.6)
    result = sqlite_cache.get("test1")
    assert result["h"] == 0.4
    assert result["t"] == 0.5
    assert result["l"] == 0.6
    
    # Test missing key
    assert sqlite_cache.get("nonexistent") is None
    
    # Test float conversion
    sqlite_cache.set("test2", "0.7", "0.8", "0.9")  # type: ignore
    result = sqlite_cache.get("test2")
    assert result is not None
    assert isinstance(result["h"], float)
    assert isinstance(result["t"], float)
    assert isinstance(result["l"], float)


def test_sqlalchemy_operations(sqlalchemy_cache):
    """Test SQLAlchemy cache operations."""
    # Test set
    sqlalchemy_cache.set("test1", 0.1, 0.2, 0.3)
    
    # Test get
    result = sqlalchemy_cache.get("test1")
    assert result is not None
    assert result["h"] == 0.1
    assert result["t"] == 0.2
    assert result["l"] == 0.3
    
    # Test update
    sqlalchemy_cache.set("test1", 0.4, 0.5, 0.6)
    result = sqlalchemy_cache.get("test1")
    assert result["h"] == 0.4
    assert result["t"] == 0.5
    assert result["l"] == 0.6
    
    # Test missing key
    assert sqlalchemy_cache.get("nonexistent") is None
    
    # Test float conversion
    sqlalchemy_cache.set("test2", "0.7", "0.8", "0.9")  # type: ignore
    result = sqlalchemy_cache.get("test2")
    assert result is not None
    assert isinstance(result["h"], float)
    assert isinstance(result["t"], float)
    assert isinstance(result["l"], float)


def test_factory_function():
    """Test cache factory function."""
    with tempfile.NamedTemporaryFile(suffix=".db") as f:
        # Test with SQLAlchemy
        with patch("src.utils.cache.sqlite_cache.SQLALCHEMY_AVAILABLE", True):
            cache = get_cache(f.name)
            assert isinstance(cache, SqlAlchemyCache)
        
        # Test SQLite fallback
        with patch("src.utils.cache.sqlite_cache.SQLALCHEMY_AVAILABLE", False):
            cache = get_cache(f.name)
            assert isinstance(cache, Sqlite3Cache)


def test_sqlite_error_handling(sqlite_cache):
    """Test SQLite error handling."""
    # Test with invalid connection (close and delete db)
    os.unlink(sqlite_cache._path)
    
    with pytest.raises(Exception):
        sqlite_cache.get("test")
    
    with pytest.raises(Exception):
        sqlite_cache.set("test", 0.1, 0.2, 0.3)


def test_sqlalchemy_error_handling(sqlalchemy_cache):
    """Test SQLAlchemy error handling."""
    # Test with invalid connection
    sqlalchemy_cache._engine.dispose()
    os.unlink(sqlalchemy_cache._engine.url.database)
    
    with pytest.raises(Exception):
        sqlalchemy_cache.get("test")
    
    with pytest.raises(Exception):
        sqlalchemy_cache.set("test", 0.1, 0.2, 0.3)