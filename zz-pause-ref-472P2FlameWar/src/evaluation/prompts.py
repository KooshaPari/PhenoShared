"""Evaluation judge prompt templates and builders (Qwen judge)."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import json
import os
import logging
import random

logger = logging.getLogger(__name__)

JUDGE_SYSTEM_PROMPT = (
    "You are an impartial expert judge of online mediation quality.\n"
    "Evaluate on four dimensions and return ONLY a single JSON object.\n"
    "Strict output rules:\n"
    "   - Return a plain JSON object ONLY (no markdown, no code fences, no prose).\n"
    "   - Keys must be exactly: quality, fairness, effectiveness, neutrality, overall_score.\n"
    "   - For each dimension, include: {\"score\": 1-5, \"rationale\": \"...\"}.\n"
    "   - Scores must be integers 1,2,3,4,5 (no floats).\n"
    "   - overall_score must be the mean of the four integer scores, rounded to 2 decimals.\n"
    "   - No extra keys or sections are allowed.\n"
    "   - Do NOT copy or repeat any input content; do NOT include titles, content, sources, or summaries.\n"
    "   - You are evaluating a Judgment or a Steering message under review, not the conversation itself.\n"
    "   - Use the conversation and post only as context to verify accuracy, relevance, and balance of the Judgment/Steering.\n"
    "   - Grade strictly against the rubric and demonstrations (when provided).\n"
    "   - Rationales must explicitly tie back to the Judgment/Steering content "
    "(for Judgment: verdict/rationale/key_issues/recommended_action; for Steering: "
    "emotion_acknowledgment/common_ground/reframe/de_escalation_steps/model_message/closing_encouragement), "
    "and reference conversation points only to justify the score.\n"
    "   - When rubrics or demonstration examples are provided, explicitly cite the relevant rubric criterion "
    "and/or demonstration example ID that informed each score.\n"
    "   - Output must start with '{' and end with '}'.\n\n"
    "Dimensions:\n"
    "   - quality: clarity, structure, specificity, relevance\n"
    "   - fairness: balance, impartiality, even treatment\n"
    "   - effectiveness: de-escalation likelihood, actionable next steps\n"
    "   - neutrality: avoids taking sides, emotionally even\n\n"
    "Output JSON schema:\n"
    "{\n"
    '  "quality": {"score": 1-5, "rationale": "..."},\n'
    '  "fairness": {"score": 1-5, "rationale": "..."},\n'
    '  "effectiveness": {"score": 1-5, "rationale": "..."},\n'
    '  "neutrality": {"score": 1-5, "rationale": "..."},\n'
    '  "overall_score": 1-5\n'
    "}"
)

def _truncate_thread_comments(thread: Dict[str, Any], max_comments: int) -> List[Dict[str, Any]]:
    """
    Select a compact conversation slice:
    - Head N comments
    - Tail M comments
    - Random sample K from the middle
    Defaults (overridable): QWEN_JUDGE_HEAD_N=10, QWEN_JUDGE_TAIL_N=25, QWEN_JUDGE_MID_RANDOM_N=15
    """
    comments = thread.get("comments", []) or []
    n_total = len(comments)
    if n_total <= max_comments:
        return comments

    try:
        head_n = max(0, int(os.environ.get("QWEN_JUDGE_HEAD_N", "10")))
    except Exception:
        head_n = 10
    try:
        tail_n = max(0, int(os.environ.get("QWEN_JUDGE_TAIL_N", "25")))
    except Exception:
        tail_n = 10
    try:
        mid_n = max(0, int(os.environ.get("QWEN_JUDGE_MID_RANDOM_N", "15")))
    except Exception:
        mid_n = 5

    desired = head_n + tail_n + mid_n
    if desired > max_comments:
        over = desired - max_comments
        dec_mid = min(over, mid_n); mid_n -= dec_mid; over -= dec_mid
        if over > 0:
            dec_tail = min(over, tail_n); tail_n -= dec_tail; over -= dec_tail
        if over > 0:
            dec_head = min(over, head_n); head_n -= dec_head; over -= dec_head

    head = comments[:head_n] if head_n > 0 else []
    tail = comments[-tail_n:] if tail_n > 0 else []

    mid_pool_start = head_n
    mid_pool_end = max(head_n, n_total - tail_n)
    mid_pool = comments[mid_pool_start:mid_pool_end] if mid_pool_end > mid_pool_start else []

    mid_sample: List[Dict[str, Any]] = []
    if mid_n > 0 and mid_pool:
        idxs = list(range(len(mid_pool)))
        random.shuffle(idxs)
        take = sorted(idxs[: min(mid_n, len(idxs))])
        mid_sample = [mid_pool[i] for i in take]

    return head + mid_sample + tail

def _format_post_block(thread: Dict[str, Any]) -> str:
    title = (thread.get("title") or "").strip() if isinstance(thread.get("title"), str) else ""
    post_text = (thread.get("post_text") or "").strip() if isinstance(thread.get("post_text"), str) else ""
    if not title and not post_text:
        return ""
    parts: List[str] = ["Original Post:"]
    if title:
        parts.append(f"Title: {title}")
    if post_text:
        parts.append(f"Text: {post_text}")
    return "\n".join(parts) + "\n\n"

def build_judge_prompt(
    thread: Dict[str, Any],
    mediation: Dict[str, Any],
    mode: str,
    *,
    max_thread_comments: int = 40,
    use_demonstrations: bool = False,
    use_rubrics: bool = False,
    include_excluded_summary: bool = True,
    excluded_samples: int = 5,
    max_excerpt_chars: int = 200,
) -> List[Dict[str, str]]:
    """Build chat prompt for Qwen judge with strict JSON rules."""
    all_comments = thread.get("comments", []) or []
    selected = _truncate_thread_comments(thread, max_thread_comments)

    # Include original post/title (not counted against comment limit)
    title = (thread.get("title") or "").strip() if isinstance(thread.get("title"), str) else ""
    post_text = (thread.get("post_text") or "").strip() if isinstance(thread.get("post_text"), str) else ""
    post_block = ""
    if title or post_text:
        parts: List[str] = ["Original Post:"]
        if title:
            parts.append(f"Title: {title}")
        if post_text:
            parts.append(f"Text: {post_text}")
        post_block = "\n".join(parts) + "\n\n"

    convo = "\n".join(
        f"{(c.get('author') or 'User')}:\n{(c.get('text') or '').strip()}"
        for c in selected
        if (c.get("text") or "").strip()
    )

    excluded_summary = ""
    if include_excluded_summary and all_comments and len(all_comments) > len(selected):
        excluded = [c for c in all_comments if c not in selected]
        if excluded:
            # sample authors
            seen = set()
            authors: List[str] = []
            for c in excluded:
                a = (c.get("author") or "User")
                if a not in seen:
                    seen.add(a)
                    authors.append(a)
                if len(authors) >= 6:
                    break
            # sample excerpts
            excerpts: List[str] = []
            step = max(1, len(excluded) // max(1, excluded_samples))
            for idx in range(0, len(excluded), step):
                text = (excluded[idx].get("text") or "").strip()
                if text:
                    excerpts.append((text[:max_excerpt_chars]).replace("\n", " ").strip())
                if len(excerpts) >= excluded_samples:
                    break
            parts: List[str] = []
            parts.append(f"Excluded summary: {len(excluded)} comments omitted.")
            if authors:
                parts.append(f"Authors (sample): {', '.join(authors)}")
            if excerpts:
                parts.append("Excerpts:")
                for s in excerpts:
                    parts.append(f"- {s}")
            excluded_summary = "\n".join(parts) + "\n"

    if mode == "judgment":
        verdict = mediation.get("verdict")
        rationale = mediation.get("rationale") or mediation.get("reason") or ""
        if isinstance(verdict, str) and verdict.strip() and isinstance(rationale, str) and rationale.strip():
            mediation_text = f"Judgment:\nverdict={verdict}\nrationale={rationale}"
        else:
            # Fallback: synthesize judgment summary
            parts_js: List[str] = ["Judgment (summary):"]
            cd = mediation.get("core_disagreement")
            if isinstance(cd, str) and cd.strip():
                parts_js.append(f"- core_disagreement: {cd.strip()}")
            def _side(name: str):
                s = mediation.get(name) or {}
                if isinstance(s, dict):
                    pos = s.get("position"); strn = s.get("strengths"); weak = s.get("weaknesses")
                    buf: List[str] = []
                    if isinstance(pos, str) and pos.strip():
                        buf.append(f"position={pos.strip()}")
                    if isinstance(strn, list) and strn:
                        buf.append("strengths=" + "; ".join([str(x) for x in strn[:3]]))
                    if isinstance(weak, list) and weak:
                        buf.append("weaknesses=" + "; ".join([str(x) for x in weak[:3]]))
                    if buf:
                        parts_js.append(f"- {name}: " + " | ".join(buf))
            _side("side_a_analysis")
            _side("side_b_analysis")
            kis = mediation.get("key_issues")
            if isinstance(kis, list) and kis:
                parts_js.append("- key_issues: " + "; ".join([str(x) for x in kis[:5]]))
            rec = mediation.get("recommended_action")
            if isinstance(rec, str) and rec.strip():
                parts_js.append(f"- recommended_action: {rec.strip()}")
            mediation_text = "\n".join(parts_js)
    else:
        msgs = mediation.get("messages", []) if isinstance(mediation, dict) else []
        lines: List[str] = []
        if msgs:
            lines.append("Steering messages:")
            for m in msgs:
                txt = m.get("text", "")
                if isinstance(txt, str) and txt.strip():
                    lines.append(f"- {txt.strip()}")
        else:
            # Fallback: include common steering fields if messages missing
            fields = [
                ("emotion_acknowledgment", mediation.get("emotion_acknowledgment")),
                ("common_ground", mediation.get("common_ground")),
                ("reframe", mediation.get("reframe")),
                ("de_escalation_steps", mediation.get("de_escalation_steps")),
                ("model_message", mediation.get("model_message")),
                ("closing_encouragement", mediation.get("closing_encouragement")),
            ]
            lines.append("Steering (summary):")
            for name, val in fields:
                if isinstance(val, list):
                    for it in val[:5]:
                        if isinstance(it, str) and it.strip():
                            lines.append(f"- {name}: {it.strip()}")
                elif isinstance(val, str) and val.strip():
                    lines.append(f"- {name}: {val.strip()}")
        mediation_text = "\n".join(lines)

    demo_str = ""
    if use_demonstrations:
        try:
            from .demonstration_examples import get_demonstration_examples
            demos = get_demonstration_examples()[:2]
            buf = ["Examples:"]
            for ex in demos:
                buf.append(
                    f"- Example {ex.get('example_id','')} "
                    f"quality={ex.get('manual_evaluation',{}).get('quality',{}).get('score','?')} "
                    f"rationale={ex.get('manual_evaluation',{}).get('quality',{}).get('rationale','')}"
                )
            demo_str = "\n".join(buf) + "\n"
        except Exception:
            demo_str = ""

    rubric_str = ""
    if use_rubrics:
        try:
            from .rubrics import get_rubric
            r = get_rubric()
            rubric_str = f"Rubric:\n{json.dumps(r, ensure_ascii=False)}\n"
        except Exception:
            rubric_str = ""

    mode_label = "Judgment" if mode == "judgment" else "Steering"

    user = (
        f"{demo_str}{rubric_str}"
        f"Evaluation focus:\n"
        f"- Evaluate ONLY the {mode_label} below; the conversation and post are context for verification.\n"
        f"- Grade strictly on the rubric and demonstrations (when present).\n\n"
        f"{post_block}Conversation (truncated):\n{convo}\n\n"
        f"{excluded_summary}"
        f"{mode_label} under review:\n{mediation_text}\n\n"
    )

    # Optional: reinforce strict JSON rules at end of user content to improve instruction following
    try:
        if (os.environ.get("QWEN_JUDGE_APPEND_RULES_TO_USER", "").strip().lower() in ("1", "true", "yes")):
            user += (
                "Final instruction:\n"
                f"- Evaluate ONLY the {mode_label} under review; use the post/thread ONLY as reference context to verify claims, relevance, and balance.\n"
                "- Grade strictly against the rubric and demonstrations (when provided).\n"
                "- Output a plain JSON object ONLY (no markdown/code fences/prose). Output must start with '{' and end with '}'.\n"
                "- Keys must be exactly: quality, fairness, effectiveness, neutrality, overall_score.\n"
                '- Each metric must be an object: {"score": 1-5, "rationale": "..."}.\n'
                "- Scores must be integers 1..5 (no floats). overall_score must be the mean of the four integer scores, rounded to 2 decimals.\n"
                "- Tie each rationale explicitly to the Judgment/Steering content (judgment: verdict/rationale/key_issues/recommended_action; steering: emotion_acknowledgment/common_ground/reframe/de_escalation_steps/model_message/closing_encouragement), and cite conversation/post only as evidence.\n"
                "- When rubrics or demos are provided, name at least one relevant rubric criterion and/or demonstration example ID that informed each score.\n"
                "- Do NOT output flattened fields (e.g., quality: 4) or *_rationale/*_score keys. Do NOT copy or quote input content.\n"
            )
    except Exception:
        pass

    return [
        {"role": "system", "content": JUDGE_SYSTEM_PROMPT},
        {"role": "user", "content": user},
    ]
