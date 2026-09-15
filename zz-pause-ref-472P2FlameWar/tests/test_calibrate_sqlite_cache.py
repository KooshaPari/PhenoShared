from scripts.calibrate_detector import run

def test_calibrate_run_with_sqlite_cache(tmp_path):
    data_path = "scripts/data/calibration_sample.jsonl"
    db = tmp_path/"cache.db"
    out = run(data_path, mode="sample", folds=3, weight_step=0.5, include_llm=False, cache_sqlite=str(db))
    assert out is not None
    # warm run should reuse cache and still succeed
    out2 = run(data_path, mode="sample", folds=3, weight_step=0.5, include_llm=False, cache_sqlite=str(db))
    assert out2 is not None

