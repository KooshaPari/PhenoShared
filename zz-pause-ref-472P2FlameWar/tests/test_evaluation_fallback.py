from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig
from src.config.config_settings import config_settings as settings


def test_evaluation_falls_back_when_llm_fails(monkeypatch):
    prev = settings.MEDIATOR_MODE
    try:
        settings.MEDIATOR_MODE = "llm_if_available"  # type: ignore
        # Force evaluate_llm to raise
        import src.pipeline.orchestrator as orch_mod
        def boom(thread, mediation):
            raise RuntimeError("OpenAI unavailable")
        monkeypatch.setattr(orch_mod, "evaluate_llm", boom)

        orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
        thread = {"id": "x", "community": "t", "comments": [{"id": "c1", "text": "A: hello"}]}
        det = {"is_flame_war": False, "score": 0.1}
        med = orch.mediate(thread, det)
        evl = orch.evaluate(thread, med)
        assert "scores" in evl and isinstance(evl["scores"], dict)
        assert evl.get("explanation") == "heuristic"
    finally:
        settings.MEDIATOR_MODE = prev  # type: ignore

