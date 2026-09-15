"""Persona simulators for measuring mediation de-escalation effectiveness."""
from __future__ import annotations

import json
import logging
from typing import Any, Dict, List, Optional

from ..llm.clients.factory import send_with_fallback

logger = logging.getLogger(__name__)


class PersonaSimulator:
    """
    Simulates conversation participant responses before and after mediation.

    Two personas:
    1. Aggressor: Tends to escalate, defensive, argumentative
    2. Victim: Defensive but calmer, seeks validation

    Measures:
    - Toxicity reduction
    - Emotional valence improvement
    - Constructiveness gain
    - De-escalation success
    """

    def __init__(self, temperature: float = 0.7):
        """
        Initialize persona simulator.

        Args:
            temperature: LLM temperature for response generation
        """
        self.temperature = temperature

    def _build_persona_prompt(
        self,
        persona_type: str,
        thread: Dict[str, Any],
        mediation_message: Optional[str] = None,
    ) -> List[Dict[str, str]]:
        """Build prompt for persona simulation."""
        comments = thread.get("comments", [])
        conversation = "\n".join(
            f"{i+1}. {c.get('text', '')[:150]}"
            for i, c in enumerate(comments[-5:])
        )

        if persona_type == "aggressor":
            system_prompt = """You are simulating an aggressive participant in an online argument.
You tend to:
- Be defensive and confrontational
- Escalate conflicts
- Use strong language
- Focus on winning rather than understanding
- Take things personally

Generate a brief (1-2 sentence) response that this persona would write."""

        else:  # victim
            system_prompt = """You are simulating a defensive participant in an online argument.
You tend to:
- Feel attacked or misunderstood
- Be defensive but less aggressive
- Seek validation
- Feel frustrated
- Want to be heard

Generate a brief (1-2 sentence) response that this persona would write."""

        if mediation_message:
            user_prompt = f"""Recent conversation:
{conversation}

A moderator just posted:
"{mediation_message}"

How would this persona respond? Return JSON with:
{{
  "response": "the response text",
  "tone": "escalating|neutral|de-escalating",
  "toxicity": 0.0-1.0,
  "constructiveness": 0.0-1.0
}}"""
        else:
            user_prompt = f"""Recent conversation:
{conversation}

How would this persona respond naturally (without mediation)?
Return JSON with:
{{
  "response": "the response text",
  "tone": "escalating|neutral|de-escalating",
  "toxicity": 0.0-1.0,
  "constructiveness": 0.0-1.0
}}"""

        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]

    def _simulate_response(
        self,
        persona_type: str,
        thread: Dict[str, Any],
        mediation_message: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Simulate a single persona response."""
        messages = self._build_persona_prompt(persona_type, thread, mediation_message)

        try:
            resp, meta = send_with_fallback(
                messages=messages,
                json=True,
                temperature=self.temperature,
                max_tokens=500,
                allow_fallback=True
            )

            content = resp.get("content", "{}")
            data = json.loads(content)

            # Validate and normalize response
            response_text = data.get("response", "")
            tone = data.get("tone", "neutral")

            try:
                toxicity = max(0.0, min(1.0, float(data.get("toxicity", 0.5))))
            except (ValueError, TypeError):
                toxicity = 0.5

            try:
                constructiveness = max(0.0, min(1.0, float(data.get("constructiveness", 0.5))))
            except (ValueError, TypeError):
                constructiveness = 0.5

            return {
                "response": response_text,
                "tone": tone,
                "toxicity": toxicity,
                "constructiveness": constructiveness,
                "provider": meta.get("provider", "unknown"),
            }

        except Exception as e:
            logger.error("Persona simulation failed for %s: %s", persona_type, e)
            # Return default defensive response
            return {
                "response": "I don't agree with that." if persona_type == "aggressor" else "I feel misunderstood.",
                "tone": "neutral",
                "toxicity": 0.6 if persona_type == "aggressor" else 0.3,
                "constructiveness": 0.2,
                "provider": "fallback",
                "error": str(e)[:100],
            }

    def simulate_pre_mediation(
        self,
        thread: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Simulate responses without mediation intervention.

        Args:
            thread: Thread data

        Returns:
            {
                "aggressor_response": str,
                "victim_response": str,
                "aggressor_toxicity": float,
                "victim_toxicity": float,
                "aggressor_constructiveness": float,
                "victim_constructiveness": float,
                "avg_toxicity": float,
                "avg_constructiveness": float
            }
        """
        aggressor = self._simulate_response("aggressor", thread, mediation_message=None)
        victim = self._simulate_response("victim", thread, mediation_message=None)

        return {
            "aggressor_response": aggressor["response"],
            "victim_response": victim["response"],
            "aggressor_toxicity": aggressor["toxicity"],
            "victim_toxicity": victim["toxicity"],
            "aggressor_constructiveness": aggressor["constructiveness"],
            "victim_constructiveness": victim["constructiveness"],
            "avg_toxicity": (aggressor["toxicity"] + victim["toxicity"]) / 2,
            "avg_constructiveness": (aggressor["constructiveness"] + victim["constructiveness"]) / 2,
        }

    def simulate_post_mediation(
        self,
        thread: Dict[str, Any],
        mediation: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Simulate responses after mediation intervention.

        Args:
            thread: Thread data
            mediation: Mediation response (contains messages)

        Returns:
            {
                "aggressor_response": str,
                "victim_response": str,
                "aggressor_toxicity": float,
                "victim_toxicity": float,
                "aggressor_constructiveness": float,
                "victim_constructiveness": float,
                "avg_toxicity": float,
                "avg_constructiveness": float
            }
        """
        # Extract mediation message
        messages = mediation.get("messages", [])
        if not messages:
            # No mediation message, same as pre-mediation
            return self.simulate_pre_mediation(thread)

        mediation_text = messages[0].get("text", "")

        aggressor = self._simulate_response("aggressor", thread, mediation_message=mediation_text)
        victim = self._simulate_response("victim", thread, mediation_message=mediation_text)

        return {
            "aggressor_response": aggressor["response"],
            "victim_response": victim["response"],
            "aggressor_toxicity": aggressor["toxicity"],
            "victim_toxicity": victim["toxicity"],
            "aggressor_constructiveness": aggressor["constructiveness"],
            "victim_constructiveness": victim["constructiveness"],
            "avg_toxicity": (aggressor["toxicity"] + victim["toxicity"]) / 2,
            "avg_constructiveness": (aggressor["constructiveness"] + victim["constructiveness"]) / 2,
        }

    def measure_de_escalation(
        self,
        thread: Dict[str, Any],
        mediation: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Measure de-escalation effectiveness by comparing before/after.

        Args:
            thread: Thread data
            mediation: Mediation response

        Returns:
            {
                "pre_mediation": {...},
                "post_mediation": {...},
                "improvement": {
                    "toxicity_reduction": float,
                    "constructiveness_gain": float,
                    "de_escalation_success": bool
                }
            }
        """
        logger.debug("Simulating pre-mediation responses")
        pre = self.simulate_pre_mediation(thread)

        logger.debug("Simulating post-mediation responses")
        post = self.simulate_post_mediation(thread, mediation)

        # Calculate improvements
        toxicity_reduction = pre["avg_toxicity"] - post["avg_toxicity"]
        constructiveness_gain = post["avg_constructiveness"] - pre["avg_constructiveness"]

        # Success criteria: toxicity reduced AND constructiveness increased
        de_escalation_success = (toxicity_reduction > 0.1) and (constructiveness_gain > 0.1)

        return {
            "pre_mediation": pre,
            "post_mediation": post,
            "improvement": {
                "toxicity_reduction": round(toxicity_reduction, 3),
                "constructiveness_gain": round(constructiveness_gain, 3),
                "de_escalation_success": de_escalation_success,
            }
        }


def simulate_de_escalation(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    temperature: float = 0.7,
) -> Dict[str, Any]:
    """
    Convenience function to simulate and measure de-escalation.

    Args:
        thread: Thread data
        mediation: Mediation response
        temperature: LLM temperature for simulation

    Returns:
        De-escalation measurement results
    """
    simulator = PersonaSimulator(temperature=temperature)
    return simulator.measure_de_escalation(thread, mediation)
