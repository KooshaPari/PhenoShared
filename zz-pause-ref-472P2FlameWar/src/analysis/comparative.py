"""
Comparative Analysis: LLM vs Human Mediation

Compares LLM-generated mediations with human baseline using toxicity metrics
and statistical tests.

Author: Koosha Pari (stub), James Price (implementation)
Date: November 2025
"""

from __future__ import annotations
from typing import Dict, Any, List, Optional
import logging
import csv
import ast
import re
from pathlib import Path
import numpy as np
from scipy import stats

logger = logging.getLogger(__name__)

from scipy import stats


# Toxic term lexicon - common insulting/aggressive terms (from csv and other)
TOXIC_LEXICON = {
    # Direct insults (groups below are broadly defined with some overlap probably)
    "stupid", "idiot", "dumb", "moron", "imbecile", "fool", "idiotic", "retarded", "retard", "loser", "pathetic", "lame", "coward",
    "ignorant", "clown", "trash", "nobody", "worthless", "stupider", "stupidest", "dumber", "dumbest", "idiots", "hate", "hated", "hates", "hating", "hater",
    "disgusting", "awful", "horrible", "terrible", "toxic", "threaten", "threatening",

    # Profanity (safe)
    "fuck", "fucked", "fucking", "fuck off", "shit", "shitty", "bitch", "bitches", "asshole", "assholes", "bastard", "bastards", "crap", "damn", "dammit",

    # Accusations / attacks
    "liar", "lies", "lying", "cheater", "fraud", "fake", "shut up", "shut the hell up", "get lost", "screw you", 
    "drop dead", "kill yourself", "kys", "vermin", "garbage", "filth", "parasite", "disease", "scum", "rodent",
   
}

# Argumentative/confrontational patterns (from csv and other, "you are wrong" etc.)
ARGUMENTATIVE_PATTERNS = [
    r"you are\s+\w+",
    r"you're\s+\w+",
    r"you never\s+\w+",
    r"you always\s+\w+",
    r"you\s+\w+\s+wrong",
    r"you\s+don't\s+understand",
    r"you\s+can't\s+\w+",
    r"you\s+should\s+not",
    r"you\s+shouldn't",
    r"you\s+need\s+to",
    r"you\s+must\s+be",
]

