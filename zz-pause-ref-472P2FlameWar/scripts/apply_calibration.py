#!/usr/bin/env python3
from __future__ import annotations
import argparse
import json
import os
import sys
from typing import Any, Dict


def load_calibration(path: str) -> Dict[str, Any]:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def extract_params(calib: Dict[str, Any]) -> Dict[str, float]:
    w = calib.get("best_weights") or {}
    return {
        "llm": float(w.get("llm", 0.0)),
        "heuristic": float(w.get("heuristic", 0.0)),
        "toxicity": float(w.get("toxicity", 1.0)),
        "threshold": float(calib.get("best_threshold", 0.35)),
        "best_f1": float(calib.get("best_f1", -1.0) or -1.0),
        "baseline_f1": float(((calib.get("baseline") or {}).get("f1")) or -1.0),
    }


def prompt_confirm(msg: str) -> bool:
    try:
        ans = input(f"{msg} [y/N]: ").strip().lower()
        return ans in ("y", "yes")
    except EOFError:
        return False


def apply_via_api(params: Dict[str, float], base_url: str = "http://localhost:8000") -> None:
    # Use stdlib to avoid extra deps
    import urllib.request
    import urllib.error

    payload = json.dumps({
        "detector_w_llm": params["llm"],
        "detector_w_heur": params["heuristic"],
        "detector_w_tox": params["toxicity"],
        "detector_threshold": params["threshold"],
    }).encode("utf-8")

    req = urllib.request.Request(
        url=f"{base_url}/pipeline/config",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        _ = resp.read()


def append_env(params: Dict[str, float], env_path: str = "config/.env") -> None:
    os.makedirs(os.path.dirname(env_path) or ".", exist_ok=True)
    with open(env_path, "a", encoding="utf-8") as f:
        f.write(
            f"\nDETECTOR_W_LLM={params['llm']}\n"
            f"DETECTOR_W_HEUR={params['heuristic']}\n"
            f"DETECTOR_W_TOX={params['toxicity']}\n"
            f"DETECTOR_THRESHOLD={params['threshold']}\n"
        )


def copy_to(path_from: str, path_to: str) -> None:
    os.makedirs(os.path.dirname(path_to) or ".", exist_ok=True)
    with open(path_from, "r", encoding="utf-8") as src, open(path_to, "w", encoding="utf-8") as dst:
        dst.write(src.read())


def main() -> int:
    p = argparse.ArgumentParser(description="Apply detector calibration with safety checks and optional prompt")
    p.add_argument("calibration_json", help="Path to calibration output JSON")
    p.add_argument("--mode", choices=["api", "env", "json"], default="api", help="How to apply the calibration")
    p.add_argument("--api-base", default="http://localhost:8000", help="API base URL for mode=api")
    p.add_argument("--env-path", default="config/.env", help=".env file path for mode=env")
    p.add_argument("--json-target", default="config/calibration.json", help="Destination file for mode=json")
    p.add_argument("--min-improve", type=float, default=0.02, help="Required F1 improvement over baseline to auto-apply")
    p.add_argument("--force", action="store_true", help="Force apply even if no improvement")
    p.add_argument("--accept-equal", action="store_true", help="Treat equal F1 as acceptable improvement")
    p.add_argument("--yes", "-y", action="store_true", help="Assume yes on prompts (non-interactive)")
    args = p.parse_args()

    calib = load_calibration(args.calibration_json)
    params = extract_params(calib)

    best_f1 = params["best_f1"]
    baseline_f1 = params["baseline_f1"]

    should_apply = False
    if best_f1 >= 0 and baseline_f1 >= 0:
        should_apply = (best_f1 > baseline_f1 + args.min_improve) or (args.accept_equal and best_f1 >= baseline_f1)

    if not (should_apply or args.force):
        msg = (
            f"No improvement: best_f1={best_f1:.4f} baseline_f1={baseline_f1:.4f} (min delta {args.min_improve:.3f}). "
            "Apply anyway?"
        )
        if not (args.yes or prompt_confirm(msg)):
            print("Skipped applying calibration.")
            return 0

    if args.mode == "api":
        apply_via_api(params, base_url=args.api_base)
        print(f"Applied via API to {args.api_base}.")
    elif args.mode == "env":
        append_env(params, env_path=args.env_path)
        print(f"Appended values to {args.env_path}.")
    else:
        copy_to(args.calibration_json, args.json_target)
        print(f"Copied calibration JSON to {args.json_target}.")

    return 0


if __name__ == "__main__":
    sys.exit(main())

