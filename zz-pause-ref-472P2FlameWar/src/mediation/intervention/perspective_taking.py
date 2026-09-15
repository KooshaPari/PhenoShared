"""Perspective taking strategy: Encourage empathy and understanding."""
from __future__ import annotations

from typing import Dict, Any, List
import json
import logging

from ...llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class PerspectiveTakingStrategy:
    """
    Encourage perspective-taking and empathy.

    This strategy:
    - Asks parties to consider the other's viewpoint
    - Highlights valid concerns from both sides
    - Encourages understanding before rebuttal
    - Reduces dehumanization
    """

    def generate_intervention(
        self,
        thread: Dict[str, Any],
        diagnosis: Dict[str, Any],
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate perspective-taking intervention.

        Args:
            thread: Thread data
            diagnosis: Conflict diagnosis
            context: Additional context

        Returns:
            {
                "strategy": "perspective_taking",
                "messages": [{"text": str, "target": str, "timing": str, "reasoning": str}],
                "confidence": float
            }
        """
        comments = thread.get("comments", [])

        if not comments:
            return {"strategy": "perspective_taking", "messages": [], "confidence": 0.0}

        # Get key participants
        key_participants = diagnosis.get("root_cause", {}).get("key_participants", [])

        # Build conversation text
        thread_text = "\n".join(
            f"[{i+1}] {c.get('author', 'Unknown')}: {c.get('text', '')}"
            for i, c in enumerate(comments)
        )

        prompt = f"""You are a mediator encouraging perspective-taking and empathy.

Conversation:
{thread_text}

Key participants: {', '.join(key_participants[:3]) if key_participants else 'Unknown'}

Task: Help each party understand the other's perspective.
1. What valid concerns does each party have?
2. What might each party be missing about the other's viewpoint?
3. How can we encourage them to see the issue from the other's perspective?

Return JSON with:
{{
  "party_a_valid_concerns": ["concern1", "concern2"],
  "party_b_valid_concerns": ["concern1", "concern2"],
  "perspective_message": "message encouraging perspective-taking",
  "follow_up_question": "question to prompt reflection",
  "confidence": 0.0-1.0
}}

Be empathetic but neutral. Don't take sides."""

        try:
            response, meta = send_with_fallback(
                messages=[
                    {"role": "system", "content": "You are an expert mediator skilled at building empathy."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.5,
                json=True,
                allow_fallback=True
            )

            content = response.get("content", "{}")
            data = json.loads(content) if isinstance(content, str) else content

            message = data.get("perspective_message", "")
            follow_up = data.get("follow_up_question", "")
            confidence = data.get("confidence", 0.7)

            messages = []
            if message:
                messages.append({
                    "text": message,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "Encourage perspective-taking to build empathy"
                })

            if follow_up:
                messages.append({
                    "text": follow_up,
                    "target": "both",
                    "timing": "after_initial",
                    "reasoning": "Prompt reflection on other's perspective"
                })

            logger.info("Perspective-taking strategy generated (provider=%s)", meta.get("provider"))

            return {
                "strategy": "perspective_taking",
                "messages": messages,
                "confidence": confidence,
                "analysis": {
                    "party_a_concerns": data.get("party_a_valid_concerns", []),
                    "party_b_concerns": data.get("party_b_valid_concerns", []),
                }
            }

        except Exception as e:
            logger.warning("Perspective-taking LLM failed, using heuristic: %s", e)
            return self._heuristic_perspective(diagnosis, key_participants)

    def _heuristic_perspective(
        self,
        diagnosis: Dict[str, Any],
        key_participants: List[str]
    ) -> Dict[str, Any]:
        """Fallback heuristic when LLM unavailable."""
        severity = diagnosis.get("severity", 0.5)

        if severity > 0.7:
            message = (
                "I can see both of you have strong convictions. "
                "Before responding, can you each state one valid concern the other person has raised? "
                "Understanding doesn't mean agreeing."
            )
        else:
            message = (
                "Let's try to understand each perspective here. "
                "What do you think is the other person's main concern? "
                "Can you state it in a way they would agree with?"
            )

        return {
            "strategy": "perspective_taking",
            "messages": [{
                "text": message,
                "target": "both",
                "timing": "immediate",
                "reasoning": "Heuristic prompt for perspective-taking"
            }],
            "confidence": 0.5
        }
