#!/usr/bin/env python3
"""
Generate Full Mediation Dataset

Generates 100+ mediations (judgment + steering) for all threads.
This creates the complete dataset that James will use for evaluation.

Author: Koosha Pari
Date: November 2025
"""

import sys
import json
import logging
from pathlib import Path
from typing import List, Dict, Any, Tuple, Optional
import os

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.mediation.core import generate_judgment, generate_steering
from src.emotion.flame_war_emotion import analyze_thread_emotions
from src.data.adapters.test_data_loader import load_threads_from_directory
from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def load_threads(input_file: str = "data/emotion_annotated_100.jsonl") -> List[Dict[str, Any]]:
    """Load threads from JSONL file."""
    threads = []
    
    if not Path(input_file).exists():
        logger.error(f"Input file not found: {input_file}")
        logger.info("Attempting to load from HuggingFace dataset instead...")
        
        try:
            from src.data.adapters import get_threads_hf
            threads = get_threads_hf(limit=100)
            logger.info(f"Loaded {len(threads)} threads from HuggingFace")
            return threads
        except Exception as e:
            logger.error(f"Failed to load from HuggingFace: {e}")
            return []
    
    with open(input_file, 'r', encoding='utf-8') as f:
        for line in f:
            if line.strip():
                threads.append(json.loads(line))
    
    logger.info(f"Loaded {len(threads)} threads from {input_file}")
    return threads


def load_threads_from_dir(input_dir: str) -> List[Dict[str, Any]]:
    """Load threads from custom Test_Data directory."""
    threads = load_threads_from_directory(input_dir)
    logger.info(f"Loaded {len(threads)} threads from {input_dir}")
    return threads


def _build_children_index(comments: List[Dict[str, Any]]) -> Dict[Optional[int], List[int]]:
    by_parent: Dict[Optional[int], List[int]] = {}
    for c in comments:
        parent = c.get("parent_tree_index")
        child = c.get("tree_index")
        if child is None:
            # Fall back to positional index if tree_index unavailable
            child = comments.index(c)
        by_parent.setdefault(parent, []).append(child)
    return by_parent


def _collect_descendants(root_idx: int, children_map: Dict[Optional[int], List[int]]) -> List[int]:
    stack = [root_idx]
    seen = set()
    ordered: List[int] = []
    while stack:
        cur = stack.pop()
        if cur in seen:
            continue
        seen.add(cur)
        ordered.append(cur)
        for ch in children_map.get(cur, []):
            if ch not in seen:
                stack.append(ch)
    return ordered


