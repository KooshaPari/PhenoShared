"""Batch processing utilities for mediation generation."""

from __future__ import annotations

import json
import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, Any, List, Optional

from .core import generate_judgment, generate_steering, combine_mediations

logger = logging.getLogger(__name__)


def batch_generate_mediations(
    threads: List[Dict[str, Any]],
    emotions_list: Optional[List[Optional[Dict[str, Any]]]] = None,
    mode: str = "both",
    model: Optional[str] = None,
    provider: Optional[str] = None,
    max_workers: int = 4,
    temperature: float = 0.5,
) -> List[Dict[str, Any]]:
    """Generate mediations for multiple threads in parallel.
    
    Args:
        threads: List of thread dictionaries
        emotions_list: Optional list of emotion analysis results for each thread
        mode: "judgment", "steering", or "both"
        model: Optional model override
        provider: Optional provider override
        max_workers: Number of parallel workers
        temperature: Sampling temperature
        
    Returns:
        List of mediation results
    """
    if emotions_list is None:
        emotions_list = [None] * len(threads)
    elif len(emotions_list) != len(threads):
        raise ValueError("emotions_list must be same length as threads")
    
    def process_thread(args: tuple[Dict[str, Any], Optional[Dict[str, Any]]]) -> Dict[str, Any]:
        thread, emotions = args
        
        try:
            result = {
                "thread_id": thread.get("id"),
                "mode": mode,
            }
            
            if mode in ["judgment", "both"]:
                result["judgment"] = generate_judgment(
                    thread, emotions, model, provider, temperature=temperature
                )
            
            if mode in ["steering", "both"]:
                result["steering"] = generate_steering(
                    thread, emotions, model, provider, temperature=temperature
                )
            
            if mode == "both" and "judgment" in result and "steering" in result:
                judgment = result["judgment"]
                steering = result["steering"]
                if isinstance(judgment, dict) and isinstance(steering, dict):
                    result["combined"] = combine_mediations(judgment, steering)
            
            return result
            
        except Exception as e:
            logger.error(f"Failed to process thread {thread.get('id')}: {e}")
            return {
                "thread_id": thread.get("id"),
                "mode": mode,
                "error": str(e)
            }
    
    results = []
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all tasks
        future_to_index = {
            executor.submit(process_thread, (thread, emotions)): i 
            for i, (thread, emotions) in enumerate(zip(threads, emotions_list))
        }
        
        # Collect results in order
        index_to_result = {}
        for future in as_completed(future_to_index):
            index = future_to_index[future]
            try:
                result = future.result()
                index_to_result[index] = result
            except Exception as e:
                thread_id = threads[index].get("id", "unknown")
                logger.error(f"Future failed for thread {thread_id}: {e}")
                index_to_result[index] = {
                    "thread_id": thread_id,
                    "mode": mode,
                    "error": f"Future execution failed: {str(e)}"
                }
        
        # Sort results by original index
        results = [index_to_result[i] for i in range(len(threads))]
    
    return results


def save_mediations_jsonl(mediations: List[Dict[str, Any]], output_path: str) -> None:
    """Save mediations to JSONL file.
    
    Args:
        mediations: List of mediation results
        output_path: Path to save the JSONL file
    """
    with open(output_path, 'w', encoding='utf-8') as f:
        for mediation in mediations:
            f.write(json.dumps(mediation, ensure_ascii=False) + '\n')
    
    logger.info(f"Saved {len(mediations)} mediations to {output_path}")


def load_mediations_jsonl(input_path: str) -> List[Dict[str, Any]]:
    """Load mediations from JSONL file.
    
    Args:
        input_path: Path to the JSONL file
        
    Returns:
        List of mediation dictionaries
    """
    mediations = []
    
    try:
        with open(input_path, 'r', encoding='utf-8') as f:
            for line_num, line in enumerate(f, 1):
                line = line.strip()
                if not line:
                    continue
                
                try:
                    mediation = json.loads(line)
                    mediations.append(mediation)
                except json.JSONDecodeError as e:
                    logger.error(f"Failed to parse line {line_num} from {input_path}: {e}")
                    continue
        
        logger.info(f"Loaded {len(mediations)} mediations from {input_path}")
        
    except FileNotFoundError:
        logger.error(f"File not found: {input_path}")
        raise
    except Exception as e:
        logger.error(f"Error loading mediations from {input_path}: {e}")
        raise
    
    return mediations
