"""De-escalation strategy: Cool down heated conflicts."""
from __future__ import annotations

from typing import Dict, Any
import json
import logging

from ...llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class DeEscalationStrategy:
    """
    De-escalate heated conflicts.

    This strategy:
    - Acknowledges emotions without judgment
    - Suggests cooling-off period if needed
    - Redirects from attacks to issues
    - Lowers temperature of discussion
    """

    def generate_intervention(
        self,
        thread: Dict[str, Any],
        diagnosis: Dict[str, Any],
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate de-escalation intervention.

        Args:
            thread: Thread data
            diagnosis: Conflict diagnosis
            context: Additional context

        Returns:
            {
                "strategy": "de_escalation",
                "messages": [{"text": str, "target": str, "timing": str, "reasoning": str}],
                "confidence": float
            }
        """
        comments = thread.get("comments", [])

        if not comments:
            return {"strategy": "de_escalation", "messages": [], "confidence": 0.0}

        # Extract emotional state
        emotions = diagnosis.get("emotional_trajectory", {})
        current_emotions = emotions.get("current", {})
        severity = diagnosis.get("severity", 0.5)
        patterns = diagnosis.get("patterns", {})

        # Get last few comments for context
        recent_comments = comments[-3:] if len(comments) > 3 else comments
        recent_text = "\n".join(
            f"{c.get('author', 'Unknown')}: {c.get('text', '')}"
            for c in recent_comments
        )

        prompt = f"""You are a mediator de-escalating a heated conflict.

Current emotional state:
- Anger: {current_emotions.get('anger', 0.5):.2f}
- Frustration: {current_emotions.get('frustration', 0.5):.2f}
- Contempt: {current_emotions.get('contempt', 0.5):.2f}

Severity: {severity:.2f}
Personal attacks: {patterns.get('personal_attacks', 0)}

Recent comments:
{recent_text}

Task: De-escalate this conflict.
1. Acknowledge the strong feelings (without judgment)
2. Suggest a cooling-off approach if needed
3. Redirect to constructive engagement
4. Set a calmer tone

Return JSON with:
{{
  "needs_cooldown": true/false,
  "de_escalation_message": "main calming message",
  "redirect_message": "message redirecting to issues",
  "confidence": 0.0-1.0
}}

Be empathetic but firm if personal attacks are present."""

        try:
            response, meta = send_with_fallback(
                messages=[
                    {"role": "system", "content": "You are an expert mediator skilled at de-escalating conflicts."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.5,
                json=True,
                allow_fallback=True
            )

            content = response.get("content", "{}")
            data = json.loads(content) if isinstance(content, str) else content

            needs_cooldown = data.get("needs_cooldown", severity > 0.8)
            de_escalation_msg = data.get("de_escalation_message", "")
            redirect_msg = data.get("redirect_message", "")
            confidence = data.get("confidence", 0.7)

            messages = []

            if de_escalation_msg:
                messages.append({
                    "text": de_escalation_msg,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "De-escalate by acknowledging emotions"
                })

            if needs_cooldown:
                cooldown_msg = (
                    "This conversation would benefit from a brief pause. "
                    "Let's each take a moment to cool down, then come back with a fresh perspective."
                )
                messages.append({
                    "text": cooldown_msg,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "Suggest cooling-off period"
                })

            if redirect_msg and not needs_cooldown:
                messages.append({
                    "text": redirect_msg,
                    "target": "both",
                    "timing": "after_initial",
                    "reasoning": "Redirect to substantive issues"
                })

            logger.info("De-escalation strategy generated (provider=%s)", meta.get("provider"))

            return {
                "strategy": "de_escalation",
                "messages": messages,
                "confidence": confidence,
                "analysis": {
                    "needs_cooldown": needs_cooldown,
                }
            }

        except Exception as e:
            logger.warning("De-escalation LLM failed, using heuristic: %s", e)
            return self._heuristic_deescalate(diagnosis)

    def _heuristic_deescalate(self, diagnosis: Dict[str, Any]) -> Dict[str, Any]:
        """Fallback heuristic when LLM unavailable."""
        severity = diagnosis.get("severity", 0.5)
        patterns = diagnosis.get("patterns", {})
        personal_attacks = patterns.get("personal_attacks", 0)

        messages = []

        if severity > 0.8 or personal_attacks > 3:
            # High severity - firm intervention
            messages.append({
                "text": (
                    "This conversation has become too heated and personal attacks are not acceptable. "
                    "Everyone needs to step back and cool down. "
                    "When you're ready to discuss the technical issues respectfully, please continue."
                ),
                "target": "both",
                "timing": "immediate",
                "reasoning": "Firm de-escalation for severe conflict"
            })
        elif severity > 0.5:
            # Medium severity - gentle de-escalation
            messages.append({
                "text": (
                    "I can see emotions are running high here. "
                    "Let's take a breath and refocus on the substantive points. "
                    "What specific technical issue are we trying to resolve?"
                ),
                "target": "both",
                "timing": "immediate",
                "reasoning": "Gentle de-escalation and redirect"
            })
        else:
            # Low severity - simple redirect
            messages.append({
                "text": (
                    "Let's keep this constructive. "
                    "What are the concrete points we're discussing?"
                ),
                "target": "both",
                "timing": "immediate",
                "reasoning": "Light de-escalation"
            })

        return {
            "strategy": "de_escalation",
            "messages": messages,
            "confidence": 0.6
        }
