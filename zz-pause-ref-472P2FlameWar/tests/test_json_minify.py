from __future__ import annotations

import json

from src.utils.json_minify import (
    minify_json,
    prettify_json,
    minify_for_prompt,
    extract_and_prettify_json,
    minify_thread_for_llm,
    estimate_token_savings,
)


def test_minify_json_from_dict():
    """Test minifying a dictionary to compact JSON."""
    data = {"key": "value", "number": 42, "nested": {"a": 1}}
    result = minify_json(data)
    
    assert result == '{"key":"value","number":42,"nested":{"a":1}}'
    # Verify no unnecessary whitespace
    assert "  " not in result
    assert "\n" not in result


def test_minify_json_from_string():
    """Test minifying an already-stringified JSON."""
    data = '{"key": "value", "number": 42}'
    result = minify_json(data)
    
    assert result == '{"key":"value","number":42}'
    assert json.loads(result) == {"key": "value", "number": 42}


def test_minify_json_unicode():
    """Test minifying JSON with unicode characters."""
    data = {"message": "Hello 世界", "emoji": "🔥"}
    result = minify_json(data)
    
    assert "世界" in result
    assert "🔥" in result
    parsed = json.loads(result)
    assert parsed["message"] == "Hello 世界"


def test_prettify_json_from_dict():
    """Test prettifying a dictionary."""
    data = {"key": "value", "nested": {"a": 1}}
    result = prettify_json(data)
    
    assert "\n" in result
    assert "  " in result  # Should have indentation
    parsed = json.loads(result)
    assert parsed == data


def test_prettify_json_from_minified_string():
    """Test prettifying a minified JSON string."""
    minified = '{"key":"value","nested":{"a":1}}'
    result = prettify_json(minified)
    
    assert "\n" in result
    assert "  " in result
    assert json.loads(result) == {"key": "value", "nested": {"a": 1}}


def test_prettify_json_custom_indent():
    """Test prettifying with custom indentation."""
    data = {"key": "value"}
    result = prettify_json(data, indent=4)
    
    assert "    " in result  # 4 spaces
    assert json.loads(result) == data


def test_prettify_json_invalid_json():
    """Test prettifying invalid JSON returns original."""
    invalid = "not json at all"
    result = prettify_json(invalid)
    
    assert result == invalid


def test_minify_for_prompt_basic():
    """Test minifying a prompt without JSON data."""
    prompt = "Analyze this:   \n\n  Thread data  \n\n  More info"
    result = minify_for_prompt(prompt)
    
    assert result == "Analyze this:\nThread data\nMore info"
    assert "  " not in result
    assert "\n\n" not in result


def test_minify_for_prompt_with_json():
    """Test minifying a prompt with embedded JSON data."""
    prompt = "Analyze this thread:"
    json_data = {"id": "thread-123", "comments": [{"text": "Hello"}]}
    result = minify_for_prompt(prompt, json_data)
    
    assert "Analyze this thread:" in result
    assert '{"id":"thread-123"' in result
    assert "\n" in result  # Should have newline between prompt and JSON


def test_minify_for_prompt_removes_excess_spaces():
    """Test that prompt minification removes excess spaces."""
    prompt = "This  has    many     spaces"
    result = minify_for_prompt(prompt)
    
    assert result == "This has many spaces"


def test_extract_and_prettify_json_pure_json():
    """Test extracting JSON from a pure JSON response."""
    response = '{"result":"ok","score":0.85}'
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed == {"result": "ok", "score": 0.85}
    assert "\n" in pretty
    assert "  " in pretty


def test_extract_and_prettify_json_markdown_block():
    """Test extracting JSON from markdown code block."""
    response = """Here's the result:
```json
{"result":"ok","score":0.85}
```
"""
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed == {"result": "ok", "score": 0.85}
    assert "\n" in pretty


def test_extract_and_prettify_json_no_language_marker():
    """Test extracting JSON from code block without 'json' marker."""
    response = '```\n{"result":"ok"}\n```'
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed == {"result": "ok"}


def test_extract_and_prettify_json_embedded():
    """Test extracting JSON embedded in explanatory text."""
    response = 'The analysis shows {"result":"positive","confidence":0.9} which is good.'
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed == {"result": "positive", "confidence": 0.9}


def test_extract_and_prettify_json_no_json():
    """Test handling response with no JSON."""
    response = "This is just plain text with no JSON."
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed is None
    assert pretty == response


