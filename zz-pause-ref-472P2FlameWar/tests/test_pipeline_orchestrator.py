from src.pipeline.orchestrator import PipelineConfig, PipelineOrchestrator


def test_sample_threads_limit():
    cfg = PipelineConfig(source="sample", limit=4)
    orch = PipelineOrchestrator(cfg)
    threads = orch.load_threads()
    assert len(threads) == 4
    assert all(t["id"].startswith("sample-thread-") for t in threads)


def test_load_threads_hf_uses_adapter(monkeypatch):
    sentinel = [{"id": "hf-1"}]

    def fake_get_threads(limit):
        assert limit == 1
        return sentinel

    monkeypatch.setattr("src.pipeline.orchestrator.get_threads_hf", fake_get_threads)

    cfg = PipelineConfig(source="hf", limit=1)
    orch = PipelineOrchestrator(cfg)
    assert orch.load_threads() is sentinel


def test_detect_prefers_llm_but_falls_back(monkeypatch):
    cfg = PipelineConfig()
    orch = PipelineOrchestrator(cfg)

    def fake_llm(thread):
        raise RuntimeError("llm down")

    fallback_result = {"is_flame_war": False, "score": 0.2, "signals": {"mode": "heuristic"}}

    monkeypatch.setattr("src.pipeline.orchestrator.detect_thread_llm", fake_llm)
    monkeypatch.setattr("src.pipeline.orchestrator.detect_heuristic", lambda thread: fallback_result)

    result = orch.detect({"comments": []})
    assert result is fallback_result


def test_detect_uses_heuristic_mode(monkeypatch):
    cfg = PipelineConfig()
    orch = PipelineOrchestrator(cfg)

    monkeypatch.setattr("src.pipeline.orchestrator.detect_thread_llm", lambda thread: (_ for _ in ()).throw(AssertionError("should not call llm")))
    expected = {"is_flame_war": True, "score": 0.7, "signals": {"mode": "heuristic"}}
    monkeypatch.setattr("src.pipeline.orchestrator.detect_heuristic", lambda thread: expected)
    monkeypatch.setattr("src.pipeline.orchestrator.settings", type("_S", (), {"detector_mode": "heuristic"})())

    result = orch.detect({"comments": []})
    assert result is expected


def test_run_pipeline_returns_results(monkeypatch):
    cfg = PipelineConfig(limit=2)
    orch = PipelineOrchestrator(cfg)

    threads = [
        {"id": "thread-1", "comments": [{"text": "be kind"}]},
        {"id": "thread-2", "comments": [{"text": "idiot"}]},
    ]

    monkeypatch.setattr(orch, "load_threads", lambda: threads)
    monkeypatch.setattr(orch, "detect", lambda thread: {"is_flame_war": False, "score": 0.1, "signals": {}})
    monkeypatch.setattr(orch, "classify_emotion", lambda thread: {"per_comment": [], "thread_stats": {}})
    monkeypatch.setattr(orch, "mediate", lambda thread, det: {"messages": [], "rationale": "stub"})
    monkeypatch.setattr(orch, "evaluate", lambda thread, med: {"scores": {}, "explanation": "stub"})

    result = orch.run()

    assert result["source"] == cfg.source
    assert result["count"] == 2
    assert len(result["results"]) == 2
    assert "duration_s" in result["metrics"]
