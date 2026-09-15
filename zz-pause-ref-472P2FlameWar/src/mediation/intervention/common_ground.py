"""Common ground strategy: Identify shared goals and values."""
from __future__ import annotations

from typing import Dict, Any
import json
import logging

from ...llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class CommonGroundStrategy:
    """
    Find common ground between conflicting parties.

    This strategy:
    - Identifies shared goals/values
    - Highlights areas of agreement
    - Builds on commonalities
    - Reduces us-vs-them framing
    """

    def generate_intervention(
        self,
        thread: Dict[str, Any],
        diagnosis: Dict[str, Any],
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate common ground intervention.

        Args:
            thread: Thread data
            diagnosis: Conflict diagnosis
            context: Additional context

        Returns:
            {
                "strategy": "common_ground",
                "messages": [{"text": str, "target": str, "timing": str, "reasoning": str}],
                "confidence": float
            }
        """
        comments = thread.get("comments", [])

        if not comments:
            return {"strategy": "common_ground", "messages": [], "confidence": 0.0}

        # Build conversation text
        thread_text = "\n".join(
            f"[{i+1}] {c.get('author', 'Unknown')}: {c.get('text', '')}"
            for i, c in enumerate(comments)
        )

        # Get community norms if available
        community_norms = context.get("community_norms", {})
        norms_text = ""
        if community_norms:
            norms_text = f"\nCommunity values: {community_norms.get('values', 'respectful dialogue')}"

        prompt = f"""You are a mediator finding common ground between conflicting parties.

Conversation:
{thread_text}
{norms_text}

Task: Identify what both parties might agree on, despite their conflict.
Look for:
1. Shared goals (what do both want to achieve?)
2. Shared values (what principles do both care about?)
3. Areas of agreement (what do they actually agree on?)
4. Common concerns (what worries both of them?)

Return JSON with:
{{
  "shared_goals": ["goal1", "goal2"],
  "shared_values": ["value1", "value2"],
  "agreements": ["point1", "point2"],
  "common_ground_message": "message highlighting commonalities",
  "confidence": 0.0-1.0
}}

Be specific. Quote from the conversation when possible."""

        try:
            response, meta = send_with_fallback(
                messages=[
                    {"role": "system", "content": "You are an expert mediator skilled at finding common ground."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.4,
                json=True,
                allow_fallback=True
            )

            content = response.get("content", "{}")
            data = json.loads(content) if isinstance(content, str) else content

            message = data.get("common_ground_message", "")
            confidence = data.get("confidence", 0.7)

            messages = []
            if message:
                messages.append({
                    "text": message,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "Highlight common ground to reduce polarization"
                })

            logger.info("Common ground strategy generated (provider=%s)", meta.get("provider"))

            return {
                "strategy": "common_ground",
                "messages": messages,
                "confidence": confidence,
                "analysis": {
                    "shared_goals": data.get("shared_goals", []),
                    "shared_values": data.get("shared_values", []),
                    "agreements": data.get("agreements", []),
                }
            }

        except Exception as e:
            logger.warning("Common ground LLM failed, using heuristic: %s", e)
            return self._heuristic_common_ground(diagnosis)

    def _heuristic_common_ground(self, diagnosis: Dict[str, Any]) -> Dict[str, Any]:
        """Fallback heuristic when LLM unavailable."""
        conflict_type = diagnosis.get("conflict_type", "mixed")

        if conflict_type == "technical_disagreement":
            message = (
                "I notice you both care deeply about getting this right technically. "
                "That shared commitment to quality is valuable. "
                "Can we build on that common ground?"
            )
        elif conflict_type == "ideology":
            message = (
                "Despite your different perspectives, you both want what's best for the community. "
                "Let's start from that shared value."
            )
        else:
            message = (
                "I can see you both have strong views on this topic, which shows you care. "
                "Let's find the common ground and build from there."
            )

        return {
            "strategy": "common_ground",
            "messages": [{
                "text": message,
                "target": "both",
                "timing": "immediate",
                "reasoning": "Heuristic common ground based on conflict type"
            }],
            "confidence": 0.5
        }