def partition_threads_by_top_reply(threads: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Split each thread into subthreads rooted at each top-level reply."""
    out: List[Dict[str, Any]] = []
    for t in threads:
        comments = t.get("comments") or []
        if not comments:
            continue
        children_map = _build_children_index(comments)
        # Top-level replies have parent_tree_index == None
        roots = [c for c in comments if c.get("parent_tree_index") is None]
        if not roots:
            # Fallback: treat whole thread as one unit
            out.append(t)
            continue
        # Build a lookup from tree_index to comment
        by_tree_index = {c.get("tree_index"): c for c in comments}
        for root in roots:
            r_idx = root.get("tree_index")
            if r_idx is None:
                continue
            subtree_indices = set(_collect_descendants(r_idx, children_map))
            # Preserve chronological order from input list
            sub_comments = [c for c in comments if (c.get("tree_index") in subtree_indices)]
            sub = {
                "id": f"{t.get('id')}#root-{r_idx}",
                "community": t.get("community"),
                "title": t.get("title"),
                "post_text": t.get("post_text"),
                "comments": sub_comments,
                "metadata": {
                    "parent_thread_id": t.get("id"),
                    "root_tree_index": r_idx,
                    "root_comment_id": root.get("id"),
                }
            }
            out.append(sub)
    return out


def generate_mediations(
    threads: List[Dict[str, Any]],
    limit: int = 100,
    include_emotions: bool = True,
    *,
    context_window_chars: Optional[int] = None,
    summarize_overflow: Optional[bool] = None,
    summary_target_chars: Optional[int] = None,
    detect_first: bool = False
) -> List[Dict[str, Any]]:
    """
    Generate mediations for all threads.
    
    Args:
        threads: List of conversation threads
        limit: Maximum number to process
        include_emotions: Whether to analyze emotions first
        context_window_chars: Max size for formatted context (chars)
        summarize_overflow: Summarize when over window (post-level only)
        summary_target_chars: Target summary size (chars)
        
    Returns:
        List of mediation results
    """
    mediations = []
    skipped = 0
    orch: Optional[PipelineOrchestrator] = None
    if detect_first:
        orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    total = min(len(threads), limit)
    
    logger.info(f"Generating mediations for {total} threads...")
    logger.info("This may take 30-60 minutes due to LLM API calls")
    
    try:
        for i, thread in enumerate(threads[:limit]):
            thread_id = thread.get("id", f"thread_{i}")
            logger.info(f"Processing {i+1}/{total}: {thread_id}")
            
            try:
                det_result: Optional[Dict[str, Any]] = None
                # Optional early detection gate
                if orch is not None:
                    try:
                        det = orch.detect(thread)
                        det_result = det
                        if not bool(det.get("is_flame_war", False)):
                            skipped += 1
                            logger.info(f"  Skip: Not a flame war (score={det.get('score')})")
                            continue
                        # Print ensemble metrics when proceeding
                        sig = det.get("signals", {}) or {}
                        logger.info(
                            "  Flame war detected: (score=%.3f | heur=%.3f llm=%.3f tox=%.3f)",
                            float(det.get("score", 0.0)),
                            float(sig.get("heuristic_score", 0.0)),
                            float(sig.get("llm_score", 0.0)),
                            float(sig.get("toxicity_score", 0.0)),
                        )
                    except Exception as e:
                        det_result = {"error": str(e)}
                        logger.warning(f"Detection failed for {thread_id}, proceeding without gate: {e}")
                # Optionally analyze emotions first
                emotions = None
                if include_emotions:
                    try:
                        emotions = analyze_thread_emotions(thread)
                    except Exception as e:
                        logger.warning(f"Emotion analysis failed for {thread_id}: {e}")
                
                # Generate judgment
                logger.info(f"  Generating judgment...")
                judgment = generate_judgment(
                    thread, emotions=emotions,
                    context_window_chars=context_window_chars,
                    summarize_overflow=summarize_overflow,
                    summary_target_chars=summary_target_chars,
                )
                # Summarize judgment result to console
                if isinstance(judgment, dict) and "error" not in judgment:
                    verdict = judgment.get("verdict")
                    rationale = (judgment.get("rationale") or "") if isinstance(judgment.get("rationale"), str) else ""
                    issues = judgment.get("key_issues") or []
                    logger.info(
                        "  Judgment: verdict=%s | rationale_len=%d | key_issues=%d",
                        str(verdict),
                        len(rationale),
                        len(issues) if isinstance(issues, list) else 0,
                    )
                else:
                    logger.error("  Judgment error: %s", (judgment or {}).get("error"))
                
                # Generate steering
                logger.info(f"  Generating steering...")
                steering = generate_steering(
                    thread, emotions=emotions,
                    context_window_chars=context_window_chars,
                    summarize_overflow=summarize_overflow,
                    summary_target_chars=summary_target_chars,
                )
                # Summarize steering result to console
                if isinstance(steering, dict) and "error" not in steering:
                    steps = steering.get("de_escalation_steps") or []
                    model_msg = (steering.get("model_message") or "") if isinstance(steering.get("model_message"), str) else ""
                    logger.info(
                        "  Steering: steps=%d | model_message_len=%d",
                        len(steps) if isinstance(steps, list) else 0,
                        len(model_msg),
                    )
                else:
                    logger.error("  Steering error: %s", (steering or {}).get("error"))
                
                # Combine results
                mediation: Dict[str, Any] = {
                    "thread_id": thread_id,
                    "judgment": judgment,
                    "steering": steering,
                    "emotions": emotions if include_emotions else None
                }
                if detect_first and isinstance(det_result, dict):
                    mediation["detection"] = det_result
                
                mediations.append(mediation)
                logger.info(f"  OK: Completed {thread_id}")
                
            except Exception as e:
                logger.error(f"  X: Failed to generate mediation for {thread_id}: {e}")
                # Continue with next thread
                continue
    except KeyboardInterrupt:
        logger.info("Interrupt received. Stopping early and returning partial mediations (%d/%d).", len(mediations), total)
        # fall-through to return partial list
    
    if detect_first:
        logger.info(f"OK: Generated {len(mediations)} mediations (skipped {skipped} non-flame threads)")
    else:
        logger.info(f"OK: Generated {len(mediations)} mediations")
    return mediations


def save_mediations(mediations: List[Dict[str, Any]], output_file: str):
    """Save mediations to JSONL file."""
    Path(output_file).parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_file, 'w', encoding='utf-8') as f:
        for mediation in mediations:
            f.write(json.dumps(mediation) + '\n')
    
    logger.info(f"OK: Saved {len(mediations)} mediations to {output_file}")
    
    # Print statistics
    file_size = Path(output_file).stat().st_size / 1024  # KB
    logger.info(f"File size: {file_size:.1f} KB")


def export_json_array(jsonl_path: str) -> str:
    """Convert a JSONL mediations file to a single JSON array with required fields."""
    src_path = Path(jsonl_path)
    if not src_path.exists():
        return ""
    out_path = src_path.with_suffix(".json")
    rows: List[Dict[str, Any]] = []
    with src_path.open("r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
                rows.append(
                    {
                        "post_id": obj.get("thread_id"),
                        "judgment": obj.get("judgment"),
                        "steering": obj.get("steering"),
                    }
                )
            except Exception:
                continue
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
    logger.info(f"OK: Exported JSON array to {out_path}")
    return str(out_path)


def _schema_ok_judgment(d: Dict[str, Any]) -> bool:
    required = {"core_disagreement", "side_a_analysis", "side_b_analysis", "verdict", "rationale", "key_issues", "recommended_action"}
    return isinstance(d, dict) and all(k in d for k in required)


def _schema_ok_steering(d: Dict[str, Any]) -> bool:
    required = {"emotion_acknowledgment", "common_ground", "reframe", "de_escalation_steps", "model_message", "closing_encouragement"}
    return isinstance(d, dict) and all(k in d for k in required)


def validate_mediations_file(jsonl_path: str, threads: List[Dict[str, Any]], strict: bool = True) -> Tuple[int, int]:
    """Validate structure and linkage of generated mediations."""
    thread_ids = {t.get("id") for t in threads if isinstance(t, dict)}
    ok = 0
    bad = 0
    with Path(jsonl_path).open("r", encoding="utf-8") as f:
        for lineno, line in enumerate(f, start=1):
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
            except Exception:
                logger.error("Invalid JSON at line %d", lineno)
                bad += 1
                continue
            tid = obj.get("thread_id")
            if tid not in thread_ids:
                logger.warning("Unknown thread_id at line %d: %s", lineno, tid)
            j = obj.get("judgment")
            s = obj.get("steering")
            if not isinstance(j, dict) or not isinstance(s, dict):
                logger.error("Missing judgment/steering at line %d", lineno)
                bad += 1
                continue
            if strict:
                if not _schema_ok_judgment(j) or not _schema_ok_steering(s):
                    logger.error("Schema mismatch at line %d", lineno)
                    bad += 1
                    continue
            # Linkage check: metadata thread_id (if present) should match
            j_tid = (j.get("metadata") or {}).get("thread_id")
            s_tid = (s.get("metadata") or {}).get("thread_id")
            if j_tid and tid and j_tid != tid:
                logger.warning("Judgment metadata.thread_id != thread_id at line %d", lineno)
            if s_tid and tid and s_tid != tid:
                logger.warning("Steering metadata.thread_id != thread_id at line %d", lineno)
            ok += 1
    logger.info("Validation complete: %d OK, %d invalid", ok, bad)
    return ok, bad


def main():
    """Main execution."""
    import argparse
    
    parser = argparse.ArgumentParser(description="Generate full mediation dataset")
    parser.add_argument("--input", default="data/emotion_annotated_100.jsonl", help="Input threads file (JSONL)")
    parser.add_argument("--input-dir", default=None, help="Directory of Test_Data dataset (overrides --input)")
    parser.add_argument("--output", default="data/mediations.jsonl", help="Output mediations file")
    parser.add_argument("--limit", type=int, default=100, help="Number of threads to process")
    parser.add_argument("--no-emotions", action="store_true", help="Skip emotion analysis")
    parser.add_argument("--mediation-level", choices=["post", "per_top_reply"], default=os.environ.get("MEDIATION_LEVEL", "post"), help="Mediation granularity")
    parser.add_argument("--context-window-chars", type=int, default=int(os.environ.get("MEDIATION_CONTEXT_WINDOW_CHARS", "14000")), help="Context window size (chars)")
    parser.add_argument("--summary-target-chars", type=int, default=int(os.environ.get("MEDIATION_SUMMARY_TARGET_CHARS", "4000")), help="Target size for summaries (chars)")
    parser.add_argument("--no-summarize-overflow", action="store_true", help="Disable summarization when over window")
    parser.add_argument("--validate", action="store_true", help="Validate JSONL output before JSON export")
    parser.add_argument("--detect-first", action="store_true", default=(os.environ.get("MEDIATION_DETECT_FIRST", "").strip().lower() in ("1", "true", "yes")), help="Run flame war detection and skip non-flame threads/posts")
    
    args = parser.parse_args()
    
    # Load threads
    if args.input_dir:
        threads = load_threads_from_dir(args.input_dir)
    else:
        threads = load_threads(args.input)
    if not threads:
        logger.error("No threads loaded. Exiting.")
        sys.exit(1)
    
    # Optional partitioning
    if args.mediation_level == "per_top_reply":
        logger.info("Partitioning threads by top-level replies...")
        threads = partition_threads_by_top_reply(threads)
        logger.info("Partitioned into %d subthreads", len(threads))
    
    # Generate mediations
    mediations = generate_mediations(
        threads,
        limit=args.limit,
        include_emotions=not args.no_emotions,
        context_window_chars=args.context_window_chars,
        summarize_overflow=not args.no_summarize_overflow,
        summary_target_chars=args.summary_target_chars,
        detect_first=bool(args.detect_first),
    )
    
    if not mediations:
        logger.error("No mediations generated. Exiting.")
        sys.exit(1)
    
    # Save results
    save_mediations(mediations, args.output)
    
    # Validate before exporting JSON array
    if args.validate or os.environ.get("MEDIATION_VALIDATION_STRICT", "").strip().lower() in ("1", "true", "yes"):
        validate_mediations_file(args.output, threads, strict=True)
    # Post-process into JSON array for deliverable
    export_json_array(args.output)
    
    logger.info("=" * 80)
    logger.info("MEDIATION GENERATION COMPLETE")
    logger.info(f"Generated: {len(mediations)} mediations")
    logger.info(f"Output: {args.output}")
    logger.info("=" * 80)


if __name__ == "__main__":
    main()

