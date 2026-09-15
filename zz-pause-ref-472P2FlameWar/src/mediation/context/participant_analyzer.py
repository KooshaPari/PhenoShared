"""Analyze participants in a thread for targeted mediation."""
from __future__ import annotations

from typing import Dict, Any, List
from collections import defaultdict


def extract_participants(comments: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Extract participant information from comments.
    
    Returns:
        Dict with participant stats: message_count, toxic_count, attack_targets, etc.
    """
    participants = defaultdict(lambda: {
        "message_count": 0,
        "messages": [],
        "toxic_messages": [],
        "attacked_by": set(),
        "attacks_toward": set()
    })
    
    # Simple heuristic: look for common patterns in usernames/speakers
    # In real data, comments might have 'author' or 'user' field
    for i, comment in enumerate(comments):
        # Try to extract participant identifier
        text = comment.get("text", "")
        author = comment.get("author") or comment.get("user") or f"User{i % 2}"  # Fallback to alternating
        
        participants[author]["message_count"] += 1
        participants[author]["messages"].append(text)
        
        # Simple toxicity detection (basic keywords)
        toxic_keywords = ["idiot", "stupid", "moron", "dumb", "trash", "garbage", "screw you"]
        if any(kw in text.lower() for kw in toxic_keywords):
            participants[author]["toxic_messages"].append(text)
    
    # Convert sets to lists for JSON serialization
    result = {}
    for author, stats in participants.items():
        result[author] = {
            "message_count": stats["message_count"],
            "toxic_count": len(stats["toxic_messages"]),
            "messages": stats["messages"],
        }
    
    return result


def analyze_participants(thread: Dict[str, Any]) -> Dict[str, Any]:
    """
    Analyze participants for mediation targeting.
    
    Returns:
        participant_stats: Stats per participant
        main_actors: Primary participants (most active)
        aggressors: Participants with toxic messages
        targets: Participants being attacked
    """
    comments = thread.get("comments", [])
    
    if not comments:
        return {
            "participant_stats": {},
            "main_actors": [],
            "aggressors": [],
            "total_participants": 0
        }
    
    stats = extract_participants(comments)
    
    # Identify main actors (top 3 by message count)
    sorted_by_messages = sorted(stats.items(), key=lambda x: x[1]["message_count"], reverse=True)
    main_actors = [author for author, _ in sorted_by_messages[:3]]
    
    # Identify aggressors (those with toxic messages)
    aggressors = [
        author for author, s in stats.items()
        if s["toxic_count"] > 0
    ]
    
    return {
        "participant_stats": stats,
        "main_actors": main_actors,
        "aggressors": aggressors,
        "total_participants": len(stats)
    }
