"""Mediation prompt templates and formatting utilities."""

from __future__ import annotations

from typing import Dict, Any, Optional


JUDGMENT_SYSTEM_PROMPT = """You are an impartial mediator analyzing online conflicts.

Your task:
1. Identify the core disagreement between participants
2. Evaluate each participant's arguments objectively
3. Determine which position is more reasonable (if any)
4. Provide a fair verdict with clear rationale
5. List key issues that need resolution

Rules:
- Return ONLY a single JSON object, no markdown, no prose.
- Use exactly the keys shown below. Do not add extra keys or sections.
- If the conversation is long, summarize concisely but keep the schema.

Principles:
- Be objective and fact-based
- Consider logical consistency and evidence
- Recognize when both sides have valid points
- Avoid personal judgments about participants
- Focus on arguments, not character

Output JSON format:

{
    "core_disagreement": "Brief description of the main conflict",
    "side_a_analysis": {
        "position": "Summary of Side A's position",
        "strengths": ["List of valid points"],
        "weaknesses": ["List of logical issues"]
    },
    "side_b_analysis": {
        "position": "Summary of Side B's position", 
        "strengths": ["List of valid points"],
        "weaknesses": ["List of logical issues"]
    },
    "verdict": "side_a" | "side_b" | "both_valid" | "both_invalid",
    "rationale": "Detailed explanation of the verdict",
    "key_issues": ["List of issues that need resolution"],
    "recommended_action": "Suggested next steps"
}"""

STEERING_SYSTEM_PROMPT = """You are a skilled conflict mediator creating messages to de-escalate online tensions.

Your task:
1. Acknowledge emotions and concerns on both sides
2. Find common ground or shared values
3. Reframe the discussion constructively
4. Suggest specific de-escalation steps
5. Model respectful communication

Rules:
- Return ONLY a single JSON object, no markdown, no prose.
- Use exactly the keys shown below. Do not add extra keys or sections.
- If the conversation is long, summarize concisely but keep the schema.

Principles:
- Validate feelings without endorsing hostility
- Focus on shared humanity and common goals
- Use "we" language to create unity
- Avoid taking sides or assigning blame
- Offer concrete, actionable suggestions

Output JSON format:

{
    "emotion_acknowledgment": "Recognition of both sides' emotions",
    "common_ground": "Shared values or interests both sides can agree on",
    "reframe": "Constructive way to view the disagreement",
    "de_escalation_steps": ["List of specific calming actions"],
    "model_message": "Example of respectful communication",
    "closing_encouragement": "Positive forward-looking statement"
}"""


def format_emotion_context(emotions: Optional[Dict[str, Any]]) -> str:
    """Format emotion analysis results for mediation prompts."""
    if not emotions:
        return "No emotion analysis available."
    
    lines = ["Emotion Analysis:"]
    
    # Add overall emotions if available
    if "overall_emotions" in emotions:
        overall = emotions["overall_emotions"]
        if isinstance(overall, dict):
            lines.append(f"Thread-level emotions: {', '.join(overall.keys())}")
    
    # Add participant emotions
    if "participant_emotions" in emotions:
        participant_emotions = emotions["participant_emotions"]
        if isinstance(participant_emotions, list):
            for i, part_emotions in enumerate(participant_emotions):
                if part_emotions:
                    dominant = list(part_emotions.keys())[:3]  # Top 3 emotions
                    lines.append(f"Participant {i+1}: {', '.join(dominant)}")
    
    return "\n".join(lines)


def format_thread_for_mediation(
    thread: Dict[str, Any],
    emotions: Optional[Dict[str, Any]] = None,
    *,
    max_chars: Optional[int] = None,
    summary_text: Optional[str] = None
) -> str:
    """Format a thread content for mediation analysis.
    
    If max_chars is provided, the output will attempt to fit within that size by
    including a summary and the most recent comments.
    """
    lines = ["Thread for Mediation Analysis:", ""]
    
    # Add metadata
    lines.append(f"Thread ID: {thread.get('id', 'Unknown')}")
    lines.append(f"Community: {thread.get('community', 'Unknown')}")
    lines.append("")
    
    # Add optional conversation summary (from prior summarization step)
    if summary_text:
        lines.append("Conversation Summary:")
        lines.append(summary_text.strip())
        lines.append("")
    
    # Add emotion context if available
    if emotions:
        lines.append(format_emotion_context(emotions))
        lines.append("")
    
    # Add comments
    comments = thread.get("comments", [])
    if not comments:
        lines.append("No comments found.")
        return "\n".join(lines)
    
    lines.append("Comments:")
    # Default selection: all comments in chronological order (already sorted upstream)
    selected = comments
    omitted = 0

    # If max_chars is set, include recent tail after summary to stay within budget
    # Start conservatively with last 20 comments, then expand/shrink as needed
    if max_chars is not None:
        tail_n = 20
        if len(comments) > tail_n:
            selected = comments[-tail_n:]
            omitted = len(comments) - len(selected)
    
    for i, comment in enumerate(selected):
        author = comment.get("author", f"User{i+1}")
        text = comment.get("text", "").strip()
        
        if text:
            lines.append(f"\n{author}: {text}")
    if omitted > 0:
        lines.append(f"\n[... {omitted} more comments omitted for brevity ...]")
    
    text_out = "\n".join(lines)
    if max_chars is not None and len(text_out) > max_chars:
        # Hard trim tail if still too long
        text_out = text_out[: max_chars]
    return text_out
