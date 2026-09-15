#!/usr/bin/env python3
"""
Generate Full User Simulation Dataset

Simulates user responses to mediations and calculates toxicity reduction.
This creates the complete dataset for comparative analysis.

Author: Koosha Pari
Date: November 2025
"""

import sys
import json
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.simulation.user_simulator import (
    simulate_response,
    calculate_toxicity_reduction,
    infer_persona
)
from src.detection.heuristics import score_text

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def load_jsonl(file_path: str) -> List[Dict[str, Any]]:
    """Load data from JSONL file."""
    data = []
    
    if not Path(file_path).exists():
        logger.error(f"File not found: {file_path}")
        return []
    
    with open(file_path, 'r', encoding='utf-8') as f:
        for line in f:
            if line.strip():
                data.append(json.loads(line))
    
    logger.info(f"Loaded {len(data)} entries from {file_path}")
    return data


def generate_simulations(
    threads: List[Dict[str, Any]],
    mediations: List[Dict[str, Any]],
    roles: List[str] = ["aggressor", "victim"],
    *,
    incremental_output: Optional[str] = None,
    flush_every: int = 1,
) -> List[Dict[str, Any]]:
    """
    Generate user simulations for all mediations.
    
    Args:
        threads: Original conversation threads
        mediations: Generated mediations
        roles: Participant roles to simulate
        incremental_output: If provided, append each generated simulation as JSONL
            to this path during processing (auto-created). Useful for resuming and
            preserving work on interrupt.
        flush_every: Flush file buffer every N writes when incremental_output is set.
        
    Returns:
        List of simulation results
    """
    simulations = []
    total = len(mediations)
    
    logger.info(f"Generating simulations for {total} mediations...")
    logger.info("This may take 30-60 minutes due to LLM API calls")
    
    # Prepare incremental output writer if requested
    out_file = None
    writes_since_flush = 0
    try:
        if incremental_output:
            out_path = Path(incremental_output)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            # Start a fresh partial file for this run
            try:
                out_path.unlink()
            except FileNotFoundError:
                pass
            out_file = out_path.open("a", encoding="utf-8")
            logger.info(f"Incremental write enabled → {out_path}")
    except Exception as e:
        logger.warning(f"Failed to initialize incremental output '{incremental_output}': {e}")
        out_file = None
    
    def _select_baseline_reply_text(thread: Dict[str, Any], role: str) -> str:
        """
        Heuristic: choose the most recent comment authored by the likely participant for the role.
        - aggressor: author with highest avg toxicity
        - victim: author with lowest avg toxicity (among authors with at least one message)
        Falls back to the thread's last comment text.
        """
        comments = thread.get("comments") or []
        if not comments:
            return ""

        # Group texts by user
        author_to_texts: Dict[Optional[str], List[str]] = {}
        for c in comments:
            author = c.get("author")
            text = (c.get("text") or "").strip()
            if text:
                author_to_texts.setdefault(author, []).append(text)
        authors = [a for a in author_to_texts.keys() if a is not None]
        pool = authors if authors else list(author_to_texts.keys())
        if not pool:
            return (comments[-1].get("text") or "")

        # Compute avg toxicity per user
        def _avg_tox(a: Optional[str]) -> float:
            texts = author_to_texts.get(a) or []
            if not texts:
                return 0.0
            vals = [score_text(t or "") for t in texts]
            return (sum(vals) / len(vals)) if vals else 0.0
        scored = [(a, _avg_tox(a)) for a in pool]
        if not scored:
            return (comments[-1].get("text") or "")
        if role == "aggressor":
            target_author = max(scored, key=lambda x: x[1])[0]
        else:
            target_author = min(scored, key=lambda x: x[1])[0]
        # Most recent comment by target author
        for c in reversed(comments):
            if c.get("author") == target_author:
                t = (c.get("text") or "").strip()
                if t:
                    return t
        return (comments[-1].get("text") or "")
    
    try:
        for i, mediation in enumerate(mediations):
            thread_id = mediation.get("thread_id")
            logger.info(f"Processing {i+1}/{total}: {thread_id}")
            
            # Find corresponding thread
            thread = next((t for t in threads if t.get("id") == thread_id), None)
            if not thread:
                logger.warning(f"  Thread not found for {thread_id}, skipping")
                continue
            
            try:
                comments = thread.get("comments", [])
                
                # Extract conversation context
                last_comment = comments[-1] if comments else {}
                conversation_context = {
                    "thread_id": thread_id,
                    "community": thread.get("community"),
                    "title": thread.get("title"),
                    "post_text": thread.get("post_text"),
                    "comment_count": len(comments),
                    "last_comment": {
                        "id": last_comment.get("id"),
                        "text": last_comment.get("text", ""),
                        "author": last_comment.get("author"),
                        "created_at": last_comment.get("created_at"),
                    } if last_comment else None,
                    "recent_comments": [
                        {
                            "id": c.get("id"),
                            "text": c.get("text", ""),
                            "author": c.get("author"),
                            "created_at": c.get("created_at"),
                            "parent_id": c.get("parent_id"),
                        }
                        for c in comments[-5:]  # Last 5 comments for context
                    ],
                }
                
                # Accumulate all simulations for this thread
                thread_simulations = {
                    "judgment": {},
                    "steering": {}
                }
                
                # Simulate for both judgment and steering
                for mode in ["judgment", "steering"]:
                    if mode not in mediation:
                        continue
                    
                    mediation_data = mediation[mode]
                    thread_simulations[mode] = {}
                    
                    # Simulate for each role
                    for role in roles:
                        logger.info(f"  Simulating {mode}/{role}...")
                        
                        try:
                            # Simulate response
                            sim_result = simulate_response(
                                thread,
                                mediation_data,
                                role
                            )
                            
                            # Get original next message for comparison (what they would have said without mediation)
                            original_next = _select_baseline_reply_text(thread, role) if comments else ""
                            
                            # The comment being replied to is the last comment (the one that triggered the mediation)
                            # This is different from original_reply - original_reply is what they WOULD say,
                            # comment_being_replied_to is what they're responding TO
                            comment_being_replied_to = None
                            if last_comment:
                                comment_being_replied_to = {
                                    "id": last_comment.get("id"),
                                    "text": last_comment.get("text", ""),
                                    "author": last_comment.get("author"),
                                    "created_at": last_comment.get("created_at"),
                                    "parent_id": last_comment.get("parent_id"),
                                }
                            
                            # Calculate toxicity reduction
                            toxicity = calculate_toxicity_reduction(
                                sim_result.get("simulated_reply", ""),
                                original_next
                            )
                            
                            # Store simulation result
                            thread_simulations[mode][role] = {
                                "simulated_reply": sim_result.get("simulated_reply"),
                                "original_reply": original_next,
                                "comment_being_replied_to": comment_being_replied_to,
                                "persona": sim_result.get("persona"),
                                "emotional_state": sim_result.get("emotional_state"),
                                "receptiveness": sim_result.get("receptiveness"),
                                "toxicity_metrics": toxicity
                            }
                            
                            # Log effectiveness with nuanced details
                            orig = float(toxicity.get("original_toxicity", 0.0) or 0.0)
                            simv = float(toxicity.get("simulated_toxicity", 0.0) or 0.0)
                            abs_red = float(toxicity.get("absolute_reduction", 0.0) or 0.0)
                            rel_red = float(toxicity.get("relative_reduction", 0.0) or 0.0)
                            eps = 0.02
                            if abs_red > eps:
                                label = "IMPROVED"
                            elif abs_red < -eps:
                                label = "WORSE"
                            else:
                                label = "NO_CHANGE"
                            logger.info(
                                "    %s delta_toxicity=%+.1f pts (orig=%.2f, sim=%.2f, rel=%+.1f%%)",
                                label,
                                abs_red * 100.0,
                                orig,
                                simv,
                                rel_red * 100.0,
                            )
                            
                        except Exception as e:
                            logger.error(f"    Error: Simulation failed for {mode}/{role}: {e}")
                            continue
                
                # Create single aggregated entry per thread
                aggregated_simulation = {
                    **conversation_context,
                    "simulations": thread_simulations
                }
                
                simulations.append(aggregated_simulation)
                
                # Incremental write (best-effort)
                if out_file is not None:
                    try:
                        out_file.write(json.dumps(aggregated_simulation, ensure_ascii=False) + "\n")
                        writes_since_flush += 1
                        if writes_since_flush >= max(1, flush_every):
                            out_file.flush()
                            writes_since_flush = 0
                    except Exception as write_exc:
                        logger.warning(f"Failed to write incremental record: {write_exc}")
                
                logger.info(f"  OK: Completed {thread_id}")
                
            except KeyboardInterrupt:
                logger.info("Warn:  Interrupt received during thread processing; stopping after current item.")
                break
            except Exception as e:
                logger.error(f"  Error: Failed to simulate {thread_id}: {e}")
                continue
    finally:
        if out_file is not None:
            try:
                # Ensure any buffered records are flushed (for keyboard interupt)
                out_file.flush()
            except Exception:
                pass
            try:
                out_file.close()
            except Exception:
                pass
    
    logger.info(f"OK: Generated {len(simulations)} simulations")
    return simulations


