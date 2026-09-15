"""Tests for LLM debug info and metrics integration."""


from src.detection import llm_detector
# OpenAI client removed


def test_build_messages_ends_with_user():
    """Ensure conversation always ends with user message for LLM."""
    msgs = llm_detector._build_messages(
        comments=[
            {"text": "hello"},
            {"text": "how are you"},
            {"text": "fine thanks"},
        ]
    )
    # Should end with a "Task: classify" message
    assert msgs[-1]["role"] == "user"
    assert "Task: classify" in msgs[-1]["content"]


def test_detect_thread_llm_debug_includes_raw_content(monkeypatch):
    """When include_debug=True, raw LLM response is included under debug."""
    class DummyClient:
        def available(self) -> bool:
            return True

        def send(self, messages, model, **kwargs):
            return {
                "id": "cmpl-123",
                "choices": [
                    {
                        "message": {
                            "content": '{"is_flame_war": true, "score": 0.8, "signals": {}}',
                        },
                        "finish_reason": "stop",
                    }
                ],
                "usage": {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15},
            }

    # OpenAI client removed
    result = llm_detector.detect_thread_llm(
        {"comments": [{"text": "A: rude"}]},
        include_debug=True,
        _client=DummyClient(),
    )
    assert result["is_flame_war"] is True
    assert "debug" in result
    dbg = result["debug"]
    assert dbg["model"] == "gpt-5-medium"
    assert dbg["provider"] == "cerebras"
    assert dbg["finish_reason"] == "stop"
    assert dbg["messages_len"] >= 2


# OpenAI client tests removed
