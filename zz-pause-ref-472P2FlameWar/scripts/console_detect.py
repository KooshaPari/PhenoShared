from __future__ import annotations
import sys
import json
from typing import List, Dict, Any

from src.utils.logger import setup_logger

from src.pipeline.orchestrator import PipelineOrchestrator, PipelineConfig


USAGE = """
Usage:
  python scripts/console_detect.py [--mode heuristic|llm|both]

Input format (stdin): one message per line as 'speaker: message'
Example:
  A: You are clueless
  B: That's unfair, let's be constructive
"""

logger = setup_logger(__name__)


# Optional: auto-load detector calibration for CLI runs
try:
    import os as _os
    import json as _json
    from src.config.settings import settings as _settings
    _calib_path = _os.environ.get("DETECTOR_CALIBRATION_JSON")
    if _calib_path and _os.path.exists(_calib_path):
        with open(_calib_path, "r", encoding="utf-8") as _f:
            _calib = _json.load(_f)
        _w = (_calib.get("best_weights") or {})
        _best_f1 = float(_calib.get("best_f1", -1.0) or -1.0)
        _baseline_f1 = float(((_calib.get("baseline") or {}).get("f1")) or -1.0)
        _margin = float(_os.environ.get("DETECTOR_CALIBRATION_MIN_IMPROVEMENT", "0.02") or 0.0)
        _force = (_os.environ.get("DETECTOR_CALIBRATION_FORCE", "0").lower() in ("1","true","yes"))
        _accept_equal = (_os.environ.get("DETECTOR_CALIBRATION_ACCEPT_EQUAL", "0").lower() in ("1","true","yes"))
        _improved = False
        try:
            if _best_f1 >= 0 and _baseline_f1 >= 0:
                _improved = (_best_f1 > (_baseline_f1 + _margin)) or (_accept_equal and _best_f1 >= _baseline_f1)
        except Exception:
            _improved = False
        if _force or _improved:
            _settings.detector_w_llm = float(_w.get("llm", _settings.detector_w_llm))
            _settings.detector_w_heur = float(_w.get("heuristic", _settings.detector_w_heur))
            _settings.detector_w_tox = float(_w.get("toxicity", _settings.detector_w_tox))
            _settings.detector_threshold = float(_calib.get("best_threshold", _settings.detector_threshold))
except Exception:
    pass


def read_thread_from_stdin() -> Dict[str, Any]:
    comments: List[Dict[str, Any]] = []
    for i, line in enumerate(sys.stdin.read().splitlines()):
        line = line.strip()
        if not line:
            continue
        comments.append({"id": f"c{i+1}", "text": line, "created_at": ""})
    if not comments:
        logger.warning("No input provided on stdin; returning empty thread.")
    return {"id": "manual", "community": "manual", "comments": comments}


def _log_json(prefix: str, payload: Dict[str, Any]) -> None:
    logger.info("%s\n%s", prefix, json.dumps(payload, ensure_ascii=False, indent=2))


def main(mode: str = "both", debug: bool = False, signals_only: bool = False) -> int:
    logger.info("Running console detection | mode=%s debug=%s", mode, debug)
    thread = read_thread_from_stdin()
    orch = PipelineOrchestrator(PipelineConfig(source="sample", limit=1))
    if mode in ("heuristic", "both"):
        try:
            # Force heuristic-only ensemble to avoid external calls during CLI usage
            from src.config.settings import settings
            old_mode = settings.detector_mode
            settings.detector_mode = "heuristic"
            try:
                det_h = orch.detect({**thread})
            finally:
                settings.detector_mode = old_mode
            if signals_only:
                _log_json("Heuristic signals:", det_h.get("signals", {}))
            else:
                _log_json("Heuristic/LLM (auto):", det_h)
        except Exception:  # pragma: no cover - runtime dependent
            logger.exception("Heuristic/LLM detection failed.")
            return 1
    if mode in ("llm", "both"):
        # Force LLM path by toggling settings on the fly
        from src.config.settings import settings
        from src.detection.llm_detector import detect_thread_llm
        try:
            result = detect_thread_llm(thread, include_debug=debug)
        except Exception as exc:  # pragma: no cover - runtime dependent
            logger.exception("LLM-only detection failed: %s", exc)
            result = {"error": str(exc)}
        if signals_only and isinstance(result, dict):
            _log_json("LLM signals:", (result.get("signals") or {}))
        else:
            _log_json("LLM only:", result)
            if debug and isinstance(result, dict) and result.get("debug"):
                _log_json("LLM debug:", result.get("debug"))

    return 0


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("--mode", type=str, default="both", choices=["heuristic", "llm", "both"])
    p.add_argument("--debug", action="store_true", help="Include LLM debug (raw JSON, finish_reason, prompt size)")
    p.add_argument("--signals-only", action="store_true", help="Print only the signals dict (per_comment/progression if present)")
    args = p.parse_args()
    sys.exit(main(mode=args.mode, debug=args.debug, signals_only=args.signals_only))
