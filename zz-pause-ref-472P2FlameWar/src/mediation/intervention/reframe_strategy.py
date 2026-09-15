"""Reframe strategy: Restate conflict in neutral, constructive terms."""
from __future__ import annotations

from typing import Dict, Any, List
import json
import logging

from ...llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class ReframeStrategy:
    """
    Reframe conflict by restating it in neutral, constructive terms.

    This strategy:
    - Removes inflammatory language
    - Focuses on substantive issues
    - Presents both sides fairly
    - Suggests constructive framing
    """

    def generate_intervention(
        self,
        thread: Dict[str, Any],
        diagnosis: Dict[str, Any],
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate reframe intervention.

        Args:
            thread: Thread data
            diagnosis: Conflict diagnosis
            context: Additional context (participant history, norms, etc.)

        Returns:
            {
                "strategy": "reframe",
                "messages": [{"text": str, "target": str, "timing": str, "reasoning": str}],
                "confidence": float
            }
        """
        comments = thread.get("comments", [])

        if not comments:
            return {"strategy": "reframe", "messages": [], "confidence": 0.0}

        # Extract key info
        conflict_type = diagnosis.get("conflict_type", "mixed")
        severity = diagnosis.get("severity", 0.5)
        primary_issue = diagnosis.get("root_cause", {}).get("primary_issue", "Unknown")

        # Build prompt
        thread_text = "\n".join(
            f"[{i+1}] {c.get('author', 'Unknown')}: {c.get('text', '')}"
            for i, c in enumerate(comments)
        )

        prompt = f"""You are a mediator helping to reframe a conflict constructively.

Conflict Type: {conflict_type}
Severity: {severity:.2f}
Primary Issue: {primary_issue}

Conversation:
{thread_text}

Task: Reframe this conflict by:
1. Identifying the substantive disagreement (removing inflammatory language)
2. Presenting both perspectives fairly and neutrally
3. Suggesting a constructive framing that both parties might accept

Return JSON with:
{{
  "substantive_issue": "core disagreement without attacks",
  "perspective_a": "first party's position, stated fairly",
  "perspective_b": "second party's position, stated fairly",
  "reframe_message": "message to post that reframes the conflict",
  "confidence": 0.0-1.0
}}

Be specific. Reference actual points from the conversation."""

        try:
            response, meta = send_with_fallback(
                messages=[
                    {"role": "system", "content": "You are an expert mediator skilled at reframing conflicts."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.4,
                json=True,
                allow_fallback=True
            )

            content = response.get("content", "{}")
            data = json.loads(content) if isinstance(content, str) else content

            reframe_msg = data.get("reframe_message", "")
            confidence = data.get("confidence", 0.7)

            messages = []
            if reframe_msg:
                messages.append({
                    "text": reframe_msg,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "Reframe conflict to focus on substantive issues"
                })

            logger.info("Reframe strategy generated (provider=%s)", meta.get("provider"))

            return {
                "strategy": "reframe",
                "messages": messages,
                "confidence": confidence,
                "analysis": {
                    "substantive_issue": data.get("substantive_issue", ""),
                    "perspective_a": data.get("perspective_a", ""),
                    "perspective_b": data.get("perspective_b", ""),
                }
            }

        except Exception as e:
            logger.warning("Reframe strategy LLM failed, using heuristic: %s", e)
            return self._heuristic_reframe(diagnosis, comments)

    def _heuristic_reframe(self, diagnosis: Dict[str, Any], comments: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Fallback heuristic reframe when LLM unavailable."""
        primary_issue = diagnosis.get("root_cause", {}).get("primary_issue", "the core issue")

        message = (
            f"I see strong feelings here. Let's pause and focus on {primary_issue}. "
            "Can we each state our main technical concern in one sentence, "
            "without attacking the other person?"
        )

        return {
            "strategy": "reframe",
            "messages": [{
                "text": message,
                "target": "both",
                "timing": "immediate",
                "reasoning": "Heuristic reframe to redirect to substantive issues"
            }],
            "confidence": 0.5
        }