def save_simulations(simulations: List[Dict[str, Any]], output_file: str):
    """Save simulations to JSONL file."""
    Path(output_file).parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_file, 'w', encoding='utf-8') as f:
        for simulation in simulations:
            f.write(json.dumps(simulation) + '\n')
    
    logger.info(f"OK: Saved {len(simulations)} simulations to {output_file}")
    
    # Print statistics (handle new aggregated structure)
    file_size = Path(output_file).stat().st_size / 1024  # KB
    
    # Collect detailed statistics
    effective_count = 0
    improved_count = 0
    worse_count = 0
    no_change_count = 0
    total_simulations = 0
    toxicity_reductions = []
    
    # Breakdown by mode and role
    by_mode = {"judgment": {"effective": 0, "total": 0, "reductions": []}, 
               "steering": {"effective": 0, "total": 0, "reductions": []}}
    by_role = {"aggressor": {"effective": 0, "total": 0, "reductions": []}, 
               "victim": {"effective": 0, "total": 0, "reductions": []}}
    
    for sim in simulations:
        sims = sim.get("simulations", {})
        for mode in ["judgment", "steering"]:
            mode_data = sims.get(mode, {})
            for role in ["aggressor", "victim"]:
                role_data = mode_data.get(role, {})
                if role_data:
                    total_simulations += 1
                    toxicity = role_data.get("toxicity_metrics", {})
                    is_effective = toxicity.get("effective", False)
                    rel_reduction = float(toxicity.get("relative_reduction", 0.0) or 0.0)
                    abs_reduction = float(toxicity.get("absolute_reduction", 0.0) or 0.0)
                    
                    if is_effective:
                        effective_count += 1
                    if abs_reduction > 0.02:
                        improved_count += 1
                    elif abs_reduction < -0.02:
                        worse_count += 1
                    else:
                        no_change_count += 1
                    
                    toxicity_reductions.append(rel_reduction)
                    
                    # Update breakdowns
                    by_mode[mode]["total"] += 1
                    by_role[role]["total"] += 1
                    if is_effective:
                        by_mode[mode]["effective"] += 1
                        by_role[role]["effective"] += 1
                    by_mode[mode]["reductions"].append(rel_reduction)
                    by_role[role]["reductions"].append(rel_reduction)
    
    effectiveness_rate = effective_count / total_simulations if total_simulations else 0
    avg_reduction = sum(toxicity_reductions) / len(toxicity_reductions) if toxicity_reductions else 0.0
    
    logger.info(f"File size: {file_size:.1f} KB")
    logger.info(f"Total threads: {len(simulations)}")
    logger.info(f"Total individual simulations: {total_simulations}")
    logger.info(f"Effectiveness rate: {effectiveness_rate:.1%} ({effective_count}/{total_simulations})")
    logger.info(f"Average toxicity reduction: {avg_reduction:.1%}")
    logger.info(f"Breakdown: {improved_count} improved, {worse_count} worse, {no_change_count} no change")
    
    # Mode breakdown
    for mode, stats in by_mode.items():
        if stats["total"] > 0:
            mode_rate = stats["effective"] / stats["total"]
            mode_avg = sum(stats["reductions"]) / len(stats["reductions"]) if stats["reductions"] else 0.0
            logger.info(f"  {mode}: {mode_rate:.1%} effective ({stats['effective']}/{stats['total']}), avg reduction: {mode_avg:.1%}")
    
    # Role breakdown
    for role, stats in by_role.items():
        if stats["total"] > 0:
            role_rate = stats["effective"] / stats["total"]
            role_avg = sum(stats["reductions"]) / len(stats["reductions"]) if stats["reductions"] else 0.0
            logger.info(f"  {role}: {role_rate:.1%} effective ({stats['effective']}/{stats['total']}), avg reduction: {role_avg:.1%}")


