"""Tests for LLM-based mediation strategy."""
import json
from unittest.mock import patch


from src.mediation.strategies.llm_mediator import build_messages, mediate_llm, SYS, FEW_SHOTS


def test_build_messages_basic():
    """Test building messages with minimal thread data."""
    thread = {
        "comments": [
            {"text": "First comment"},
            {"text": "Second comment"}
        ]
    }
    detection = {
        "score": 0.8,
        "is_flame_war": True,
        "signals": {}
    }
    
    with patch("src.mediation.strategies.llm_mediator.analyze_participants") as mock_analyze:
        mock_analyze.return_value = {
            "total_participants": 2,
            "main_actors": ["user1", "user2"],
            "aggressors": []
        }
        
        messages = build_messages(thread, detection)
        
        # Check system message
        assert messages[0]["role"] == "system"
        assert messages[0]["content"] == SYS
        
        # Check few-shot examples are included
        for i, example in enumerate(FEW_SHOTS, start=1):
            assert messages[i] == example
        
        # Check final user message
        user_msg = messages[-1]
        assert user_msg["role"] == "user"
        assert "Flame war detected: True" in user_msg["content"]
        assert "Severity score: 0.80" in user_msg["content"]
        assert "Thread length: 2 comments" in user_msg["content"]
        assert "Main participants: user1, user2" in user_msg["content"]
        assert "First comment" in user_msg["content"]
        assert "Second comment" in user_msg["content"]


def test_build_messages_with_signals():
    """Test building messages with detection signals."""
    thread = {
        "comments": [{"text": "Comment"}]
    }
    detection = {
        "score": 0.5,
        "is_flame_war": True,
        "signals": {
            "personal_attacks": 2,
            "mutual_escalation": True,
            "hostility_trend": True
        }
    }
    
    with patch("src.mediation.strategies.llm_mediator.analyze_participants") as mock_analyze:
        mock_analyze.return_value = {
            "total_participants": 1,
            "main_actors": ["user1"],
            "aggressors": ["user1"]
        }
        
        messages = build_messages(thread, detection)
        user_msg = messages[-1]["content"]
        
        # Check signal inclusions
        assert "Personal attacks: 2" in user_msg
        assert "Pattern: Mutual escalation detected" in user_msg
        assert "Pattern: Increasing hostility over time" in user_msg
        assert "Participants with toxic messages: user1" in user_msg


def test_build_messages_with_aggressors():
    """Test building messages with aggressive participants."""
    thread = {
        "comments": [{"text": "Comment"}]
    }
    detection = {
        "score": 0.5,
        "is_flame_war": True,
        "signals": {}
    }
    
    with patch("src.mediation.strategies.llm_mediator.analyze_participants") as mock_analyze:
        mock_analyze.return_value = {
            "total_participants": 2,
            "main_actors": ["user1", "user2"],
            "aggressors": ["user1", "user2"]
        }
        
        messages = build_messages(thread, detection)
        user_msg = messages[-1]["content"]
        
        assert "Participants with toxic messages: user1, user2" in user_msg


def test_mediate_llm_success():
    """Test successful LLM mediation with valid response."""
    thread = {"comments": [{"text": "test"}]}
    detection = {"score": 0.5}
    
    mock_response = {
        "content": json.dumps({
            "messages": [{
                "text": "Let's focus on the issue",
                "style": "neutral",
                "reasoning": "Redirecting attention"
            }],
            "rationale": "De-escalation approach"
        })
    }
    
    with patch("src.mediation.strategies.llm_mediator.send_with_fallback") as mock_send:
        mock_send.return_value = (mock_response, {})
        
        result = mediate_llm(thread, detection)
        
        assert "messages" in result
        assert len(result["messages"]) == 1
        assert result["messages"][0]["text"] == "Let's focus on the issue"
        assert result["rationale"] == "De-escalation approach"


def test_mediate_llm_invalid_json():
    """Test LLM mediation with invalid JSON response."""
    thread = {"comments": [{"text": "test"}]}
    detection = {"score": 0.5}
    
    mock_response = {
        "content": "Invalid JSON response"
    }
    
    with patch("src.mediation.strategies.llm_mediator.send_with_fallback") as mock_send:
        mock_send.return_value = (mock_response, {})
        
        result = mediate_llm(thread, detection)
        
        assert result["messages"] == []
        assert result["rationale"] == "Invalid JSON response"


def test_mediate_llm_invalid_messages():
    """Test LLM mediation with invalid messages field."""
    thread = {"comments": [{"text": "test"}]}
    detection = {"score": 0.5}
    
    mock_response = {
        "content": json.dumps({
            "messages": "not a list",
            "rationale": "test"
        })
    }
    
    with patch("src.mediation.strategies.llm_mediator.send_with_fallback") as mock_send:
        mock_send.return_value = (mock_response, {})
        
        result = mediate_llm(thread, detection)
        
        assert result["messages"] == []
        assert result["rationale"] == "test"


def test_mediate_llm_empty_response():
    """Test LLM mediation with empty response."""
    thread = {"comments": [{"text": "test"}]}
    detection = {"score": 0.5}
    
    mock_response = {
        "content": None
    }
    
    with patch("src.mediation.strategies.llm_mediator.send_with_fallback") as mock_send:
        mock_send.return_value = (mock_response, {})
        
        result = mediate_llm(thread, detection)
        
        assert result["messages"] == []
        assert result["rationale"] == "{}"


def test_build_messages_empty_thread():
    """Test building messages with empty thread."""
    thread = {"comments": []}
    detection = {
        "score": 0.0,
        "is_flame_war": False,
        "signals": {}
    }
    
    with patch("src.mediation.strategies.llm_mediator.analyze_participants") as mock_analyze:
        mock_analyze.return_value = {
            "total_participants": 0,
            "main_actors": [],
            "aggressors": []
        }
        
        messages = build_messages(thread, detection)
        user_msg = messages[-1]["content"]
        
        assert "Thread length: 0 comments" in user_msg
        assert "Flame war detected: False" in user_msg
        assert "Severity score: 0.00" in user_msg


def test_build_messages_missing_text():
    """Test building messages with comments missing text field."""
    thread = {
        "comments": [
            {"id": 1},  # No text field
            {"text": "Valid comment"},
            {}  # Empty comment
        ]
    }
    detection = {
        "score": 0.5,
        "is_flame_war": True
    }
    
    with patch("src.mediation.strategies.llm_mediator.analyze_participants") as mock_analyze:
        mock_analyze.return_value = {
            "total_participants": 2,
            "main_actors": ["user1"],
            "aggressors": []
        }
        
        messages = build_messages(thread, detection)
        user_msg = messages[-1]["content"]
        
        assert "Thread length: 3 comments" in user_msg
        assert "Valid comment" in user_msg