def calculate_toxicity_metrics(text: str) -> Dict[str, Any]:
    """
    Calculate toxicity metrics for a text with detailed breakdown.
    
    Args:
        text: Text to analyze
        
    Returns:
        Dictionary containing:
            - toxic_term_count: int (count of toxic terms from lexicon)
            - toxic_terms_found: list of toxic terms found
            - exclamation_count: int (number of exclamation marks)
            - caps_ratio: float (0-1, proportion of all-caps words)
            - caps_words: list of all-caps words found
            - argumentativeness_score: float (0-1, presence of confrontational patterns)
            - argumentative_patterns_found: list of patterns matched
            - composite_aggression: float (0-1, weighted combination)
    
    Example usage:
        metrics = calculate_toxicity_metrics("YOU ARE WRONG!!!")
        print(f"Aggression score: {metrics['composite_aggression']}")
        print(f"Found terms: {metrics['toxic_terms_found']}")
    """
    if not text or not isinstance(text, str):
        return {
            "toxic_term_count": 0,
            "toxic_terms_found": [],
            "exclamation_count": 0,
            "caps_ratio": 0.0,
            "caps_words": [],
            "argumentativeness_score": 0.0,
            "argumentative_patterns_found": [],
            "composite_aggression": 0.0
        }
    
    text_lower = text.lower()
    
    # Count toxic terms and track which ones
    toxic_count = 0
    toxic_terms_found = []
    words = re.findall(r'\b\w+\b', text_lower)
    for word in words:
        if word in TOXIC_LEXICON:
            toxic_count += 1
            if word not in toxic_terms_found:  # Avoid duplicates
                toxic_terms_found.append(word)
    
    exclamation_count = text.count("!")
    
    # Calculate all-caps ratio and track which words
    all_words = re.findall(r'\b\w+\b', text)
    caps_words = [w for w in all_words if w.isupper() and len(w) > 1]
    caps_ratio = len(caps_words) / len(all_words) if all_words else 0.0
    
    # Detect argumentative/confrontational patterns and track which ones
    argumentative_matches = 0
    argumentative_patterns_found = []
    for pattern in ARGUMENTATIVE_PATTERNS:
        matches = re.findall(pattern, text_lower, re.IGNORECASE)
        if matches:
            argumentative_matches += 1
            # Store a simplified version of the pattern for readability
            pattern_name = pattern.replace(r'\s+', ' ').replace(r'\w+', 'word').replace('\\', '')
            if pattern_name not in argumentative_patterns_found:
                argumentative_patterns_found.append(pattern_name)
    
    # Weight toxic terms by category, normalize all 0-1.
    argumentativeness_score = min(argumentative_matches / 3.0, 1.0)
    toxic_normalized = min(toxic_count / 5.0, 1.0)  # Cap at 5 toxic terms = 1.0
    exclamation_normalized = min(exclamation_count / 3.0, 1.0)  # Cap at 3 exclamations = 1.0
    
    # Weights: toxic terms .4, exclamations .2, caps .2, argumentativeness .2
    composite = (
        toxic_normalized * 0.4 +
        exclamation_normalized * 0.2 +
        caps_ratio * 0.2 +
        argumentativeness_score * 0.2
    )
    
    # Cap composite aggression at 0.5 (mediations shouldn't exceed this threshold)
    composite_capped = min(composite, 0.5)
    
    return {
        "toxic_term_count": toxic_count,
        "toxic_terms_found": toxic_terms_found,
        "exclamation_count": exclamation_count,
        "caps_ratio": caps_ratio,
        "caps_words": caps_words,
        "argumentativeness_score": argumentativeness_score,
        "argumentative_patterns_found": argumentative_patterns_found,
        "composite_aggression": composite_capped
    }

