from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
from src.config.config_settings import config_settings as settings


def test_heuristic_identity_mode():
    # In heuristic mode, detect should return the heuristic result as-is
    prev = settings.detector_mode
    try:
        settings.detector_mode = "heuristic"
        orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
        thread = {"id": "t1", "community": "test", "comments": [
            {"id": "c1", "text": "A: hello"},
            {"id": "c2", "text": "B: you're an idiot"},
        ]}
        out = orch.detect(thread)
        # Heuristic returns a dict with 'score' and 'signals'
        assert isinstance(out, dict)
        assert "score" in out and "signals" in out
    finally:
        settings.detector_mode = prev


def test_heuristic_cap_in_ensemble(monkeypatch):
    # Force LLM and toxicity scores to 0 to check the heuristic cap max()
    prev_mode = settings.detector_mode
    prev_w = (settings.detector_w_llm, settings.detector_w_heur, settings.detector_w_tox, settings.detector_threshold)
    try:
        settings.detector_mode = "llm_if_available"
        settings.detector_w_llm = 0.0
        settings.detector_w_heur = 0.0
        settings.detector_w_tox = 0.0
        settings.detector_threshold = 0.99  # high threshold so classification mostly false

        from src.pipeline import orchestrator as orch_mod
        # Stub LLM and toxicity
        monkeypatch.setattr(orch_mod, "detect_thread_llm", lambda thread: {"score": 0.0})
        monkeypatch.setattr(orch_mod, "score_thread_toxicity", lambda thread: {"score": 0.0})

        orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
        thread = {"id": "t2", "community": "test", "comments": [
            {"id": "c1", "text": "A: you're clueless"},
            {"id": "c2", "text": "B: you're an idiot"},
        ]}
        # Get heuristic score directly
        from src.detection.heuristics import detect_thread as detect_h
        h = detect_h(thread)
        out = orch.detect(thread)
        assert out["score"] >= h["score"]
    finally:
        settings.detector_mode = prev_mode
        (settings.detector_w_llm, settings.detector_w_heur, settings.detector_w_tox, settings.detector_threshold) = prev_w

