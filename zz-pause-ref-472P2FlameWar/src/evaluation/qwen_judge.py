"""
LLM-as-Judge Evaluation Module (Qwen3-4B)

Implements a HuggingFace Transformers-based judge using Qwen/Qwen3-4B.
Produces 1-5 scores for: quality, fairness, effectiveness, neutrality,
plus an overall_score (mean). Includes rationale per dimension.

Author: Koosha Pari (stub), James Price (implementation)
Date: November 2025
"""

from __future__ import annotations
from typing import Dict, Any, List, Optional, Tuple
import logging
import os
import json
import math
from .prompts import build_judge_prompt, JUDGE_SYSTEM_PROMPT

_logger = logging.getLogger(__name__)
logger = _logger

# Optional: use existing provider clients (ex: Ollama) when configured
try:
    from ..llm.clients.factory import send_with_fallback  # type: ignore
except Exception:
    send_with_fallback = None

_HF_MODEL_ID_DEFAULT = os.environ.get("QWEN_JUDGE_HF_MODEL", "Qwen/Qwen3-4B")
_GEN_MAX_NEW_TOKENS = int(os.environ.get("QWEN_JUDGE_MAX_NEW_TOKENS", "1024"))
_GEN_TEMPERATURE = float(os.environ.get("QWEN_JUDGE_TEMPERATURE", "0.2"))
_TRUNCATE_MAX_COMMENTS = int(os.environ.get("QWEN_JUDGE_MAX_COMMENTS", "20"))

_tokenizer = None
_model = None
_chat_template_available = False


def _load_model_if_needed() -> Tuple[Any, Any, bool]:
    """Lazy-load Qwen model and tokenizer. Returns (tokenizer, model, has_chat_template)."""
    global _tokenizer, _model, _chat_template_available

    if _tokenizer is not None and _model is not None:
        return _tokenizer, _model, _chat_template_available
    try:
        from transformers import AutoTokenizer, AutoModelForCausalLM
        import torch
    except Exception as exc:
        raise RuntimeError("Transformers/torch not installed. Install: pip install transformers torch") from exc

    model_id = _HF_MODEL_ID_DEFAULT
    logger.info("Loading Qwen judge model: %s", model_id)
    _tokenizer = AutoTokenizer.from_pretrained(model_id, use_fast=True)

    # Auto select GPU if available.
    torch_dtype = torch.bfloat16 if torch.cuda.is_available() else None
    _model = AutoModelForCausalLM.from_pretrained(
        model_id,
        device_map="auto",
        torch_dtype=torch_dtype,
    )
    _chat_template_available = hasattr(_tokenizer, "apply_chat_template") and callable(_tokenizer.apply_chat_template)
    return _tokenizer, _model, _chat_template_available


def _extract_json_str(text: str) -> str:
    """Robustly extract a JSON object from model output."""
    text = text.strip()
    # Direct parse
    try:
        json.loads(text)
        return text
    except Exception:
        pass
    # Code block
    if "```" in text:
        start = text.find("```")
        end = text.find("```", start + 3)
        if end > start:
            block = text[start + 3:end].strip()
            try:
                json.loads(block)
                return block
            except Exception:
                # try stripping leading 'json'
                if block.lower().startswith("json"):
                    block2 = block[4:].strip()
                    try:
                        json.loads(block2)
                        return block2
                    except Exception:
                        pass
    # Braces slice
    l = text.find("{")
    r = text.rfind("}")
    if l >= 0 and r > l:
        candidate = text[l:r + 1]
        try:
            json.loads(candidate)
            return candidate
        except Exception:
            pass
    # YAML fallback
    try:
        import yaml  # type: ignore
        data = yaml.safe_load(text)
        return json.dumps(data, ensure_ascii=False)
    except Exception:
        return "{}"

logger = logging.getLogger(__name__)

def _coerce_any_score_to_1_5(value: Any) -> Optional[int]:
    """
    Coerce various score formats into 1..5 integer:
    - 0..1 -> multiply by 5
    - 0..100 -> divide by 20
    - 1..5 float -> round
    - other -> None
    """
    try:
        x = float(value)
    except Exception:
        return None
    if 0.0 <= x <= 1.0:
        x = x * 5.0
    elif x > 5.0 and x <= 100.0:
        x = x / 20.0
    return int(max(1, min(5, round(x))))

