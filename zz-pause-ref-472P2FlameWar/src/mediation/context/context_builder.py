"""Context builder: Aggregate context for mediation."""
from __future__ import annotations

from typing import Dict, Any, Optional
import logging

from .participant_analyzer import analyze_participants
from .community_norms import extract_community_norms

logger = logging.getLogger(__name__)


def build_context(
    thread: Dict[str, Any],
    diagnosis: Optional[Dict[str, Any]] = None,
    include_history: bool = True
) -> Dict[str, Any]:
    """
    Build comprehensive context for mediation.

    Aggregates:
    - Participant analysis (message counts, toxic patterns)
    - Community norms (values, guidelines, tone)
    - Topic information
    - Historical context (if available)

    Args:
        thread: Thread data
        diagnosis: Optional conflict diagnosis
        include_history: Whether to include participant history

    Returns:
        {
            "participants": {...},  # Participant analysis
            "community_norms": {...},  # Community norms
            "topic": {...},  # Topic information
            "history": {...} or None,  # Historical context if available
            "metadata": {...}  # Additional metadata
        }
    """
    # Analyze participants
    participants = analyze_participants(thread)

    # Extract community norms
    community_norms = extract_community_norms(thread)

    # Extract topic information
    topic = _extract_topic(thread)

    # Mock history (in production, would query participant history database)
    history = None
    if include_history:
        history = _get_participant_history(participants.get("main_actors", []))

    # Build metadata
    comments = thread.get("comments", [])
    metadata = {
        "thread_id": thread.get("id", "unknown"),
        "community": thread.get("community", "unknown"),
        "comment_count": len(comments),
        "participant_count": participants.get("total_participants", 0),
        "has_diagnosis": diagnosis is not None,
    }

    context = {
        "participants": participants,
        "community_norms": community_norms,
        "topic": topic,
        "history": history,
        "metadata": metadata,
    }

    logger.debug(
        "Built context for thread %s: %d participants, %d comments",
        metadata["thread_id"],
        metadata["participant_count"],
        metadata["comment_count"]
    )

    return context


def _extract_topic(thread: Dict[str, Any]) -> Dict[str, Any]:
    """
    Extract topic information from thread.

    In production, this could use:
    - Title/subject line
    - NLP topic modeling
    - Category/tags
    - LLM analysis

    Args:
        thread: Thread data

    Returns:
        Topic information dict
    """
    comments = thread.get("comments", [])

    # Get first comment as initial topic
    initial_topic = ""
    if comments:
        initial_topic = comments[0].get("text", "")[:100]

    # Simple keyword extraction (in production, would use better NLP)
    keywords = _extract_keywords(comments)

    return {
        "initial_topic": initial_topic,
        "keywords": keywords,
        "category": thread.get("category", "general"),
    }


def _extract_keywords(comments: list) -> list:
    """
    Extract keywords from comments.

    Simple implementation - in production would use proper NLP.

    Args:
        comments: List of comments

    Returns:
        List of keywords
    """
    # Combine all text
    all_text = " ".join(
        c.get("text", "").lower()
        for c in comments
    )

    # Simple word frequency (exclude common words)
    stop_words = {
        "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
        "of", "is", "are", "was", "were", "be", "been", "being", "have", "has",
        "had", "do", "does", "did", "will", "would", "could", "should", "may",
        "might", "this", "that", "these", "those", "i", "you", "he", "she",
        "it", "we", "they", "what", "which", "who", "when", "where", "why",
        "how", "not", "no", "yes", "can", "cannot", "just", "dont", "im"
    }

    words = all_text.split()
    word_freq = {}

    for word in words:
        # Clean word
        word = word.strip(".,!?;:\"'()[]{}").lower()

        # Skip short words and stop words
        if len(word) < 4 or word in stop_words:
            continue

        word_freq[word] = word_freq.get(word, 0) + 1

    # Get top keywords
    sorted_words = sorted(word_freq.items(), key=lambda x: x[1], reverse=True)
    keywords = [word for word, freq in sorted_words[:10]]

    return keywords


def _get_participant_history(participants: list) -> Optional[Dict[str, Any]]:
    """
    Get participant history.

    In production, would query:
    - Previous flame wars
    - Moderation history
    - Reputation scores
    - Previous mediation attempts

    For now, returns mock data.

    Args:
        participants: List of participant IDs

    Returns:
        History data or None
    """
    if not participants:
        return None

    # Mock history - in production would query database
    return {
        "previous_conflicts": {
            participant: {
                "count": 0,  # Mock: no previous conflicts
                "resolved": 0,
                "escalated": 0,
            }
            for participant in participants
        },
        "reputation": {
            participant: {
                "score": 75,  # Mock neutral reputation
                "helpful_count": 10,
                "flag_count": 1,
            }
            for participant in participants
        },
        "note": "Mock history data - in production would query actual databases"
    }


def format_context_for_prompt(context: Dict[str, Any]) -> str:
    """
    Format context for inclusion in LLM prompts.

    Args:
        context: Context dict from build_context

    Returns:
        Formatted string for prompt
    """
    parts = []

    # Participants
    participants = context.get("participants", {})
    if participants.get("total_participants", 0) > 0:
        parts.append(f"Participants: {participants['total_participants']}")

        main_actors = participants.get("main_actors", [])
        if main_actors:
            parts.append(f"Main actors: {', '.join(main_actors[:3])}")

        aggressors = participants.get("aggressors", [])
        if aggressors:
            parts.append(f"Participants with toxic messages: {', '.join(aggressors)}")

    # Community norms
    norms = context.get("community_norms", {})
    if norms:
        values = norms.get("values", [])
        if values:
            parts.append(f"Community values: {', '.join(values)}")

    # Topic
    topic = context.get("topic", {})
    keywords = topic.get("keywords", [])
    if keywords:
        parts.append(f"Key topics: {', '.join(keywords[:5])}")

    # Metadata
    metadata = context.get("metadata", {})
    parts.append(f"Comments: {metadata.get('comment_count', 0)}")

    return "\n".join(parts)
