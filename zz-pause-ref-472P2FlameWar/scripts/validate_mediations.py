#!/usr/bin/env python3
"""
Validate mediation JSONL outputs for structure and completeness prior to json conversion for evaluation.

Usage:
  python scripts/validate_mediations.py --jsonl data/mediations.jsonl --input-dir data/Test_Data --strict
"""
from __future__ import annotations
import argparse
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import sys

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent))
from src.data.adapters.test_data_loader import load_threads_from_directory

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

def _schema_ok_judgment(d: Dict[str, Any]) -> bool:
    required = {"core_disagreement", "side_a_analysis", "side_b_analysis", "verdict", "rationale", "key_issues", "recommended_action"}
    return isinstance(d, dict) and all(k in d for k in required)

def _schema_ok_steering(d: Dict[str, Any]) -> bool:
    required = {"emotion_acknowledgment", "common_ground", "reframe", "de_escalation_steps", "model_message", "closing_encouragement"}
    return isinstance(d, dict) and all(k in d for k in required)

def _load_threads(input_path: Optional[str], input_dir: Optional[str]) -> List[Dict[str, Any]]:
    threads: List[Dict[str, Any]] = []
    if input_dir:
        threads = load_threads_from_directory(input_dir)
    elif input_path:
        p = Path(input_path)
        if p.suffix.lower() == ".jsonl":
            with p.open("r", encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        try:
                            threads.append(json.loads(line))
                        except Exception:
                            pass
        else:
            with p.open("r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, list):
                threads = data

    return threads

def validate_file(jsonl_path: str, threads: List[Dict[str, Any]], strict: bool = True) -> Tuple[int, int]:
    ids = {t.get("id") for t in threads if isinstance(t, dict)}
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
            if ids and tid not in ids:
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
            j_tid = (j.get("metadata") or {}).get("thread_id")
            s_tid = (s.get("metadata") or {}).get("thread_id")
            if j_tid and tid and j_tid != tid:
                logger.warning("Judgment metadata.thread_id != thread_id at line %d", lineno)
            if s_tid and tid and s_tid != tid:
                logger.warning("Steering metadata.thread_id != thread_id at line %d", lineno)
            ok += 1

    return ok, bad

def main():
    parser = argparse.ArgumentParser(description="Validate mediation JSONL outputs.")
    parser.add_argument("--jsonl", required=True, help="Path to mediations JSONL")
    parser.add_argument("--input", default=None, help="Optional threads file (.jsonl or .json)")
    parser.add_argument("--input-dir", default=None, help="Optional Test_Data root to reconstruct threads")
    parser.add_argument("--strict", action="store_true", help="Enforce schema keys")
    args = parser.parse_args()

    strict_env = os.environ.get("MEDIATION_VALIDATION_STRICT", "").strip().lower() in ("1", "true", "yes")
    strict = args.strict or strict_env

    threads = _load_threads(args.input, args.input_dir)
    ok, bad = validate_file(args.jsonl, threads, strict=strict)
    logger.info("Validation result: %d OK, %d invalid", ok, bad)
    if bad > 0:
        sys.exit(2)

if __name__ == "__main__":
    main()
