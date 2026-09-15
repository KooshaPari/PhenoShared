"""Pattern detection for conflict analysis."""
from __future__ import annotations

from typing import Dict, Any, List


def detect_patterns(thread: Dict[str, Any], participant_stats: Dict[str, Any]) -> Dict[str, Any]:
    """
    Detect conflict patterns in a thread.

    Args:
        thread: Thread data with comments
        participant_stats: Stats from participant_analyzer

    Returns:
        Dict with pattern detection results:
        - personal_attacks: count of personal attacks
        - mutual_escalation: whether both parties escalate
        - topic_drift: whether discussion drifts off topic
        - strawman_arguments: count of strawman arguments
        - ad_hominem: count of ad hominem attacks
        - false_dichotomy: whether false dichotomies present
    """
    comments = thread.get("comments", [])

    if not comments:
        return {
            "personal_attacks": 0,
            "mutual_escalation": False,
            "topic_drift": False,
            "strawman_arguments": 0,
            "ad_hominem": 0,
            "false_dichotomy": False,
        }

    # Pattern detection using keyword heuristics
    personal_attack_keywords = [
        "idiot", "stupid", "moron", "dumb", "trash", "garbage",
        "you're wrong", "you don't understand", "clueless", "ignorant"
    ]

    strawman_keywords = [
        "so you're saying", "you claim that", "basically you think",
        "you believe", "you're suggesting"
    ]

    ad_hominem_keywords = [
        "you always", "you never", "typical", "like you",
        "people like you", "fanboy", "shill", "troll"
    ]

    false_dichotomy_keywords = [
        "either", "or", "only two", "must be", "has to be"
    ]

    # Count patterns
    personal_attacks = 0
    strawman_count = 0
    ad_hominem_count = 0
    false_dichotomy_present = False

    # Track sentiment over time for escalation detection
    sentiment_progression = []

    for comment in comments:
        text = (comment.get("text") or "").lower()

        # Count personal attacks
        if any(kw in text for kw in personal_attack_keywords):
            personal_attacks += 1
            sentiment_progression.append(-1)
        else:
            sentiment_progression.append(0)

        # Count strawman arguments
        if any(kw in text for kw in strawman_keywords):
            strawman_count += 1

        # Count ad hominem
        if any(kw in text for kw in ad_hominem_keywords):
            ad_hominem_count += 1

        # Detect false dichotomy
        if any(kw in text for kw in false_dichotomy_keywords):
            false_dichotomy_present = True

    # Detect mutual escalation
    # If multiple participants have toxic messages, it's mutual escalation
    aggressors = participant_stats.get("aggressors", [])
    mutual_escalation = len(aggressors) >= 2

    # Detect topic drift (simple heuristic: if later comments don't share words with first comment)
    topic_drift = False
    if len(comments) >= 5:
        first_text = (comments[0].get("text") or "").lower()
        last_text = (comments[-1].get("text") or "").lower()

        # Extract meaningful words (>3 chars)
        first_words = set(w for w in first_text.split() if len(w) > 3)
        last_words = set(w for w in last_text.split() if len(w) > 3)

        # If very little overlap, topic likely drifted
        if first_words and last_words:
            overlap = len(first_words & last_words) / min(len(first_words), len(last_words))
            topic_drift = overlap < 0.2

    return {
        "personal_attacks": personal_attacks,
        "mutual_escalation": mutual_escalation,
        "topic_drift": topic_drift,
        "strawman_arguments": strawman_count,
        "ad_hominem": ad_hominem_count,
        "false_dichotomy": false_dichotomy_present,
    }


def identify_escalation_points(comments: List[Dict[str, Any]]) -> List[int]:
    """
    Identify comment indices where escalation occurs.

    Args:
        comments: List of comment dicts

    Returns:
        List of comment indices (0-based) where escalation detected
    """
    escalation_keywords = [
        "idiot", "stupid", "moron", "shut up", "screw you",
        "fuck", "asshole", "jerk", "loser", "pathetic"
    ]

    escalation_points = []

    for i, comment in enumerate(comments):
        text = (comment.get("text") or "").lower()

        # Detect escalation via keywords
        if any(kw in text for kw in escalation_keywords):
            escalation_points.append(i)

        # Detect escalation via length increase + caps
        if i > 0:
            prev_text = comments[i-1].get("text") or ""
            curr_text = comment.get("text") or ""

            # If comment is much longer and has more caps, might be escalating
            if len(curr_text) > len(prev_text) * 1.5:
                caps_ratio = sum(1 for c in curr_text if c.isupper()) / max(1, len(curr_text))
                if caps_ratio > 0.3:
                    escalation_points.append(i)

    return escalation_points


def identify_trigger_event(comments: List[Dict[str, Any]]) -> str:
    """
    Identify the trigger event that started the conflict.

    Args:
        comments: List of comment dicts

    Returns:
        Description of trigger event
    """
    if not comments:
        return "No comments available"

    # Usually the first negative/toxic comment is the trigger
    toxic_keywords = [
        "wrong", "bad", "terrible", "awful", "stupid", "dumb",
        "idiot", "trash", "garbage", "sucks"
    ]

    for i, comment in enumerate(comments):
        text = (comment.get("text") or "").lower()

        if any(kw in text for kw in toxic_keywords):
            # Found first toxic comment
            preview = text[:60] + "..." if len(text) > 60 else text
            return f"comment #{i+1}: {preview}"

    # No obvious trigger, return first comment
    first_text = comments[0].get("text") or ""
    preview = first_text[:60] + "..." if len(first_text) > 60 else first_text
    return f"comment #1: {preview}"
