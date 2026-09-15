from scripts.calibrate_detector import run


def test_calibrate_run_no_llm_small_sample(tmp_path):
    # Use the bundled sample data
    data_path = "scripts/data/calibration_sample.jsonl"
    out = run(data_path, mode="sample", folds=3, weight_step=0.5, include_llm=False, cache_path=str(tmp_path/"cache.json"), out_path=str(tmp_path/"out.json"))
    assert out is not None
    assert out["n"] > 0
    assert "best_weights" in out and "best_threshold" in out