def test_minify_thread_for_llm_basic():
    """Test minifying thread data for LLM consumption."""
    thread = {
        "id": "thread-123",
        "community": "r/test",
        "created_at": "2024-01-01T00:00:00Z",  # Should be removed
        "comments": [
            {
                "id": "c1",
                "author": "user1",
                "text": "First comment",
                "created_at": "2024-01-01T00:00:00Z",  # Should be removed
            },
            {
                "id": "c2",
                "author": "user2",
                "text": "Second comment",
                "score": 10,  # Should be removed
            }
        ]
    }
    
    result = minify_thread_for_llm(thread)
    parsed = json.loads(result)
    
    assert parsed["id"] == "thread-123"
    assert parsed["community"] == "r/test"
    assert len(parsed["comments"]) == 2
    assert parsed["comments"][0]["author"] == "user1"
    assert parsed["comments"][0]["text"] == "First comment"
    assert "created_at" not in result
    assert "score" not in result


def test_minify_thread_for_llm_max_comments():
    """Test limiting number of comments in minified thread."""
    thread = {
        "id": "thread-123",
        "comments": [
            {"author": f"user{i}", "text": f"Comment {i}"} 
            for i in range(10)
        ]
    }
    
    result = minify_thread_for_llm(thread, max_comments=3)
    parsed = json.loads(result)
    
    assert len(parsed["comments"]) == 3
    assert parsed["comments"][0]["text"] == "Comment 0"
    assert parsed["comments"][2]["text"] == "Comment 2"


def test_minify_thread_for_llm_minimal():
    """Test minifying thread with minimal data."""
    thread = {
        "id": "thread-123",
        "comments": [
            {"text": "Only text"}
        ]
    }
    
    result = minify_thread_for_llm(thread)
    parsed = json.loads(result)
    
    assert parsed["id"] == "thread-123"
    assert parsed["comments"][0]["author"] == "anon"  # Default author
    assert parsed["comments"][0]["text"] == "Only text"


def test_estimate_token_savings_basic():
    """Test estimating token savings from minification."""
    original = '{\n  "key": "value",\n  "number": 42\n}'
    minified = '{"key":"value","number":42}'
    
    savings = estimate_token_savings(original, minified)
    
    assert savings["original_chars"] > savings["minified_chars"]
    assert savings["char_savings"] > 0
    assert savings["estimated_token_savings"] > 0
    assert savings["savings_percentage"] > 0


def test_estimate_token_savings_no_savings():
    """Test token savings estimation when strings are identical."""
    text = '{"key":"value"}'
    
    savings = estimate_token_savings(text, text)
    
    assert savings["char_savings"] == 0
    assert savings["estimated_token_savings"] == 0
    assert savings["savings_percentage"] == 0


def test_estimate_token_savings_metrics():
    """Test that all expected metrics are returned."""
    original = "A" * 100
    minified = "A" * 50
    
    savings = estimate_token_savings(original, minified)
    
    assert "original_chars" in savings
    assert "minified_chars" in savings
    assert "char_savings" in savings
    assert "estimated_original_tokens" in savings
    assert "estimated_minified_tokens" in savings
    assert "estimated_token_savings" in savings
    assert "savings_percentage" in savings


def test_roundtrip_minify_prettify():
    """Test that minify -> prettify -> minify preserves data."""
    original_data = {
        "thread_id": "abc-123",
        "comments": [
            {"author": "user1", "text": "Hello"},
            {"author": "user2", "text": "World"}
        ],
        "metadata": {
            "score": 42,
            "flags": ["important", "reviewed"]
        }
    }
    
    minified = minify_json(original_data)
    prettified = prettify_json(minified)
    re_minified = minify_json(prettified)
    
    assert json.loads(minified) == original_data
    assert json.loads(prettified) == original_data
    assert json.loads(re_minified) == original_data
    assert minified == re_minified  # Should be identical after roundtrip


def test_minify_json_preserves_arrays():
    """Test that arrays are properly minified."""
    data = {"items": [1, 2, 3, 4, 5], "names": ["a", "b", "c"]}
    result = minify_json(data)
    
    assert result == '{"items":[1,2,3,4,5],"names":["a","b","c"]}'
    assert json.loads(result) == data


def test_extract_and_prettify_multiple_json_blocks():
    """Test extracting first valid JSON when multiple blocks present."""
    response = """
First block: ```{"invalid": }```
Second block: ```{"valid": "json"}```
"""
    pretty, parsed = extract_and_prettify_json(response)
    
    assert parsed == {"valid": "json"}
