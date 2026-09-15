"""Community norms extraction and analysis."""
from __future__ import annotations

from typing import Dict, Any


def extract_community_norms(thread: Dict[str, Any]) -> Dict[str, Any]:
    """
    Extract or infer community norms from thread context.

    In a production system, this would:
    - Query a database of community guidelines
    - Analyze historical moderation patterns
    - Use LLM to infer implicit norms

    For now, returns mock/inferred norms based on community identifier.

    Args:
        thread: Thread data with community identifier

    Returns:
        {
            "community_id": str,
            "values": [str],  # Core values
            "guidelines": [str],  # Specific guidelines
            "tone": str,  # Expected tone (formal, casual, technical, etc.)
            "conflict_tolerance": str  # low, medium, high
        }
    """
    community = thread.get("community", "unknown")

    # Mock norms based on common community types
    # In production, this would be retrieved from a database or API
    norms_db = {
        "r/programming": {
            "values": ["technical accuracy", "constructive feedback", "professionalism"],
            "guidelines": [
                "Focus on technical merit, not personal attacks",
                "Cite sources for technical claims",
                "Be respectful of different experience levels"
            ],
            "tone": "technical",
            "conflict_tolerance": "medium"
        },
        "r/politics": {
            "values": ["civil discourse", "good faith arguments", "factual accuracy"],
            "guidelines": [
                "Attack ideas, not people",
                "No personal insults or ad hominem",
                "Back up claims with sources"
            ],
            "tone": "formal",
            "conflict_tolerance": "low"
        },
        "r/gaming": {
            "values": ["passion for gaming", "community building", "inclusivity"],
            "guidelines": [
                "Respect different gaming preferences",
                "No gatekeeping or elitism",
                "Keep it fun and friendly"
            ],
            "tone": "casual",
            "conflict_tolerance": "medium"
        },
        "default": {
            "values": ["respect", "constructive dialogue", "mutual understanding"],
            "guidelines": [
                "Be respectful to other users",
                "Focus on ideas, not personal attacks",
                "Assume good faith"
            ],
            "tone": "neutral",
            "conflict_tolerance": "medium"
        }
    }

    # Get norms for this community or use default
    norms = norms_db.get(community, norms_db["default"])

    return {
        "community_id": community,
        **norms
    }


def format_norms_for_prompt(norms: Dict[str, Any]) -> str:
    """
    Format community norms for inclusion in LLM prompts.

    Args:
        norms: Community norms dict

    Returns:
        Formatted string for prompt
    """
    if not norms:
        return "No specific community norms available."

    parts = [f"Community: {norms.get('community_id', 'unknown')}"]

    values = norms.get("values", [])
    if values:
        parts.append(f"Core values: {', '.join(values)}")

    guidelines = norms.get("guidelines", [])
    if guidelines:
        parts.append("Guidelines:")
        for guideline in guidelines:
            parts.append(f"  - {guideline}")

    tone = norms.get("tone", "neutral")
    parts.append(f"Expected tone: {tone}")

    return "\n".join(parts)
