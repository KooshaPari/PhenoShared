"""Multi-model LLM judge with Byzantine consensus for mediation evaluation."""
from __future__ import annotations

import json
import logging
import statistics
import time
from concurrent.futures import ThreadPoolExecutor, as_completed, TimeoutError as FuturesTimeoutError
from typing import Any, Dict, List, Optional, Tuple

from ..config.settings import settings
from ..llm.clients.factory import get_llm_client, get_active_model_name

logger = logging.getLogger(__name__)


# Evaluation dimensions
EVALUATION_DIMENSIONS = [
    "empathy",           # Understanding of emotions (0-1)
    "effectiveness",     # Likely to de-escalate (0-1)
    "neutrality",        # Avoids taking sides (0-1)
    "constructiveness",  # Provides actionable steps (0-1)
    "specificity",       # Grounded in thread context (0-1)
]


class MultiModelJudge:
    """
    Multi-model LLM judge for evaluating mediation quality.

    Queries multiple LLM providers in parallel and uses Byzantine consensus
    to produce robust evaluation scores that tolerate individual model biases.

    Features:
    - Parallel querying of 3-5 LLM providers
    - Multi-dimensional evaluation (empathy, effectiveness, neutrality, etc.)
    - Byzantine consensus with outlier detection
    - Confidence intervals and agreement metrics
    """

    def __init__(
        self,
        providers: Optional[List[str]] = None,
        *,
        timeout: float = 15.0,
        outlier_threshold: float = 2.0,
        min_agreement: float = 0.6,
    ):
        """
        Initialize multi-model judge.

        Args:
            providers: List of provider names (default: from settings)
            timeout: Max time per provider query (seconds)
            outlier_threshold: Standard deviations for outlier detection
            min_agreement: Minimum fraction of valid responses needed
        """
        self.providers = providers or getattr(
            settings,
            "BYZANTINE_ENSEMBLE_PROVIDERS",
            ["cerebras", "groq", "openrouter"]
        )
        self.timeout = timeout
        self.outlier_threshold = outlier_threshold
        self.min_agreement = min_agreement

    def _build_evaluation_prompt(
        self,
        thread: Dict[str, Any],
        mediation: Dict[str, Any]
    ) -> List[Dict[str, str]]:
        """Build evaluation prompt for LLM judges."""
        comments = thread.get("comments", [])
        comment_texts = "\n".join(
            f"{i+1}. {c.get('text', '')[:200]}"
            for i, c in enumerate(comments[:10])
        )

        mediation_msgs = mediation.get("messages", [])
        mediation_texts = "\n".join(
            f"- {m.get('text', '')}"
            for m in mediation_msgs
        )

        system_prompt = """You are an expert evaluator of online mediation interventions.
Evaluate the mediation messages on these dimensions (each 0.0-1.0):

1. empathy: How well does it understand and acknowledge emotions?
2. effectiveness: How likely is it to de-escalate the conflict?
3. neutrality: How well does it avoid taking sides?
4. constructiveness: Does it provide actionable steps forward?
5. specificity: Is it grounded in the specific thread context?

Return ONLY valid JSON with this structure:
{
  "empathy": 0.0-1.0,
  "effectiveness": 0.0-1.0,
  "neutrality": 0.0-1.0,
  "constructiveness": 0.0-1.0,
  "specificity": 0.0-1.0,
  "explanation": "Brief reasoning"
}"""

        user_prompt = f"""Thread conversation:
{comment_texts}

Mediation messages:
{mediation_texts}

Evaluate the mediation quality. Return JSON only."""

        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]

    def _query_provider(
        self,
        provider: str,
        messages: List[Dict[str, str]],
    ) -> Tuple[str, Optional[Dict[str, float]], float, Optional[str]]:
        """
        Query a single provider.

        Returns: (provider, scores_dict, duration, error)
        """
        start = time.time()
        try:
            client = get_llm_client(provider)
            model = get_active_model_name(provider)

            if not client.available():
                return provider, None, 0.0, "unavailable"

            response = client.send(
                messages=messages,
                model=model,
                json=True,
                max_tokens=800,
                temperature=0.0
            )

            duration = time.time() - start

            # Parse response
            content = response.get("content", "{}")
            try:
                data = json.loads(content)

                # Extract and validate scores
                scores = {}
                for dim in EVALUATION_DIMENSIONS:
                    try:
                        score = float(data.get(dim, 0.0))
                        scores[dim] = max(0.0, min(1.0, score))
                    except (ValueError, TypeError):
                        scores[dim] = 0.5  # Default to neutral

                # Add explanation if available
                if "explanation" in data:
                    scores["explanation"] = data["explanation"]

                return provider, scores, duration, None

            except json.JSONDecodeError:
                return provider, None, duration, "invalid_json"

        except Exception as e:
            duration = time.time() - start
            return provider, None, duration, str(e)[:100]

    def _query_all_providers(
        self,
        messages: List[Dict[str, str]],
    ) -> List[Tuple[str, Optional[Dict[str, float]], float, Optional[str]]]:
        """Query all providers in parallel."""
        results = []

        with ThreadPoolExecutor(max_workers=len(self.providers)) as executor:
            futures = {
                executor.submit(self._query_provider, provider, messages): provider
                for provider in self.providers
            }

            for future in as_completed(futures, timeout=self.timeout + 5):
                try:
                    result = future.result(timeout=2.0)
                    results.append(result)
                except (FuturesTimeoutError, Exception) as e:
                    provider = futures[future]
                    results.append((provider, None, 0.0, f"timeout: {str(e)[:50]}"))

        return results

    def _detect_outliers(
        self,
        scores: List[float],
        provider_names: List[str],
    ) -> Tuple[List[float], List[str], List[str]]:
        """
        Detect and remove outliers using statistical methods.

        Returns: (clean_scores, clean_providers, rejected_providers)
        """
        if len(scores) < 3:
            return scores, provider_names, []

        median_score = statistics.median(scores)
        try:
            std_score = statistics.stdev(scores)
        except statistics.StatisticsError:
            std_score = 0.0

        # Filter outliers
        clean_scores = []
        clean_providers = []
        rejected_providers = []

        for score, provider in zip(scores, provider_names):
            if abs(score - median_score) <= self.outlier_threshold * std_score:
                clean_scores.append(score)
                clean_providers.append(provider)
            else:
                rejected_providers.append(provider)
                logger.debug(
                    "Rejected outlier from %s: %.2f (median=%.2f, std=%.2f)",
                    provider, score, median_score, std_score
                )

        return clean_scores, clean_providers, rejected_providers

    def _compute_consensus(
        self,
        responses: List[Dict[str, float]],
        provider_names: List[str],
    ) -> Dict[str, Any]:
        """
        Compute Byzantine consensus across responses.

        Returns consensus scores with metadata.
        """
        if not responses:
            raise ValueError("No valid responses for consensus")

        # Consensus scores per dimension
        consensus_scores = {}
        per_judge_scores = {}
        all_rejected = []

        # Initialize per-judge tracking
        for provider in provider_names:
            per_judge_scores[provider] = {}

        # Process each dimension
        for dim in EVALUATION_DIMENSIONS:
            dim_scores = []
            dim_providers = []

            for resp, provider in zip(responses, provider_names):
                if dim in resp:
                    dim_scores.append(resp[dim])
                    dim_providers.append(provider)
                    per_judge_scores[provider][dim] = resp[dim]

            if dim_scores:
                # Outlier detection per dimension
                clean_scores, clean_providers, rejected = self._detect_outliers(
                    dim_scores, dim_providers
                )
                all_rejected.extend(rejected)

                # Consensus is median of clean scores
                if clean_scores:
                    consensus_scores[dim] = round(statistics.median(clean_scores), 3)
                else:
                    consensus_scores[dim] = 0.5  # Default
            else:
                consensus_scores[dim] = 0.5  # Default

        # Calculate agreement metrics
        unique_rejected = list(set(all_rejected))
        providers_used = [p for p in provider_names if p not in unique_rejected]

        # Agreement score: fraction of non-outlier responses
        total_responses = len(responses) * len(EVALUATION_DIMENSIONS)
        valid_responses = sum(len(scores) for scores in per_judge_scores.values())
        agreement = valid_responses / total_responses if total_responses > 0 else 0.0

        return {
            "scores": consensus_scores,
            "consensus": {
                "agreement": round(agreement, 3),
                "outliers_rejected": len(unique_rejected),
                "judges_used": providers_used,
                "total_judges": len(provider_names),
            },
            "per_judge": per_judge_scores,
        }

    def evaluate(
        self,
        thread: Dict[str, Any],
        mediation: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Evaluate mediation using multi-model judges.

        Args:
            thread: Thread data
            mediation: Mediation response to evaluate

        Returns:
            {
                "scores": {
                    "empathy": float,
                    "effectiveness": float,
                    "neutrality": float,
                    "constructiveness": float,
                    "specificity": float
                },
                "consensus": {
                    "agreement": float,
                    "outliers_rejected": int,
                    "judges_used": [str, ...],
                    "total_judges": int
                },
                "per_judge": {
                    "provider": {"empathy": float, ...},
                    ...
                }
            }
        """
        # Build evaluation messages
        messages = self._build_evaluation_prompt(thread, mediation)

        # Query all providers
        logger.debug("Querying %d judge providers", len(self.providers))
        results = self._query_all_providers(messages)

        # Filter valid responses
        valid_responses = []
        valid_providers = []

        for provider, scores, duration, error in results:
            if scores is not None:
                valid_responses.append(scores)
                valid_providers.append(provider)
                logger.debug("Judge %s responded in %.2fs", provider, duration)
            elif error:
                logger.warning("Judge %s failed: %s (%.2fs)", provider, error, duration)

        if not valid_responses:
            raise RuntimeError("All judge providers failed")

        # Check minimum agreement threshold
        agreement_ratio = len(valid_responses) / len(self.providers)
        if agreement_ratio < self.min_agreement:
            raise ValueError(
                f"Agreement too low: {len(valid_responses)}/{len(self.providers)} "
                f"(min: {self.min_agreement})"
            )

        # Compute consensus
        consensus = self._compute_consensus(valid_responses, valid_providers)

        logger.info(
            "Multi-judge evaluation complete: agreement=%.2f, judges=%d/%d",
            consensus["consensus"]["agreement"],
            len(consensus["consensus"]["judges_used"]),
            len(self.providers)
        )

        return consensus


def evaluate_with_judges(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    providers: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Convenience function to evaluate mediation with multi-model judges.

    Args:
        thread: Thread data
        mediation: Mediation response
        providers: Optional list of providers (default: from settings)

    Returns:
        Evaluation results with consensus scores
    """
    judge = MultiModelJudge(providers=providers)
    return judge.evaluate(thread, mediation)
