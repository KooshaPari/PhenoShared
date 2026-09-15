from __future__ import annotations

import json
import re
from typing import Any, Dict, Union

from json_minify import json_minify


def minify_json(data: Union[Dict[str, Any], str]) -> str:
    """
    Minify JSON data to reduce token count for LLM calls.
    
    Removes unnecessary whitespace, shortens keys where safe, and compacts structure.
    """
    if isinstance(data, str):
        try:
            minified = json_minify(data)
        except Exception:
            return re.sub(r"\s+", " ", data).strip()
        try:
            return json.dumps(json.loads(minified), separators=(",", ":"), ensure_ascii=False)
        except json.JSONDecodeError:
            return minified

    return json.dumps(data, separators=(",", ":"), ensure_ascii=False)


def prettify_json(data: Union[Dict[str, Any], str], indent: int = 2) -> str:
    """
    Prettify JSON data for human readability.
    
    Args:
        data: Dictionary or JSON string to prettify
        indent: Number of spaces for indentation (default: 2)
        
    Returns:
        Pretty-printed JSON string
        
    Example:
        >>> prettify_json('{"a":"b"}')
        '{\\n  "a": "b"\\n}'
    """
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            return data  # Return as-is if not valid JSON
    
    return json.dumps(data, indent=indent, ensure_ascii=False)


def minify_for_prompt(prompt: str, json_data: Union[Dict[str, Any], str, None] = None) -> str:
    """
    Minify a prompt string and embedded JSON data for LLM token optimization.
    
    - Reduces multiple spaces to single spaces
    - Removes leading/trailing whitespace from lines
    - Minifies embedded JSON blocks
    - Preserves important structure and readability
    
    Args:
        prompt: The prompt text to minify
        json_data: Optional JSON data to include (will be minified)
        
    Returns:
        Minified prompt string
        
    Example:
        >>> minify_for_prompt("Analyze this:   \\n\\n  Thread data", {"id": "123"})
        'Analyze this:\\nThread data\\n{"id":"123"}'
    """
    # Remove excess whitespace while preserving single newlines for structure
    lines = [line.strip() for line in prompt.splitlines() if line.strip()]
    minified_prompt = '\n'.join(lines)
    
    # Compact multiple spaces within lines
    minified_prompt = re.sub(r' {2,}', ' ', minified_prompt)
    
    # Add minified JSON if provided
    if json_data is not None:
        json_str = minify_json(json_data)
        minified_prompt = f"{minified_prompt}\n{json_str}"
    
    return minified_prompt


def extract_and_prettify_json(response: str) -> tuple[str, Dict[str, Any] | None]:
    """
    Extract JSON from LLM response and prettify it for human consumption.
    
    Handles various response formats:
    - Pure JSON responses
    - JSON wrapped in markdown code blocks
    - JSON with explanatory text
    
    Args:
        response: LLM response string that may contain JSON
        
    Returns:
        Tuple of (prettified_json_string, parsed_dict_or_none)
        
    Example:
        >>> extract_and_prettify_json('{"result":"ok"}')
        ('{\\n  "result": "ok"\\n}', {'result': 'ok'})
    """
    # Try to parse the entire response as JSON first
    try:
        parsed = json.loads(response)
        return prettify_json(parsed), parsed
    except json.JSONDecodeError:
        pass
    
    # Look for JSON in markdown code blocks
    json_block_pattern = r'```(?:json)?\s*\n?(.*?)\n?```'
    matches = re.findall(json_block_pattern, response, re.DOTALL)
    
    if matches:
        for match in matches:
            try:
                parsed = json.loads(match)
                return prettify_json(parsed), parsed
            except json.JSONDecodeError:
                continue
    
    # Try to find JSON object anywhere in the response
    # Look for patterns like {...} or [...]
    json_pattern = r'(\{[^{}]*\}|\[[^\[\]]*\])'
    matches = re.finditer(json_pattern, response, re.DOTALL)
    
    for match in matches:
        try:
            parsed = json.loads(match.group(1))
            return prettify_json(parsed), parsed
        except json.JSONDecodeError:
            continue
    
    # No valid JSON found, return original response
    return response, None


def minify_thread_for_llm(thread: Dict[str, Any], max_comments: int | None = None) -> str:
    """
    Minify thread data specifically for LLM consumption.
    
    Optimizations:
    - Removes unnecessary fields (timestamps, metadata)
    - Shortens field names where unambiguous
    - Limits comment count if specified
    - Compacts whitespace
    
    Args:
        thread: Thread dictionary with comments
        max_comments: Maximum number of comments to include (default: all)
        
    Returns:
        Minified JSON string representation of thread
    """
    # Create a stripped-down version of the thread
    minified = {
        "id": thread.get("id", "unknown"),
        "comments": []
    }
    
    comments = thread.get("comments", [])
    if max_comments is not None:
        comments = comments[:max_comments]
    
    for comment in comments:
        # Only include essential fields
        minified_comment = {
            "author": comment.get("author", "anon"),
            "text": comment.get("text", "")
        }
        # Include comment ID if present (useful for references)
        if "id" in comment:
            minified_comment["id"] = comment["id"]
        minified["comments"].append(minified_comment)
    
    # Add community if present
    if "community" in thread:
        minified["community"] = thread["community"]
    
    return minify_json(minified)


def estimate_token_savings(original: str, minified: str) -> Dict[str, Any]:
    """
    Estimate token savings from minification.
    
    Uses rough heuristic: ~4 characters per token on average.
    
    Args:
        original: Original string
        minified: Minified string
        
    Returns:
        Dictionary with savings metrics
    """
    orig_chars = len(original)
    min_chars = len(minified)
    char_savings = orig_chars - min_chars
    
    # Rough token estimate (varies by tokenizer)
    orig_tokens_est = orig_chars / 4
    min_tokens_est = min_chars / 4
    token_savings_est = orig_tokens_est - min_tokens_est
    
    savings_pct = (char_savings / orig_chars * 100) if orig_chars > 0 else 0
    
    return {
        "original_chars": orig_chars,
        "minified_chars": min_chars,
        "char_savings": char_savings,
        "estimated_original_tokens": int(orig_tokens_est),
        "estimated_minified_tokens": int(min_tokens_est),
        "estimated_token_savings": int(token_savings_est),
        "savings_percentage": round(savings_pct, 1)
    }
