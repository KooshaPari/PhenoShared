from src.utils.cache.sqlite_cache import get_cache

def test_sqlite_cache_put_get(tmp_path):
    db = tmp_path/"calib.db"
    cache = get_cache(str(db))
    key = "abc123"
    assert cache.get(key) is None
    cache.set(key, 0.1, 0.2, 0.3)
    got = cache.get(key)
    assert got == {"h": 0.1, "t": 0.2, "l": 0.3}

