"""Process strategy: Propose structured dialogue process."""
from __future__ import annotations

from typing import Dict, Any
import json
import logging

from ...llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class ProcessStrategy:
    """
    Propose a structured dialogue process.

    This strategy:
    - Suggests step-by-step discussion format
    - Sets ground rules
    - Proposes turn-taking
    - Creates structure for productive dialogue
    """

    def generate_intervention(
        self,
        thread: Dict[str, Any],
        diagnosis: Dict[str, Any],
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate process-based intervention.

        Args:
            thread: Thread data
            diagnosis: Conflict diagnosis
            context: Additional context

        Returns:
            {
                "strategy": "process",
                "messages": [{"text": str, "target": str, "timing": str, "reasoning": str}],
                "confidence": float
            }
        """
        comments = thread.get("comments", [])

        if not comments:
            return {"strategy": "process", "messages": [], "confidence": 0.0}

        # Extract info
        conflict_type = diagnosis.get("conflict_type", "mixed")
        severity = diagnosis.get("severity", 0.5)
        patterns = diagnosis.get("patterns", {})

        # Determine appropriate process
        if patterns.get("mutual_escalation"):
            process_need = "de-escalation and turn-taking"
        elif patterns.get("topic_drift"):
            process_need = "focus and structure"
        else:
            process_need = "clarity and productive dialogue"

        prompt = f"""You are a mediator proposing a structured dialogue process.

Conflict type: {conflict_type}
Severity: {severity:.2f}
Process need: {process_need}
Comment count: {len(comments)}

Task: Propose a structured process for this conversation.
Consider:
1. What ground rules would help?
2. What discussion format would work?
3. What steps should they follow?
4. How can we ensure both parties are heard?

Return JSON with:
{{
  "ground_rules": ["rule1", "rule2", "rule3"],
  "proposed_steps": ["step1", "step2", "step3"],
  "process_message": "message proposing the process",
  "confidence": 0.0-1.0
}}

Be concrete and actionable."""

        try:
            response, meta = send_with_fallback(
                messages=[
                    {"role": "system", "content": "You are an expert mediator skilled at designing dialogue processes."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.4,
                json=True,
                allow_fallback=True
            )

            content = response.get("content", "{}")
            data = json.loads(content) if isinstance(content, str) else content

            message = data.get("process_message", "")
            confidence = data.get("confidence", 0.7)

            messages = []
            if message:
                messages.append({
                    "text": message,
                    "target": "both",
                    "timing": "immediate",
                    "reasoning": "Propose structured process for productive dialogue"
                })

            logger.info("Process strategy generated (provider=%s)", meta.get("provider"))

            return {
                "strategy": "process",
                "messages": messages,
                "confidence": confidence,
                "analysis": {
                    "ground_rules": data.get("ground_rules", []),
                    "proposed_steps": data.get("proposed_steps", []),
                }
            }

        except Exception as e:
            logger.warning("Process strategy LLM failed, using heuristic: %s", e)
            return self._heuristic_process(diagnosis)

    def _heuristic_process(self, diagnosis: Dict[str, Any]) -> Dict[str, Any]:
        """Fallback heuristic when LLM unavailable."""
        severity = diagnosis.get("severity", 0.5)
        patterns = diagnosis.get("patterns", {})

        if severity > 0.7 or patterns.get("mutual_escalation"):
            message = (
                "Let's reset this conversation with a clear process:\n"
                "1. Each person states their main concern (one at a time, no rebuttals)\n"
                "2. Each person acknowledges one valid point the other made\n"
                "3. Then we discuss solutions\n\n"
                "Can we agree to this format?"
            )
        elif patterns.get("topic_drift"):
            message = (
                "This discussion has drifted. Let's refocus:\n"
                "1. What's the specific question we're trying to answer?\n"
                "2. What evidence/reasoning does each side have?\n"
                "3. What would it take to resolve this?\n\n"
                "Can we follow this structure?"
            )
        else:
            message = (
                "Let's have a more structured discussion:\n"
                "1. Each person: what's your main point?\n"
                "2. Each person: what do you need to understand better?\n"
                "3. How can we move forward constructively?\n\n"
                "Sound fair?"
            )

        return {
            "strategy": "process",
            "messages": [{
                "text": message,
                "target": "both",
                "timing": "immediate",
                "reasoning": "Heuristic process proposal based on conflict patterns"
            }],
            "confidence": 0.6
        }
