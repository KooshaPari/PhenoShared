from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig


def test_ensemble_guardrail_trips_when_llm_zero(monkeypatch):
    cfg = PipelineConfig()  # DETECTOR_MODE default llm_if_available
    orch = PipelineOrchestrator(cfg)

    # Heuristic says borderline flame
    monkeypatch.setattr(
        "src.pipeline.orchestrator.detect_heuristic",
        lambda thread: {"is_flame_war": True, "score": 0.55, "signals": {"mode": "heuristic"}},
    )

    # LLM returns a zero score
    monkeypatch.setattr(
        "src.pipeline.orchestrator.detect_thread_llm",
        lambda thread: {"is_flame_war": False, "score": 0.0, "signals": {"mode": "llm"}},
    )

    # Toxicity moderate
    monkeypatch.setattr(
        "src.pipeline.orchestrator.score_thread_toxicity",
        lambda thread: {"score": 0.4, "signals": {}},
    )

    result = orch.detect({"comments": [{"text": "B: you're an idiot"}]})
    assert result["is_flame_war"] is True, result

