import pytest

from src.detection.heuristics import score_text, detect_thread


def test_score_text_counts_toxic_tokens():
    text = "You idiot and stupid"
    score = score_text(text)
    assert score == pytest.approx(1.0)


def test_score_text_detects_multiword_phrases():
    text = "Please just shut up now"
    score = score_text(text)
    assert score == pytest.approx(1 / 3)


def test_detect_thread_flags_high_toxicity_thread():
    thread = {
        "id": "thread-1",
        "comments": [
            {"id": "c1", "text": "idiot idiot idiot"},
            {"id": "c2", "text": "Let's try to keep it civil"},
            {"id": "c3", "text": "Agreed."},
        ],
    }
    result = detect_thread(thread)
    assert result["is_flame_war"] is True
    assert result["score"] >= 0.8
    assert result["signals"]["max_comment"] == pytest.approx(1.0)
    assert result["signals"]["targeted_comments"] >= 1


def test_detect_thread_handles_neutral_threads():
    thread = {
        "id": "thread-2",
        "comments": [
            {"id": "c1", "text": "Hello there"},
            {"id": "c2", "text": "How are you?"},
        ],
    }
    result = detect_thread(thread)
    assert result["is_flame_war"] is False
    assert result["score"] == pytest.approx(0.0)
    assert result["signals"]["len_factor"] == pytest.approx(0.0)
    assert result["signals"]["targeted_comments"] == 0


def test_detect_thread_captures_direct_insults_back_and_forth():
    comments = [
        {"id": "c1", "text": "You're an idiot and your code is garbage."},
        {"id": "c2", "text": "At least my code runs, yours is a train wreck."},
        {"id": "c3", "text": "Keep dreaming, loser."},
        {"id": "c4", "text": "Enjoy breaking production again."},
    ]
    result = detect_thread({"id": "thread-3", "comments": comments})
    assert result["is_flame_war"] is True
    assert result["score"] >= 0.9
    assert result["signals"]["targeted_comments"] >= 3
    assert result["signals"]["targeted_pairs"] >= 2
