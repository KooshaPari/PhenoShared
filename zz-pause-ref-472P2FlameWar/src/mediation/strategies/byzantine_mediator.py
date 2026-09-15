"""Byzantine fault-tolerant mediation ensemble."""
from __future__ import annotations

import logging
import statistics
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, Any, List, Tuple, Optional

from .llm_mediator import build_messages

logger = logging.getLogger(__name__)


class ByzantineMediationEnsemble:
    """
    Byzantine ensemble for robust mediation suggestions.
    
    Queries multiple LLM providers and uses consensus to:
    - Select best mediation messages
    - Avoid biased or inappropriate suggestions
    - Provide confidence metrics
    """
    
    def __init__(
        self,
        providers: List[str],
        *,
        mode: str = "adaptive",
        timeout: float = 10.0
    ):
        self.providers = providers
        self.mode = mode
        self.timeout = timeout
        
        from ...llm.clients.factory import get_llm_client, get_active_model_name
        self._get_client = get_llm_client
        self._get_model = get_active_model_name
    
    def query_provider(
        self,
        provider: str,
        messages: List[Dict[str, str]],
        model_override: Optional[str] = None,
    ) -> Tuple[str, Optional[Dict], float, Optional[str]]:
        """Query single provider for mediation."""
        import time
        start = time.time()
        
        try:
            client = self._get_client(provider)
            model = model_override or self._get_model(provider)
            
            if not client.available():
                return provider, None, 0.0, "unavailable"
            
            response = client.send(
                messages=messages,
                model=model,
                json=True,
                max_tokens=800,
                temperature=0.3  # Slightly creative for mediation
            )
            
            duration = time.time() - start
            
            # Parse response
            import json as json_mod
            content = response.get("content", "{}")
            try:
                data = json_mod.loads(content)
                return provider, data, duration, None
            except Exception:
                return provider, None, duration, "invalid_json"
        
        except Exception as e:
            duration = time.time() - start
            return provider, None, duration, str(e)[:100]
    
    def consensus_mediation(
        self,
        responses: List[Dict[str, Any]],
        provider_names: List[str]
    ) -> Dict[str, Any]:
        """
        Apply consensus to select best mediation.
        
        Strategy:
        1. Extract confidence scores
        2. Select messages from highest-confidence responses
        3. Combine rationales
        4. Return consensus with metadata
        """
        if not responses:
            raise ValueError("No valid responses")
        
        # Extract confidence scores (default to 0.5 if not provided)
        confidences = [r.get("confidence", 0.5) for r in responses]
        
        # Sort by confidence
        sorted_responses = sorted(
            zip(confidences, responses, provider_names),
            key=lambda x: x[0],
            reverse=True
        )
        
        # Take messages from top 2 highest-confidence responses
        best_messages = []
        used_providers = []
        
        for conf, resp, prov in sorted_responses[:2]:
            msgs = resp.get("messages", [])
            if msgs:
                best_messages.extend(msgs[:1])  # Take first message from each
                used_providers.append(prov)
        
        # Combine rationales
        rationales = [r.get("rationale", "") for r in responses if r.get("rationale")]
        combined_rationale = " | ".join(rationales) if rationales else "consensus"
        
        # Agreement metrics
        avg_confidence = statistics.mean(confidences)
        confidence_variance = statistics.variance(confidences) if len(confidences) > 1 else 0.0
        
        return {
            "messages": best_messages[:2],  # Max 2 messages
            "rationale": combined_rationale,
            "confidence": avg_confidence,
            "metadata": {
                "providers_queried": len(responses),
                "providers_used": used_providers,
                "avg_confidence": avg_confidence,
                "confidence_variance": confidence_variance
            }
        }
    
    def mediate(
        self,
        thread: Dict[str, Any],
        detection: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Generate mediation using Byzantine ensemble.
        
        Returns:
            Consensus mediation with metadata
        """
        messages = build_messages(thread, detection)
        
        # Build target list, allowing local multi-model ensemble for Ollama
        targets: List[Tuple[str, Optional[str]]] = []
        try:
            import os, json as _json
            raw = os.environ.get("OLLAMA_BYZANTINE_MODELS", "").strip()
            local_models: List[str] = []
            if raw:
                try:
                    if raw.startswith("["):
                        local_models = list(_json.loads(raw))
                    else:
                        local_models = [m.strip() for m in raw.split(",") if m.strip()]
                except Exception:
                    local_models = [m.strip() for m in raw.split(",") if m.strip()]
        except Exception:
            local_models = []

        for p in self.providers:
            if p == "ollama" and local_models:
                for m in local_models:
                    targets.append((p, m))
            else:
                targets.append((p, None))

        # Query targets in parallel
        results: List[Tuple[str, Optional[Dict], float, Optional[str]]] = []
        with ThreadPoolExecutor(max_workers=len(targets)) as executor:
            futures = {
                executor.submit(self.query_provider, provider, messages, model_override): (provider, model_override)
                for provider, model_override in targets
            }
            
            for future in as_completed(futures, timeout=self.timeout + 2):
                try:
                    result = future.result(timeout=1.0)
                    results.append(result)
                except Exception as e:
                    provider, model_override = futures[future]
                    label = f"{provider}:{model_override}" if model_override else provider
                    results.append((label, None, 0.0, str(e)[:50]))
        
        # Filter valid responses
        valid_responses = []
        provider_names = []
        
        for provider, response, duration, error in results:
            if response is not None:
                valid_responses.append(response)
                provider_names.append(provider)
            elif error:
                logger.debug("Provider %s mediation failed: %s", provider, error)
        
        if not valid_responses:
            # Fallback to single provider
            raise RuntimeError("All mediation providers failed")
        
        # Apply consensus
        return self.consensus_mediation(valid_responses, provider_names)
