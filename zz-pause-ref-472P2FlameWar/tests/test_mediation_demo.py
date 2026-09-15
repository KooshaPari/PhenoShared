from __future__ import annotations
import json
import os

import importlib


def test_mediation_demo_runs_on_10_examples(tmp_path):
    # Run the demo (uses 10 built-in examples) with minimal verbosity
    demo = importlib.import_module("demo_mediation")
    # Ensure we run in repo root so the output file path is predictable
    demo.run_demo(example_ids=None, verbose=False)

    out_path = os.path.join(os.getcwd(), "demo_mediation_results.json")
    assert os.path.exists(out_path), "demo output file was not created"

    with open(out_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Top-level structure checks
    assert isinstance(data, dict)
    assert "total_examples" in data and isinstance(data["total_examples"], int)
    assert "successful" in data and isinstance(data["successful"], int)
    assert "results" in data and isinstance(data["results"], list)

    # Expect exactly 10 examples as defined in the demo
    assert data["total_examples"] == 10
    assert len(data["results"]) == 10

    # Basic per-result validation
    for item in data["results"]:
        assert "thread_id" in item and isinstance(item["thread_id"], str)
        # Either successful or contains an error string
        if "error" in item:
            assert isinstance(item["error"], str)
            continue
        assert "detection_score" in item
        assert 0.0 <= float(item["detection_score"]) <= 1.0
        assert "conflict_type" in item and isinstance(item["conflict_type"], str)
        assert "severity" in item and 0.0 <= float(item["severity"]) <= 1.0
        assert "primary_strategy" in item and isinstance(item["primary_strategy"], str)
        assert "message_count" in item and isinstance(item["message_count"], int)
        assert "confidence" in item and 0.0 <= float(item["confidence"]) <= 1.0

