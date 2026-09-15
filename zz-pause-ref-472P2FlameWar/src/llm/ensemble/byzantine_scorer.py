"""Byzantine fault-tolerant LLM ensemble scorer."""
from __future__ import annotations

import logging
import statistics
import time
from concurrent.futures import ThreadPoolExecutor, as_completed, TimeoutError
from typing import Dict, List, Tuple, Any, Optional

logger = logging.getLogger(__name__)


class ByzantineEnsemble:
    """
    Byzantine fault-tolerant LLM ensemble for robust flame war detection.
    
    Queries multiple LLM providers in parallel and uses consensus algorithms
    to produce robust labels that tolerate individual model failures, biases,
    and hallucinations.
    
    Supports:
    - Simple majority (N=3)
    - Byzantine agreement (N=5, tolerates 1 fault)
    - Adaptive mode (start N=3, expand to N=5 on disagreement)
    """
    
    def __init__(
        self,
        providers: List[str],
        *,
        mode: str = "majority",  # "majority", "byzantine", "adaptive"
        min_agreement: float = 0.6,
        outlier_threshold: float = 2.0,  # Std deviations
        timeout: float = 10.0,
    ):
        self.providers = providers
        self.mode = mode
        self.min_agreement = min_agreement
        self.outlier_threshold = outlier_threshold
        self.timeout = timeout
        
        # Import factory for provider access
        from ..clients.factory import get_llm_client, get_active_model_name
        self._get_client = get_llm_client
        self._get_model = get_active_model_name
    
    def query_provider(
        self,
        provider: str,
        messages: List[Dict[str, str]],
    ) -> Tuple[str, Optional[Dict[str, Any]], float, Optional[str]]:
        """
        Query a single provider.
        
        Returns: (provider, response_dict, duration, error)
        """
        start = time.time()
        try:
            client = self._get_client(provider)
            model = self._get_model(provider)
            
            if not client.available():
                return provider, None, 0.0, "unavailable"
            
            response = client.send(
                messages=messages,
                model=model,
                json=True,
                max_tokens=1200,
                temperature=0.0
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
    
    def query_all(
        self,
        messages: List[Dict[str, str]],
    ) -> List[Tuple[str, Optional[Dict], float, Optional[str]]]:
        """
        Query all providers in parallel.
        
        Returns: [(provider, response, duration, error), ...]
        """
        results = []
        
        with ThreadPoolExecutor(max_workers=len(self.providers)) as executor:
            futures = {
                executor.submit(self.query_provider, provider, messages): provider
                for provider in self.providers
            }
            
            for future in as_completed(futures, timeout=self.timeout + 2):
                try:
                    result = future.result(timeout=1.0)
                    results.append(result)
                except (TimeoutError, Exception) as e:
                    provider = futures[future]
                    results.append((provider, None, 0.0, f"timeout/{str(e)[:50]}"))
        
        return results
    
    def byzantine_consensus(
        self,
        responses: List[Dict[str, Any]],
        provider_names: List[str],
    ) -> Dict[str, Any]:
        """
        Apply Byzantine consensus to responses.
        
        Steps:
        1. Extract scores and votes
        2. Detect and remove outliers (>2σ from median)
        3. Compute consensus (median score, majority vote)
        4. Return consensus + metadata
        """
        if not responses:
            raise ValueError("No valid responses for consensus")
        
        # Extract scores
        scores = [r.get("score", 0.0) for r in responses]
        votes = [bool(r.get("is_flame_war", False)) for r in responses]
        
        # Outlier detection
        if len(scores) >= 3:
            median_score = statistics.median(scores)
            try:
                std_score = statistics.stdev(scores)
            except statistics.StatisticsError:
                std_score = 0.0
            
            # Filter outliers
            valid_indices = [
                i for i, s in enumerate(scores)
                if abs(s - median_score) <= self.outlier_threshold * std_score
            ]
            
            if len(valid_indices) < len(scores):
                logger.debug("Rejected %d outliers (>%.1fσ from median)",
                           len(scores) - len(valid_indices), self.outlier_threshold)
                scores = [scores[i] for i in valid_indices]
                votes = [votes[i] for i in valid_indices]
                provider_names = [provider_names[i] for i in valid_indices]
        
        # Check minimum agreement
        if len(scores) / len(responses) < self.min_agreement:
            raise ValueError(f"Agreement too low: {len(scores)}/{len(responses)}")
        
        # Consensus
        consensus_score = statistics.median(scores)
        consensus_vote = sum(votes) > len(votes) / 2
        
        # Agreement metrics
        vote_agreement = sum(votes) / len(votes) if votes else 0.0
        score_variance = statistics.variance(scores) if len(scores) > 1 else 0.0
        
        return {
            "score": consensus_score,
            "is_flame_war": consensus_vote,
            "metadata": {
                "providers_queried": len(responses),
                "providers_valid": len(scores),
                "providers_used": provider_names,
                "vote_agreement": vote_agreement,
                "score_variance": score_variance,
                "outliers_rejected": len(responses) - len(scores),
            }
        }
    
    def score_thread(
        self,
        thread: Dict[str, Any],
    ) -> Tuple[float, bool, Dict[str, Any]]:
        """
        Score a thread using Byzantine ensemble.
        
        Returns: (consensus_score, is_flame_war, metadata)
        """
        # Build detection messages
        from ...detection.llm_detector import build_messages
        messages = build_messages(thread)
        
        # Adaptive mode: start with 3, expand to 5 on disagreement
        if self.mode == "adaptive":
            # Query first 3
            initial_providers = self.providers[:3]
            results = []
            
            with ThreadPoolExecutor(max_workers=3) as executor:
                futures = {
                    executor.submit(self.query_provider, p, messages): p
                    for p in initial_providers
                }
                for future in as_completed(futures, timeout=self.timeout + 2):
                    try:
                        results.append(future.result(timeout=1.0))
                    except Exception as e:
                        provider = futures[future]
                        results.append((provider, None, 0.0, str(e)[:50]))
            
            # Check agreement
            valid_responses = [(p, r) for p, r, d, e in results if r is not None]
            
            if len(valid_responses) >= 2:
                scores = [r.get("score", 0.0) for _, r in valid_responses]
                votes = [r.get("is_flame_war", False) for _, r in valid_responses]
                
                # If disagreement, query additional providers
                score_std = statistics.stdev(scores) if len(scores) > 1 else 0.0
                vote_disagreement = sum(votes) not in [0, len(votes)]
                
                if score_std > 0.15 or vote_disagreement:
                    logger.debug("Disagreement detected (std=%.2f), querying additional providers",
                               score_std)
                    # Query remaining providers
                    extra_providers = self.providers[3:5]
                    if extra_providers:
                        extra_results = []
                        with ThreadPoolExecutor(max_workers=2) as executor:
                            futures = {
                                executor.submit(self.query_provider, p, messages): p
                                for p in extra_providers
                            }
                            for future in as_completed(futures, timeout=self.timeout + 2):
                                try:
                                    extra_results.append(future.result(timeout=1.0))
                                except Exception:
                                    pass
                        results.extend(extra_results)
        else:
            # Query all providers
            results = self.query_all(messages)
        
        # Filter valid responses
        valid_responses = []
        provider_names = []
        
        for provider, response, duration, error in results:
            if response is not None:
                valid_responses.append(response)
                provider_names.append(provider)
            elif error:
                logger.debug("Provider %s failed: %s (%.2fs)", provider, error, duration)
        
        if not valid_responses:
            raise RuntimeError("All providers failed")
        
        # Apply consensus
        consensus = self.byzantine_consensus(valid_responses, provider_names)
        
        return (
            consensus["score"],
            consensus["is_flame_war"],
            consensus["metadata"]
        )
