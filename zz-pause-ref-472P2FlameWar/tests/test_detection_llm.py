import json


from src.detection import llm_detector


def test_build_messages_limits_to_latest_ten():
    comments = [{"text": f"comment {i}"} for i in range(12)]
    thread = {"comments": comments}

    messages = llm_detector.build_messages(thread)

    assert messages[0]["role"] == "system"
    assert "Return a strict JSON object" in messages[0]["content"]
    assert messages[1]["role"] == "user"
    assert messages[1]["content"].count("\n- ") == 10
    assert "comment 11" not in messages[1]["content"]


def test_detect_thread_llm_parses_json(monkeypatch):
    captured = {}

    def mock_send_with_fallback(messages, **params):
        captured["messages"] = messages
        captured["json"] = params.get("json")
        response = {
            "content": json.dumps({
                "is_flame_war": True,
                "score": 0.82,
                "signals": {"source": "openai"},
            })
        }
        meta = {"provider": "openai", "model": "gpt-5-medium"}
        return response, meta

    monkeypatch.setattr(llm_detector, "send_with_fallback", mock_send_with_fallback)

    thread = {"comments": [{"text": "You are kind of rude"}]}
    result = llm_detector.detect_thread_llm(thread)

    assert result == {
        "is_flame_war": True,
        "score": 0.82,
        "signals": {"source": "openai"},
    }
    assert captured["json"] is True


def test_detect_thread_llm_handles_non_json(monkeypatch):
    def mock_send_with_fallback(messages, **params):
        response = {"content": "not-json"}
        meta = {"provider": "openai", "model": "gpt-5-medium"}
        return response, meta

    monkeypatch.setattr(llm_detector, "send_with_fallback", mock_send_with_fallback)

    result = llm_detector.detect_thread_llm({"comments": []})

    assert result["is_flame_war"] is False
    assert result["score"] == 0.0
    assert result["signals"]["raw"] == "not-json"


def test_detect_thread_llm_handles_provider_unavailable(monkeypatch):
    def mock_send_with_fallback(messages, **params):
        raise RuntimeError("No LLM provider available")

    monkeypatch.setattr(llm_detector, "send_with_fallback", mock_send_with_fallback)

    result = llm_detector.detect_thread_llm({"comments": []})

    # Function returns graceful fallback instead of raising
    assert result["is_flame_war"] is False
    assert result["score"] == 0.0
    assert "raw" in result["signals"]