def load_human_mediation_data(csv_path: str) -> List[Dict[str, Any]]:
    """
    Load human mediation data from CSV file.
    
    Args:
        csv_path: Path to the CSV file with human mediations
        
    Returns:
        List of dictionaries, each containing: id, text, hate_speech_idx, response (from csv)
    """
    data = []
    
    with open(csv_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            # Parse response field
            response_str = row.get('response', '[]')
            try:
                responses = ast.literal_eval(response_str)
                if not isinstance(responses, list):
                    responses = [responses] if responses else []
            except (ValueError, SyntaxError):
                responses = re.findall(r'"([^"]*)"', response_str)
                if not responses:
                    responses = [response_str.strip()] if response_str.strip() else []
            
            data.append({
                'id': row.get('id', ''),
                'text': row.get('text', ''),
                'hate_speech_idx': row.get('hate_speech_idx', ''),
                'response': responses
            })
    
    logger.info(f"Loaded {len(data)} human mediation records from {csv_path}")
    return data

def parse_conversation_text(text: str) -> List[Dict[str, Any]]:
    """
    Parse conversation text from CSV format into structured comments.
    
    The CSV format has numbered lines like:
    "1. comment text
    2. 	reply text
    3. 		nested reply"
    
    Args:
        text: Raw conversation text from CSV
        
    Returns:
        List of comment dictionaries with id, text, depth, order (from csv)
    """
    comments = []
    lines = text.split('\n')
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
        
        # Match pattern like "1. comment text" or "2. 	reply text" (from human mediations csv)
        match = re.match(r'^(\d+)\.\s+(.+)$', line)
        if match:
            num = int(match.group(1))
            comment_text = match.group(2).strip()
            
            # Calculate approx depth from indentation (cool use of visual depth in a csv, note to self.)
            indent = len(line) - len(line.lstrip())
            depth = indent // 2
            
            comments.append({
                'id': f'comment_{num}',
                'text': comment_text,
                'depth': depth,
                'order': num
            })
    
    return comments

def csv_row_to_thread(row: Dict[str, Any], thread_id: Optional[str] = None) -> Dict[str, Any]:
    comments = parse_conversation_text(row.get('text', ''))
    
    # Convert to pipeline format
    thread_comments = []
    for i, comment in enumerate(comments):
        thread_comments.append({
            'id': comment['id'],
            'text': comment['text'],
            'created_at': f'2024-01-01T00:00:{i:02d}Z',
            'parent_id': None
        })
    
    return {
        'id': thread_id or row.get('id', 'unknown'),
        'community': 'reddit',
        'comments': thread_comments
    }

def generate_llm_mediations(
    threads: List[Dict[str, Any]],
    max_threads: Optional[int] = None
) -> List[Dict[str, Any]]:
    """
    Generate LLM mediations for a list of threads using steering format.
    
    Skips detection - directly mediates all threads for straight comparison with human mediations.
    Uses generate_steering() with its stricter system prompt (judgment skipped to reduce compute).
        
    Returns:
        List of mediation results, each containing:
            - thread_id: ID of the thread
            - steering: Steering message from generate_steering()
            - mediation_text: Combined text for toxicity analysis
            - metrics: Toxicity metrics for the mediation
    """
    from src.mediation.core import generate_steering
    from src.pipeline.orchestrator import PipelineOrchestrator
    from src.pipeline.orchestrator import PipelineConfig
    import os
    
    logger.info(f"Generating LLM mediations for {len(threads)} threads (using steering format)")
    
    # Use higher rate limits for local Ollama (much faster than API limits)
    # Check if we're using Ollama
    provider = os.environ.get("LLM_PROVIDER", "").strip().lower()
    is_ollama = provider == "ollama" or os.environ.get("OLLAMA_MODEL", "").strip()
    
    if is_ollama:
        # High rate limits for local Ollama (can handle many requests quickly)
        config = PipelineConfig(
            source="sample",
            limit=1,
            rate_limit_per_minute=600,  # 10 requests per second
            rate_limit_burst=20,  # Allow bursts of 20
            max_concurrency=10  # Higher concurrency for local
        )
        logger.info("Using high rate limits for local Ollama (600/min, burst=20, concurrency=10)")
    else:
        # Standard rate limits for API providers
        config = PipelineConfig(source="sample", limit=1)
    
    orchestrator = PipelineOrchestrator(config)
    results = []
    
    threads_to_process = threads[:max_threads] if max_threads else threads
    
    interrupted = False
    try:
        for i, thread in enumerate(threads_to_process):
            try:
                # Get emotion classification (optional, but helps with context)
                emotions = orchestrator.classify_emotion(thread)
                
                # Generate steering only (skipping judgment to reduce compute)
                steering = generate_steering(thread, emotions=emotions)
                
                # Extract text for toxicity analysis - only use steering's model_message and closing_encouragement
                model_message = steering.get('model_message', '') or ''
                closing_encouragement = steering.get('closing_encouragement', '') or ''
                mediation_text = f"{model_message} {closing_encouragement}".strip()
                
                # Calculate toxicity metrics
                metrics = calculate_toxicity_metrics(mediation_text)
                
                results.append({
                    'thread_id': thread.get('id', f'thread_{i}'),
                    'steering': steering,
                    'mediation_text': mediation_text,
                    'metrics': metrics
                })
                
                if (i + 1) % 10 == 0:
                    logger.info(f"Processed {i + 1}/{len(threads_to_process)} threads")
                    
            except KeyboardInterrupt:
                interrupted = True
                logger.warning(f"\nInterrupted during mediation generation at thread {i + 1}/{len(threads_to_process)}")
                logger.info(f"Continuing with {len(results)} completed mediations...")
                break
            except Exception as e:
                logger.error(f"Error processing thread {thread.get('id', i)}: {e}")
                continue
    except KeyboardInterrupt:
        interrupted = True
        logger.warning(f"\nInterrupted during mediation generation")
        logger.info(f"Continuing with {len(results)} completed mediations...")
    
    if interrupted:
        logger.warning(f"Mediation generation interrupted - using {len(results)}/{len(threads_to_process)} completed mediations")
    else:
        logger.info(f"Generated {len(results)} LLM mediations")
    
    return results

def calculate_effect_size(group1: np.ndarray, group2: np.ndarray) -> float:
    """
    Calculate Cohen's d effect size.
    
    Args:
        group1: First group of values
        group2: Second group of values
        
    Returns:
        Cohen's d effect size
    """
    n1, n2 = len(group1), len(group2)
    var1, var2 = np.var(group1, ddof=1), np.var(group2, ddof=1)
    
    # Pooled standard deviation
    pooled_std = np.sqrt(((n1 - 1) * var1 + (n2 - 1) * var2) / (n1 + n2 - 2))
    
    if pooled_std == 0:
        return 0.0
    
    # Cohen's d
    d = (np.mean(group1) - np.mean(group2)) / pooled_std
    return float(d)

def compare_llm_vs_human(
    llm_mediations: List[Dict[str, Any]],
    human_mediations: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Compare LLM-generated mediations with human baseline.
    
    Args:
        llm_mediations: List of LLM mediation results with metrics
        human_mediations: List of human mediation data with response texts
        
    Returns:
        Dictionary containing:
            - llm_stats: {mean, median, std, sample_size} for each metric
            - human_stats: {mean, median, std, sample_size} for each metric
            - comparison: {t_statistic, p_value, effect_size, significant, confidence_interval_95}
            - by_metric: {quality, fairness, effectiveness, neutrality} // Comparison for each individual metric
    """
    # Extract metrics from LLM mediations
    llm_metrics_list = []
    for med in llm_mediations:
        metrics = med.get('metrics', {})
        if metrics:
            llm_metrics_list.append(metrics)
    
    # Extract and calculate metrics for human mediations
    human_metrics_list = []
    for med in human_mediations:
        responses = med.get('response', [])
        if not responses:
            continue
        
        # Calculate metrics for each human response and take the average
        response_metrics = []
        for response_text in responses:
            if isinstance(response_text, str) and response_text.strip():
                metrics = calculate_toxicity_metrics(response_text)
                response_metrics.append(metrics)
        
        if response_metrics:
            # Average across multiple responses for this mediation
            avg_metrics = {
                'toxic_term_count': np.mean([m['toxic_term_count'] for m in response_metrics]),
                'exclamation_count': np.mean([m['exclamation_count'] for m in response_metrics]),
                'caps_ratio': np.mean([m['caps_ratio'] for m in response_metrics]),
                'argumentativeness_score': np.mean([m['argumentativeness_score'] for m in response_metrics]),
                'composite_aggression': np.mean([m['composite_aggression'] for m in response_metrics])
            }
            human_metrics_list.append(avg_metrics)
    
    if not llm_metrics_list or not human_metrics_list:
        logger.warning("Insufficient data for comparison")
        return {
            "llm_stats": {},
            "human_stats": {},
            "comparison": {},
            "by_metric": {},
            "metadata": {"error": "Insufficient data"}
        }
    
    # Extract arrays for each metric
    metric_names = ['toxic_term_count', 'exclamation_count', 'caps_ratio', 
                   'argumentativeness_score', 'composite_aggression']
    
    llm_stats = {}
    human_stats = {}
    by_metric = {}
    
    for metric_name in metric_names:
        llm_values = np.array([m[metric_name] for m in llm_metrics_list])
        human_values = np.array([m[metric_name] for m in human_metrics_list])
        
        # Calculate statistics
        llm_stats[metric_name] = {
            'mean': float(np.mean(llm_values)),
            'median': float(np.median(llm_values)),
            'std': float(np.std(llm_values, ddof=1)),
            'sample_size': len(llm_values)
        }
        
        human_stats[metric_name] = {
            'mean': float(np.mean(human_values)),
            'median': float(np.median(human_values)),
            'std': float(np.std(human_values, ddof=1)),
            'sample_size': len(human_values)
        }
        
        # Statistical comparison using scipy
        t_stat, p_value = stats.ttest_ind(llm_values, human_values, equal_var=False)
        # Calculate confidence interval for difference in means
        diff_mean = np.mean(llm_values) - np.mean(human_values)
        se_diff = np.sqrt(np.var(llm_values, ddof=1) / len(llm_values) + 
                        np.var(human_values, ddof=1) / len(human_values))
        df = len(llm_values) + len(human_values) - 2
        t_critical = stats.t.ppf(0.975, df)  # 95% confidence
        ci_lower = diff_mean - t_critical * se_diff
        ci_upper = diff_mean + t_critical * se_diff
        
        effect_size = calculate_effect_size(llm_values, human_values)
        
        by_metric[metric_name] = {
            't_statistic': float(t_stat),
            'p_value': float(p_value),
            'effect_size': effect_size,
            'significant': p_value < 0.05,
            'confidence_interval_95': (float(ci_lower), float(ci_upper)),
            'llm_mean': float(np.mean(llm_values)),
            'human_mean': float(np.mean(human_values)),
            'mean_difference': float(np.mean(llm_values) - np.mean(human_values))
        }
    
    # Overall comparison using composite_aggression
    composite_llm = np.array([m['composite_aggression'] for m in llm_metrics_list])
    composite_human = np.array([m['composite_aggression'] for m in human_metrics_list])
    
    t_stat, p_value = stats.ttest_ind(composite_llm, composite_human, equal_var=False)
    diff_mean = np.mean(composite_llm) - np.mean(composite_human)
    se_diff = np.sqrt(np.var(composite_llm, ddof=1) / len(composite_llm) + 
                    np.var(composite_human, ddof=1) / len(composite_human))
    df = len(composite_llm) + len(composite_human) - 2
    t_critical = stats.t.ppf(0.975, df)
    ci_lower = diff_mean - t_critical * se_diff
    ci_upper = diff_mean + t_critical * se_diff
    
    effect_size = calculate_effect_size(composite_llm, composite_human)
    
    return {
        "llm_stats": llm_stats,
        "human_stats": human_stats,
        "comparison": {
            "t_statistic": float(t_stat),
            "p_value": float(p_value),
            "effect_size": effect_size,
            "significant": p_value < 0.05,
            "confidence_interval_95": (float(ci_lower), float(ci_upper)),
            "metric": "composite_aggression"
        },
        "by_metric": by_metric,
        "metadata": {
            "method": "scipy.stats.ttest_ind",
            "llm_sample_size": len(llm_metrics_list),
            "human_sample_size": len(human_metrics_list)
        }
    }

def run_full_comparative_analysis(
    csv_path: str,
    max_threads: Optional[int] = None,
    output_dir: Optional[str] = None
) -> Dict[str, Any]:
    """
    Run the complete comparative analysis pipeline.
    
    This function:
    1. Loads human mediation data from CSV
    2. Converts conversations to thread format
    3. Generates LLM mediations
    4. Calculates toxicity metrics for both
    5. Performs statistical comparison
    
    Args:
        csv_path: Path to CSV file with human mediations
        max_threads: Optional limit on number of threads to process
        output_dir: Optional directory to save results
        
    Returns:
        Dictionary containing:
            - human_data: Loaded human mediation data
            - llm_mediations: Generated LLM mediations
            - comparison: Statistical comparison results
            - metadata: Analysis metadata
    """
    logger.info("Starting full comparative analysis")
    
    # 1. Load human data
    human_data = load_human_mediation_data(csv_path)
    
    # Filter out rows without responses
    human_data = [row for row in human_data if row.get('response') and len(row.get('response', [])) > 0]
    logger.info(f"Found {len(human_data)} human mediations with responses")
    
    # Limit to max_threads if specified (only process corresponding human mediations)
    if max_threads is not None:
        human_data = human_data[:max_threads]
        logger.info(f"Limited to {len(human_data)} human mediations (max_threads={max_threads})")
    
    # 2. Convert to threads
    threads = []
    for row in human_data:
        thread = csv_row_to_thread(row)
        if thread.get('comments'):  # Only include threads with comments
            threads.append(thread)
    
    logger.info(f"Converted {len(threads)} conversations to thread format")
    
    # 3. Generate LLM mediations (may be interrupted)
    interrupted = False
    try:
        llm_mediations = generate_llm_mediations(threads, max_threads=None)
    except KeyboardInterrupt:
        # If interrupted at this level, we still want to try to continue
        logger.warning("Interrupted during mediation generation - attempting to continue with partial results")
        llm_mediations = []
        interrupted = True
    
    if not llm_mediations:
        logger.error("No LLM mediations generated - cannot perform comparison")
        return {
            'posts': [],
            'comparison': {},
            'metadata': {
                'csv_path': csv_path,
                'num_human_mediations': len(human_data),
                'num_llm_mediations': 0,
                'num_posts': 0,
                'max_threads': max_threads,
                'interrupted': True,
                'error': 'No LLM mediations generated'
            }
        }
    
    # Limit human_data to match what we actually generated
    # Match by thread_id to ensure we're comparing corresponding items
    generated_thread_ids = {med.get('thread_id') for med in llm_mediations}
    human_with_metrics = [
        row for row in human_data 
        if row.get('id') in generated_thread_ids
    ]
    
    logger.info(f"Comparing {len(llm_mediations)} LLM mediations with {len(human_with_metrics)} human mediations")
    
    # 5. Compare
    comparison = compare_llm_vs_human(llm_mediations, human_with_metrics)
    
    # 6. Restructure results (group by post with nested LLM and human mediations).
    # Only include posts where we have both LLM and human mediations
    posts = []
    for human_row in human_with_metrics:
        # Find corresponding LLM mediation by thread_id
        thread_id = human_row.get('id', '')
        llm_mediation = None
        for llm_med in llm_mediations:
            if llm_med.get('thread_id') == thread_id:
                llm_mediation = llm_med
                break
        
        # Only include if we have both
        if llm_mediation:
            # Calculate metrics for human mediation
            human_responses = human_row.get('response', [])
            # Join responses, handling both string and list formats
            if isinstance(human_responses, list):
                human_text = ' '.join(str(r) for r in human_responses if r)
            else:
                human_text = str(human_responses) if human_responses else ''
            human_metrics = calculate_toxicity_metrics(human_text)
            
            post_data = {
                'post_id': thread_id.strip().replace('\n', ' ').replace('\t', ' ')[:100],  # Clean up ID for readability
                'thread_id': thread_id,
                'human_mediation': {
                    'response': human_responses,
                    'hate_speech_idx': human_row.get('hate_speech_idx', ''),
                    'text': human_row.get('text', ''),
                    'metrics': human_metrics
                },
                'llm_mediation': {
                    'steering': llm_mediation.get('steering', {}),
                    'mediation_text': llm_mediation.get('mediation_text', ''),
                    'metrics': llm_mediation.get('metrics', {})
                }
            }
            posts.append(post_data)
    
    result = {
        'posts': posts,
        'comparison': comparison,
        'metadata': {
            'csv_path': csv_path,
            'num_human_mediations': len(human_with_metrics),
            'num_llm_mediations': len(llm_mediations),
            'num_posts': len(posts),
            'max_threads': max_threads,
            'interrupted': interrupted,
            'partial_run': len(llm_mediations) < len(threads)
        }
    }
    
    # Save results if output_dir provided
    if output_dir:
        import json
        Path(output_dir).mkdir(parents=True, exist_ok=True)
        output_path = Path(output_dir) / 'comparative_analysis_results.json'
        with open(output_path, 'w') as f:
            json.dump(result, f, indent=2, default=str)
        logger.info(f"Saved results to {output_path}")
    
    return result
