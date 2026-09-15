"""Thread processing for generating labeled examples."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from .thread_scorer import ThreadScorer


def threads_to_examples(
    threads: List[Dict[str, Any]], 
    *, 
    include_llm: bool, 
    pos_thr: float, 
    neg_thr: float, 
    max_workers: int = 8, 
    cache_db: Optional[str] = None
) -> Tuple[List[Dict[str, Any]], int, int]:
    """Convert threads to labeled examples based on scoring thresholds."""
    scorer = ThreadScorer(cache_db)
    return scorer.score_threads(threads, include_llm=include_llm, pos_thr=pos_thr, neg_thr=neg_thr, max_workers=max_workers)


def generate(
    out_path: str,
    pos_target: int,
    neg_target: int,
    per_round_limit: int = 10000,
    *,
    include_llm: bool = True,
    pos_thr: float = 0.7,
    neg_thr: float = 0.1,
    max_workers: int = 8,
    cache_db: str | None = None,
    resume: bool = False,
    strict: bool = True,
    attempts: int = 3,
    scan_cap: int = 50000,
    hf_num_workers: int = 8,
    hf_min_comments: int = 20,
    hf_target_comments: int = 10,
) -> None:
    """Generate a labeled dataset with positive and negative examples."""
    scorer = ThreadScorer(cache_db)
    from .generation_orchestrator import GenerationOrchestrator
    orchestrator = GenerationOrchestrator(scorer)
    
    orchestrator.generate_dataset(
        out_path=out_path,
        pos_target=pos_target,
        neg_target=neg_target,
        per_round_limit=per_round_limit,
        include_llm=include_llm,
        pos_thr=pos_thr,
        neg_thr=neg_thr,
        max_workers=max_workers,
        resume=resume,
        strict=strict,
        attempts=attempts,
        scan_cap=scan_cap,
        hf_num_workers=hf_num_workers,
        hf_min_comments=hf_min_comments,
        hf_target_comments=hf_target_comments,
    )


def generate_pipelined(
    out_path: str,
    pos_target: int,
    neg_target: int,
    per_round_limit: int = 10000,
    *,
    include_llm: bool = True,
    pos_thr: float = 0.7,
    neg_thr: float = 0.1,
    max_workers: int = 8,
    cache_db: str | None = None,
    resume: bool = False,
    strict: bool = True,
    attempts: int = 3,
    scan_cap: int = 50000,
    hf_num_workers: int = 8,
    hf_min_comments: int = 20,
    hf_target_comments: int = 10,
) -> None:
    """Generate a labeled dataset using pipelined processing."""
    from .pipelined import PipelinedGenerator
    generator = PipelinedGenerator(cache_db)
    
    generator.generate_dataset(
        out_path=out_path,
        pos_target=pos_target,
        neg_target=neg_target,
        per_round_limit=per_round_limit,
        include_llm=include_llm,
        pos_thr=pos_thr,
        neg_thr=neg_thr,
        max_workers=max_workers,
        resume=resume,
        strict=strict,
        attempts=attempts,
        scan_cap=scan_cap,
        hf_num_workers=hf_num_workers,
        hf_min_comments=hf_min_comments,
        hf_target_comments=hf_target_comments,
    )
