from src.utils.cache.sqlite_cache import get_cache

def test_calibration_cache_roundtrip(tmp_path):
    db = tmp_path / "cache.db"
    cache = get_cache(str(db))
    key = "thread:1"
    assert cache.get(key) is None
    cache.set(key, h=0.1, t=0.2, l=0.3)
    row = cache.get(key)
    assert row and abs(row["h"] - 0.1) < 1e-6 and abs(row["t"] - 0.2) < 1e-6 and abs(row["l"] - 0.3) < 1e-6