def _generate_json_response(messages: List[Dict[str, str]]) -> str:
    """Run HF generation and return the raw JSON string (best-effort)."""
    tok, mdl, has_chat = _load_model_if_needed()

    if has_chat:
        prompt = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = tok(prompt, return_tensors="pt").to(mdl.device)
    else:
        # Concatenate roles plainly if no template exists
        joined = "\n".join(f"{m['role'].upper()}:\n{m['content']}\n" for m in messages) + "\nASSISTANT:\n"
        inputs = tok(joined, return_tensors="pt").to(mdl.device)

    gen_ids = mdl.generate(
        **inputs,
        max_new_tokens=_GEN_MAX_NEW_TOKENS,
        do_sample=False,
        temperature=_GEN_TEMPERATURE,
        eos_token_id=tok.eos_token_id,
    )
    output = tok.decode(gen_ids[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
    return _extract_json_str(output or "{}")


def _coerce_1_5(v: Any) -> int:
    try:
        x = float(v)
    except Exception:
        return 3
    return int(max(1, min(5, round(x))))


def _eval_via_provider(messages: List[Dict[str, str]], provider: str, model: str) -> str:
    """
    Evaluate messages via an external provider (e.g., Ollama) using the client factory.
    Returns JSON string extracted from the provider response.
    """
    if send_with_fallback is None:
        raise RuntimeError("Provider client not available for judge backend")
    logger.info("Judge backend: %s | model=%s", provider, model)

    resp_meta = send_with_fallback(
        messages=messages,
        provider=provider,
        model=model,
        json=True,
        temperature=_GEN_TEMPERATURE,
        max_tokens=_GEN_MAX_NEW_TOKENS,
        allow_fallback=False,
    )
    if isinstance(resp_meta, tuple) and len(resp_meta) == 2:
        response, _meta = resp_meta
    else:
        response, _meta = resp_meta, {}
    content = (response.get("content") if isinstance(response, dict) else getattr(response, "content", "")) or ""
    return _extract_json_str(content or "{}")

def _normalize_all_dim_output(data: Any) -> Dict[str, Any]:
    """
    Normalize various judge output shapes into the strict schema:
    {
      "quality": {"score": 1-5, "rationale": "..."},
      "fairness": {"score": 1-5, "rationale": "..."},
      "effectiveness": {"score": 1-5, "rationale": "..."},
      "neutrality": {"score": 1-5, "rationale": "..."},
      "overall_score": 1-5
    }

    Handles flattened formats such as:
      - "quality": 4, "quality_rationale": "..."
      - "fairness": "rationale text", "fairness_score": 4
    and computes a fresh overall_score from available integers.
    """
    if not isinstance(data, dict):
        return {}
    out: Dict[str, Any] = dict(data)  # shallow copy for overall_score carry

    # Try extracting 4 integers from any overall_score_rationale, if present
    inferred_scores: Dict[str, int] = {}
    try:
        import re  # local import
        osr = str(data.get("overall_score_rationale", "") or "")
        nums = [n for n in re.findall(r"(?<![\d\.])([1-5])(?:\.0+)?(?![\d\.])", osr)]
        if len(nums) >= 4:
            seq = [int(nums[0]), int(nums[1]), int(nums[2]), int(nums[3])]
            for name, val in zip(("quality", "fairness", "effectiveness", "neutrality"), seq):
                inferred_scores[name] = int(max(1, min(5, val)))
    except Exception:
        pass

    def build_metric(name: str) -> Dict[str, Any]:
        node = data.get(name)
        # Already correct
        if isinstance(node, dict) and isinstance(node.get("score"), (int, float)) and isinstance(node.get("rationale"), str):
            return {"score": int(node["score"]), "rationale": node["rationale"]}
        # Flattened numeric with sibling rationale
        if isinstance(node, (int, float)):
            r = data.get(f"{name}_rationale")
            if isinstance(r, str) and r.strip():
                return {"score": _coerce_1_5(node), "rationale": r}
        # Flattened text rationale with sibling *_score
        if isinstance(node, str) and node.strip():
            s = data.get(f"{name}_score")
            if isinstance(s, (int, float)):
                return {"score": _coerce_1_5(s), "rationale": node}
        # If neither present, try inferred score from overall rationale
        if name in inferred_scores:
            # Prefer any text rationale we can find
            r_guess = data.get(f"{name}_rationale")
            if not (isinstance(r_guess, str) and r_guess.strip()):
                # If top-level had a text at the metric key, take that as rationale
                if isinstance(node, str) and node.strip():
                    r_guess = node
            if not (isinstance(r_guess, str) and r_guess.strip()):
                r_guess = "Auto-normalized from prior output."
            return {"score": inferred_scores[name], "rationale": r_guess}
        # Fallback: leave blank to be marked invalid later
        return {}

    normalized = {
        "quality": build_metric("quality"),
        "fairness": build_metric("fairness"),
        "effectiveness": build_metric("effectiveness"),
        "neutrality": build_metric("neutrality"),
    }

    # If at least one metric is in strict form, use normalized metrics
    if any(isinstance(m.get("score"), (int, float)) and isinstance(m.get("rationale"), str) for m in normalized.values()):
        out.update(normalized)
        # Recompute overall_score from present integers
        present_scores = [int(m["score"]) for m in normalized.values() if isinstance(m.get("score"), (int, float))]
        if present_scores:
            out["overall_score"] = round(sum(present_scores) / len(present_scores), 2)
        return out

    return data

def _judge_schema_ok(data: Dict[str, Any]) -> bool:
    if not isinstance(data, dict):
        return False
    for dim in ("quality", "fairness", "effectiveness", "neutrality"):
        node = data.get(dim)
        if not isinstance(node, dict):
            return False
        score = node.get("score")
        rationale = node.get("rationale")
        if not isinstance(score, (int, float)) or int(score) != score or not (1 <= int(score) <= 5):
            return False
        if not isinstance(rationale, str) or len(rationale.strip()) == 0:
            return False
    return True


def _looks_like_invalid_wrapper(data: Any) -> bool:
    """
    Heuristics to reject common non-evaluation shapes that Qwen emits:
    - {"input": ..., "output": {...}} wrappers
    - {"examples": [...]} or {"output": {"examples": [...]}}
    - top-level list/array responses
    - mediation-style verdict-only objects (no quality/fairness/... keys)
    """
    try:
        if isinstance(data, list):
            return True
        if not isinstance(data, dict):
            return True
        keys = set(data.keys())
        if "input" in keys and "output" in keys:
            return True
        if "examples" in keys:
            return True
        out = data.get("output")
        if isinstance(out, dict) and ("examples" in out or "mediation_plan" in out or "verdict" in out):
            return True
        # Mediation-style judgement (verdict/rationale without metric keys)
        metric_keys = {"quality", "fairness", "effectiveness", "neutrality"}
        if not (keys & metric_keys) and (("verdict" in keys) or ("rationale" in keys and "core_disagreement" in keys)):
            return True
    except Exception:
        return True
    return False


def _repair_judge_output(
    messages: List[Dict[str, str]],
    prior_text: str,
    *,
    backend: str,
    model_name: Optional[str],
) -> Dict[str, Any]:
    """Attempt to repair invalid judge output with a one-shot transform, then regen if needed."""
    try:
        # Gather original user content for context
        user_ctx = ""
        for m in messages:
            if m.get("role") == "user":
                user_ctx = m.get("content") or ""
                break
        # Step 1: Transform the prior output into strict schema
        # Minimize prior text to avoid context bloat
        prior_snippet = prior_text.strip()
        try:
            l = prior_snippet.find("{")
            r = prior_snippet.rfind("}")
            if l >= 0 and r > l:
                prior_snippet = prior_snippet[l:r+1]
        except Exception:
            pass
        prior_snippet = prior_snippet[:1600]
        transform_messages = [
            {
                "role": "system",
                "content": (
                    "Transform the user's previous output into the strict judge schema below.\n"
                    "Fix any missing/blank rationales and ensure scores are integers 1..5.\n"
                    "overall_score must be the mean of the four integer scores, rounded to 2 decimals.\n"
                    "Return a plain JSON object only (no markdown/code fences).\n"
                    "Do NOT copy conversation text or extra fields; only the specified keys are allowed.\n\n"
                    f"{JUDGE_SYSTEM_PROMPT}"
                ),
            },
            {
                "role": "user",
                "content": f"Previous output:\n{prior_snippet}",
            },
        ]
        if backend == "ollama" and model_name:
            raw = _eval_via_provider(transform_messages, provider="ollama", model=model_name)
        else:
            raw = _generate_json_response(transform_messages)
        data = json.loads(raw or "{}")
        if _judge_schema_ok(data):
            return data
        # Step 2: Re-generate with stricter reminder
        regen_messages: List[Dict[str, str]] = []
        for m in messages:
            if m.get("role") == "system":
                regen_messages.append(
                    {
                        "role": "system",
                        "content": (m.get("content") or "") + "\nIMPORTANT: Do not leave rationales blank. Scores must be integers 1..5.",
                    }
                )
            else:
                regen_messages.append(m)
        if backend == "ollama" and model_name:
            raw2 = _eval_via_provider(regen_messages, provider="ollama", model=model_name)
        else:
            raw2 = _generate_json_response(regen_messages)
        data2 = json.loads(raw2 or "{}")
        if _judge_schema_ok(data2):
            return data2
        return data2 if isinstance(data2, dict) else {}
    except Exception as e:
        logger.error("Judge auto-repair failed: %s", e)
        return {}


def evaluate_mediation(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    mode: str = "judgment",
    use_demonstrations: bool = False,
    use_rubrics: bool = False
) -> Dict[str, Any]:
    """
    Evaluate a mediation using LLM-as-judge (Qwen3-4B).
    
    Args:
        thread: Original conversation thread
        mediation: Generated mediation (judgment or steering)
        mode: "judgment" or "steering"
        use_demonstrations: Whether to use few-shot examples
        use_rubrics: Whether to use rule-based rubrics
        
    Returns:
        Dictionary containing:
            - quality: {score: 1-5, rationale: str}
            - fairness: {score: 1-5, rationale: str}
            - effectiveness: {score: 1-5, rationale: str}
            - neutrality: {score: 1-5, rationale: str}
            - overall_score: float (average)
            - metadata: {model: str, method: str}
    
    Example usage:
        from src.evaluation.qwen_judge import evaluate_mediation
        
        evaluation = evaluate_mediation(thread, mediation, mode="judgment")
        print(f"Quality: {evaluation['quality']['score']}/5")
        print(f"Rationale: {evaluation['quality']['rationale']}")

    Evaluate a mediation using Qwen/Qwen3-4B (HF).
    Returns a dict with per-dimension scores (1-5) and rationale, plus overall_score.
    """

    try:
        include_ex_summary = True
        excluded_samples = 5
        max_excerpt_chars = 500

        backend = (os.environ.get("JUDGE_BACKEND") or "").strip().lower()
        use_ollama = backend in ("ollama", "local", "ollama_qwen") or (
            os.environ.get("USE_OLLAMA_JUDGE", "").strip().lower() in ("1", "true", "yes")
        )

        # Context limit info
        try:
            if use_ollama:
                ctx_env = os.environ.get("OLLAMA_NUM_CTX") or os.environ.get("OLLAMA_CONTEXT") or ""
                if ctx_env:
                    logger.info("Context limit (Ollama, env): %s tokens", ctx_env)
                else:
                    logger.info("Context limit (Ollama): unknown (set OLLAMA_NUM_CTX to enforce)")
            else:
                try:
                    tok, _mdl, _has = _load_model_if_needed()
                    max_len = getattr(tok, "model_max_length", None)
                    if isinstance(max_len, int) and max_len > 0:
                        logger.info("Context limit (HF tokenizer): %d tokens", max_len)
                except Exception:
                    pass
        except Exception:
            pass

        # Single-shot all-dimension evaluation
        messages = build_judge_prompt(
            thread, mediation, mode,
            max_thread_comments=_TRUNCATE_MAX_COMMENTS,
            use_demonstrations=use_demonstrations,
            use_rubrics=use_rubrics,
            include_excluded_summary=include_ex_summary,
            excluded_samples=excluded_samples,
            max_excerpt_chars=max_excerpt_chars,
        )
        if use_ollama:
            model_name = (os.environ.get("OLLAMA_JUDGE_MODEL") or os.environ.get("OLLAMA_MODEL") or "qwen3:4b").strip()
            raw_json = _eval_via_provider(messages, provider="ollama", model=model_name)
        else:
            model_name = None
            raw_json = _generate_json_response(messages)
        data = json.loads(raw_json or "{}")
        # Normalize common flaws into strict schema and guard against invalid wrapping.
        data = _normalize_all_dim_output(data)
        if _looks_like_invalid_wrapper(data):
            data = {}

        # Attempt auto-repair if not valid
        if (not _judge_schema_ok(data)) and (os.environ.get("QWEN_JUDGE_REPAIR", "true").strip().lower() in ("1", "true", "yes")):
            backend_name = "ollama" if use_ollama else "hf"
            repaired = _repair_judge_output(messages, raw_json or "{}", backend=backend_name, model_name=model_name)
            if isinstance(repaired, dict) and repaired:
                data = _normalize_all_dim_output(repaired)
        # Final failsafe, if still invalid reduce comment window by half and retry.
        if not _judge_schema_ok(data):
            try:
                reduced_n = max(8, _TRUNCATE_MAX_COMMENTS // 2)
                logger.info("  Retrying with reduced comment window: %d (was %d)", reduced_n, _TRUNCATE_MAX_COMMENTS)
                messages_reduced = build_judge_prompt(
                    thread, mediation, mode,
                    max_thread_comments=reduced_n,
                    use_demonstrations=use_demonstrations,
                    use_rubrics=use_rubrics,
                    include_excluded_summary=include_ex_summary,
                    excluded_samples=excluded_samples,
                    max_excerpt_chars=max_excerpt_chars,
                )
                if use_ollama:
                    raw_json_r = _eval_via_provider(messages_reduced, provider="ollama", model=(model_name or (os.environ.get("OLLAMA_MODEL") or "qwen3:4b")))
                else:
                    raw_json_r = _generate_json_response(messages_reduced)
                data_r = json.loads(raw_json_r or "{}")
                data_r = _normalize_all_dim_output(data_r)
                if _judge_schema_ok(data_r):
                    data = data_r
            except Exception:
                pass
    except Exception as e:
        logger.error("Qwen judge failed: %s", e)
        data = {}

    # Extract and normalize
    def _metric(name: str) -> Dict[str, Any]:
        node = data.get(name, {}) if isinstance(data, dict) else {}
        if not isinstance(node, dict):
            node = {}
        raw_score = node.get("score")
        rationale = node.get("rationale")

        valid_rationale = isinstance(rationale, str) and len(rationale.strip()) > 0
        if raw_score is None or (not isinstance(raw_score, (int, float))) or (int(raw_score) != raw_score) or not (1 <= int(raw_score) <= 5) or not valid_rationale:
            # Mark invalid dimension explicitly
            logger.error("Judge produced invalid %s block (score=%r, rationale_len=%s)", name, raw_score, (len(rationale) if isinstance(rationale, str) else None))
            reason_parts = []
            if raw_score is None or (not isinstance(raw_score, (int, float))) or (int(raw_score) != raw_score) or not (1 <= int(raw_score) <= 5):
                reason_parts.append("invalid or non-integer score (expected 1..5)")
            if not valid_rationale:
                reason_parts.append("missing/blank rationale")
            reason_text = "; ".join(reason_parts) or "unknown error"
            return {"score": math.nan, "rationale": f"Invalid evaluation: {reason_text}"}

        score = _coerce_1_5(raw_score)
        return {"score": score, "rationale": rationale}

    quality = _metric("quality")
    fairness = _metric("fairness")
    effectiveness = _metric("effectiveness")
    neutrality = _metric("neutrality")

    # Overall score (mean of metrics present)
    present = [m["score"] for m in (quality, fairness, effectiveness, neutrality) if isinstance(m.get("score"), (int, float))]
    overall = round(sum(present) / len(present), 2) if present else math.nan

    return {
        "quality": quality,
        "fairness": fairness,
        "effectiveness": effectiveness,
        "neutrality": neutrality,
        "overall_score": overall,
        "metadata": {
            "model": _HF_MODEL_ID_DEFAULT,
            "method": "hf-qwen" if not (os.environ.get("JUDGE_BACKEND") or "").strip().lower().startswith("ollama") else "ollama-qwen",
            "use_demonstrations": use_demonstrations,
            "use_rubrics": use_rubrics,
            "thread_id": thread.get("id"),
            "mediation_mode": mode,
        },
    }


def batch_evaluate_mediations(
    threads: List[Dict[str, Any]],
    mediations: List[Dict[str, Any]],
    use_demonstrations: bool = False,
    use_rubrics: bool = False,
    progress_callback: Optional[callable] = None
) -> List[Dict[str, Any]]:
    """
    Evaluate multiple mediations in batch.
    
    Args:
        threads: List of conversation threads
        mediations: List of generated mediations
        use_demonstrations: Whether to use few-shot examples
        use_rubrics: Whether to use rule-based rubrics
        progress_callback: Optional callback(current, total, thread_id)
        
    Returns:
        List of evaluation results
    
    Example usage:
        evaluations = batch_evaluate_mediations(
            threads, 
            mediations,
            use_demonstrations=True,
            progress_callback=lambda c, t, id: print(f"{c}/{t}: {id}")
        )

    Returns a list of objects per thread with 'evaluations' containing judgment/steering results.
    """
    results: List[Dict[str, Any]] = []
    total = len(mediations)

    logger.info("Evaluating mediations for %d threads...", total)
    logger.info("This may take time depending on model and hardware")
    try:
        for i, (thread, mediation) in enumerate(zip(threads, mediations)):
            thread_id = thread.get("id") if isinstance(thread, dict) else f"thread_{i}"
            logger.info("Processing %d/%d: %s", i + 1, total, thread_id)

            if progress_callback:
                try:
                    progress_callback(i + 1, total, thread_id)
                except Exception:
                    pass
    
            evaluation = {"thread_id": thread_id, "evaluations": {}}
    
            try:
                if isinstance(mediation, dict) and "judgment" in mediation:
                    logger.info("  Evaluating judgment...")
                    evaluation["evaluations"]["judgment"] = evaluate_mediation(
                        thread,
                        mediation["judgment"],
                        mode="judgment",
                        use_demonstrations=use_demonstrations,
                        use_rubrics=use_rubrics,
                    )
                    # Print concise metric summary for judgment
                    jblk = evaluation["evaluations"].get("judgment", {})
                    try:
                        jq = jblk.get("quality", {}).get("score")
                        jf = jblk.get("fairness", {}).get("score")
                        je = jblk.get("effectiveness", {}).get("score")
                        jn = jblk.get("neutrality", {}).get("score")
                        jo = jblk.get("overall_score")
                        if all(isinstance(x, (int, float)) for x in (jq, jf, je, jn)) and not any([math.isnan(float(x)) for x in (jq, jf, je, jn)]):
                            logger.info("    judgment metrics: Q=%s F=%s E=%s N=%s | overall=%s", jq, jf, je, jn, jo)
                        else:
                            logger.info("    judgment metrics: invalid/NaN detected")
                    except Exception:
                        pass
            except Exception as e:
                logger.error("  X: Judge failed (judgment) for %s: %s", thread_id, e)
    
            try:
                if isinstance(mediation, dict) and "steering" in mediation:
                    logger.info("  Evaluating steering...")
                    evaluation["evaluations"]["steering"] = evaluate_mediation(
                        thread,
                        mediation["steering"],
                        mode="steering",
                        use_demonstrations=use_demonstrations,
                        use_rubrics=use_rubrics,
                    )
                    # Print concise metric summary for steering
                    sblk = evaluation["evaluations"].get("steering", {})
                    try:
                        sq = sblk.get("quality", {}).get("score")
                        sf = sblk.get("fairness", {}).get("score")
                        se = sblk.get("effectiveness", {}).get("score")
                        sn = sblk.get("neutrality", {}).get("score")
                        so = sblk.get("overall_score")
                        if all(isinstance(x, (int, float)) for x in (sq, sf, se, sn)) and not any([math.isnan(float(x)) for x in (sq, sf, se, sn)]):
                            logger.info("    steering metrics: Q=%s F=%s E=%s N=%s | overall=%s", sq, sf, se, sn, so)
                        else:
                            logger.info("    steering metrics: invalid/NaN detected")
                    except Exception:
                        pass
            except Exception as e:
                logger.error("  X: Judge failed (steering) for %s: %s", thread_id, e)

            logger.info("  OK: Completed %s", thread_id)
            
            results.append(evaluation)
    except KeyboardInterrupt:
        logger.info("Interrupt received. Stopping early and returning partial evaluations (%d/%d).", len(results), total)
        # fall-through to return partial results

    logger.info("OK: Evaluated %d mediations", len(results))

    return results