def main():
    """Main execution."""
    import argparse
    from itertools import islice
    
    parser = argparse.ArgumentParser(description="Generate full user simulation dataset")
    parser.add_argument("--threads", default="data/emotion_annotated_100.jsonl", help="Input threads file")
    parser.add_argument("--mediations", default="data/mediations.jsonl", help="Input mediations file")
    parser.add_argument("--output", default="data/simulations.jsonl", help="Output simulations file")
    parser.add_argument("--roles", nargs="+", default=["aggressor", "victim"], help="Roles to simulate")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of mediations to process (default: all)")
    
    args = parser.parse_args()
    
    # Load data
    threads = load_jsonl(args.threads)
    mediations = load_jsonl(args.mediations)
    
    if not threads or not mediations:
        logger.error("Failed to load input data. Exiting.")
        sys.exit(1)
    
    # Apply limit if specified
    if args.limit is not None and args.limit > 0:
        original_count = len(mediations)
        mediations = mediations[:args.limit]
        logger.info(f"Limiting to {len(mediations)} mediations (from {original_count} total)")
    
    # Prepare partial output path for incremental dumps
    partial_output = args.output + ".partial"
    simulations: List[Dict[str, Any]] = []
    
    try:
        # Generate simulations with incremental dumping to .partial
        simulations = generate_simulations(
            threads,
            mediations,
            args.roles,
            incremental_output=partial_output,
            flush_every=1,
        )
    except KeyboardInterrupt:
        logger.info("Warn: KeyboardInterrupt received. Finalizing partial results...")
    except Exception as e:
        logger.error(f"Unexpected error during simulation generation: {e}")
    
    if simulations:
        # Save results to final output
        save_simulations(simulations, args.output)
        # Cleanup partial file if present
        try:
            Path(partial_output).unlink(missing_ok=True)
        except Exception:
            pass
    else:
        # If no in-memory results but a partial file exists, promote it
        p = Path(partial_output)
        if p.exists():
            try:
                # Count lines for reporting
                line_count = sum(1 for _ in p.open("r", encoding="utf-8"))
                # Copy to final output
                with p.open("r", encoding="utf-8") as src, Path(args.output).open("w", encoding="utf-8") as dst:
                    for line in src:
                        dst.write(line)
                logger.info(f"OK: Promoted {line_count} partial simulations from {partial_output} to {args.output}")
            except Exception as e:
                logger.error(f"Failed to promote partial output: {e}")
        else:
            logger.error("No simulations generated and no partial output found. Exiting.")
            sys.exit(1)
    
    logger.info("=" * 80)
    logger.info("USER SIMULATION COMPLETE")
    try:
        logger.info(f"Generated: {len(simulations)} simulations")
    except Exception:
        # In case simulations is None or not set due to errors
        pass
    logger.info(f"Output: {args.output}")
    logger.info("=" * 80)


if __name__ == "__main__":
    main()

