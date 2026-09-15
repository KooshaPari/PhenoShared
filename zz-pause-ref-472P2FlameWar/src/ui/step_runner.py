"""Execute individual pipeline steps with UI configuration options."""
from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


class UIStepRunner:
    """
    Execute pipeline steps individually with UI-specified configurations.

    Enables:
    - Running single steps without full pipeline
    - Re-running steps with different settings
    - Testing Byzantine vs single LLM
    - Experimenting with parameters
    """

    def __init__(self, orchestrator):
        """
        Initialize with a pipeline orchestrator.

        Args:
            orchestrator: PipelineOrchestrator instance
        """
        self.orch = orchestrator

    def run_detection_step(
        self,
        thread: Dict[str, Any],
        *,
        use_llm: bool = True,
        byzantine: bool = False,
        provider: Optional[str] = None,
        include_debug: bool = False
    ) -> Dict[str, Any]:
        """
        Run detection step with UI options.

        Args:
            thread: Thread to detect
            use_llm: Include LLM in detection
            byzantine: Use Byzantine ensemble
            provider: Specific provider (if not byzantine)
            include_debug: Include debug info

        Returns:
            Detection result
        """
        try:
            if byzantine:
                # Use Byzantine ensemble for detection
                from src.llm.ensemble.byzantine_scorer import ByzantineEnsemble
                from src.detection.llm_detector import build_messages

                ensemble = ByzantineEnsemble(
                    providers=['cerebras', 'groq'],
                    mode='adaptive'
                )

                # Build detection messages
                build_messages(thread)

                # Get Byzantine consensus
                score, is_flame, metadata = ensemble.score_thread(thread)

                return {
                    "score": score,
                    "is_flame_war": is_flame,
                    "signals": metadata,
                    "mode": "byzantine_ensemble"
                }
            else:
                # Use regular detection
                result = self.orch.detect(thread)
                return result

        except Exception as e:
            logger.error("Detection step failed: %s", e)
            return {"score": 0.0, "is_flame_war": False, "signals": {"error": str(e)}}

    def run_emotion_step(
        self,
        thread: Dict[str, Any],
        detection: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Run emotion classification step.

        Args:
            thread: Thread to analyze
            detection: Detection result (for context)

        Returns:
            Emotion classification
        """
        try:
            return self.orch.classify_emotion(thread)
        except Exception as e:
            logger.error("Emotion step failed: %s", e)
            return {"emotions": {}, "error": str(e)}

    def run_mediation_step(
        self,
        thread: Dict[str, Any],
        detection: Dict[str, Any],
        *,
        mode: str = "llm",  # llm, byzantine, heuristic
        temperature: float = 0.3,
        providers: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Run mediation step with UI options.

        Args:
            thread: Thread to mediate
            detection: Detection result
            mode: Mediation mode
            temperature: LLM temperature (if single LLM)
            providers: Providers for Byzantine mode

        Returns:
            Mediation result
        """
        try:
            if mode == "byzantine":
                # Use Byzantine mediation ensemble
                from src.mediation.strategies.byzantine_mediator import ByzantineMediationEnsemble

                providers = providers or ['cerebras', 'groq']
                ensemble = ByzantineMediationEnsemble(providers, mode='adaptive')

                result = ensemble.mediate(thread, detection)
                return result

            elif mode == "llm":
                # Use enhanced single LLM mediation
                from src.mediation.strategies.llm_mediator import mediate_llm
                result = mediate_llm(thread, detection)
                return result

            else:
                # Heuristic fallback
                return {
                    "messages": [
                        {
                            "text": "Let's pause and focus on the concrete points. Could each of you clarify what you agree on first?",
                            "style": "neutral"
                        }
                    ],
                    "rationale": "heuristic_fallback"
                }

        except Exception as e:
            import traceback
            logger.error("Mediation step failed: %s\n%s", e, traceback.format_exc())
            return {
                "messages": [],
                "rationale": f"error: {str(e)}",
                "error": str(e),
                "error_trace": traceback.format_exc()
            }

    def run_evaluation_step(
        self,
        thread: Dict[str, Any],
        mediation: Dict[str, Any],
        *,
        byzantine: bool = False
    ) -> Dict[str, Any]:
        """
        Run evaluation step.

        Args:
            thread: Original thread
            mediation: Mediation result to evaluate
            byzantine: Use Byzantine ensemble for evaluation

        Returns:
            Evaluation scores
        """
        try:
            if byzantine:
                # Future: Byzantine evaluation ensemble
                # For now, use regular evaluation
                pass

            return self.orch.evaluate(thread, mediation)

        except Exception as e:
            logger.error("Evaluation step failed: %s", e)
            return {"scores": {}, "explanation": f"error: {str(e)}"}
