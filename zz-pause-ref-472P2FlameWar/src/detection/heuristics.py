from __future__ import annotations
from typing import Dict, Any, Iterable, List
import re

# Heuristic-based detector for flame-y language.
# Counts toxic/insult signals with light de-duplication to avoid double-counting phrases and tokens.

# Optional runtime settings (safe defaults if settings unavailable)
try:  # avoid import cycles where tests stub parts of settings
    from ..config.settings import settings as _settings
except Exception:  # pragma: no cover
    _settings = None

HEUR_TARGETED_THRESHOLD = float(getattr(_settings, "HEURISTIC_TARGETED_THRESHOLD", 1.0/3.0))
HEUR_LENGTH_WEIGHT = float(getattr(_settings, "HEURISTIC_LENGTH_WEIGHT", 0.05))
HEUR_SUSTAINED_COEFF = float(getattr(_settings, "HEURISTIC_SUSTAINED_COEFF", 0.12))
HEUR_SUSTAINED_CAP = float(getattr(_settings, "HEURISTIC_SUSTAINED_CAP", 0.25))
HEUR_TARGETED_COEFF = float(getattr(_settings, "HEURISTIC_TARGETED_COEFF", 0.10))
HEUR_TARGETED_CAP = float(getattr(_settings, "HEURISTIC_TARGETED_CAP", 0.30))

TOXIC_LEXICON = {
    # core
    "idiot", "stupid", "dumb", "trash", "garbage", "nonsense", "pathetic", "clown",
    "loser", "moron", "ignorant", "useless", "worthless", "terrible", "awful",
    "horrible", "disaster", "mess", "failure", "joke", "fraud", "delusional",
    "embarrassing", "ridiculous", "wreck",
    # expanded
    "idiotic", "clueless", "incompetent", "inane", "braindead", "toxic",
}

TARGETED_OBJECTS = {
    "idea", "plan", "code", "logic", "implementation", "work",
    "pull request", "pr", "requirements",
}

SECOND_PERSON_TOKENS = {"you", "you're", "youre", "your", "ur"}
NEGATIVE_CORE = TOXIC_LEXICON | {"train", "wreck", "garbage", "trash"}

TOKENIZER = re.compile(r"[A-Za-z']+")


def _normalize_tokens(tokens: Iterable[str]) -> List[str]:
    normalized: List[str] = []
    for token in tokens:
        t = token.lower()
        if t == "youre":
            normalized.append("you're")
        else:
            normalized.append(t)
    return normalized


def _phrase_variants() -> List[str]:
    variants = []
    insult_terms = TOXIC_LEXICON | {"train wreck", "hot mess", "dumpster fire"}
    for term in insult_terms:
        variants.append(term)
        variants.append(term.replace(' ', '-'))
        variants.append(f"you're {term}")
        variants.append(f"you're {term.replace(' ', '-')}")
        variants.append(f"you are {term}")
        variants.append(f"you are {term.replace(' ', '-')}")
        variants.append(f"you're a {term}")
        variants.append(f"you're a {term.replace(' ', '-')}")
        variants.append(f"you are a {term}")
        variants.append(f"you are a {term.replace(' ', '-')}")
        variants.append(f"you're an {term}")
        variants.append(f"you're an {term.replace(' ', '-')}")
        variants.append(f"you are an {term}")
        variants.append(f"you are an {term.replace(' ', '-')}")
    for obj in TARGETED_OBJECTS:
        for term in insult_terms:
            variants.append(f"your {obj} is {term}")
            variants.append(f"your {obj} is a {term}")
            variants.append(f"your {obj} is an {term}")
    variants.extend(["shut up", "screw you", "go away", "go to hell"])
    return sorted({v.replace("  ", " ").strip() for v in variants})


TARGETED_PHRASES = _phrase_variants()


def _count_phrase_hits(text_lower: str) -> int:
    hits = 0
    for phrase in TARGETED_PHRASES:
        if phrase and phrase in text_lower:
            hits += 1
    return hits


def _count_second_person_attacks(tokens: List[str]) -> int:
    hits = 0
    for idx, token in enumerate(tokens):
        if token not in SECOND_PERSON_TOKENS:
            continue
        window = tokens[idx + 1 : idx + 5]
        if any(w in NEGATIVE_CORE for w in window):
            hits += 1
    return hits


def score_text(text: str) -> float:
    if not text:
        return 0.0
    tokens = _normalize_tokens(TOKENIZER.findall(text))
    # Token-level hits
    token_hits = sum(1 for t in tokens if t in TOXIC_LEXICON)
    # Multi-word + targeted insults
    low = " ".join(tokens)
    phrase_hits = _count_phrase_hits(low)
    second_hits = _count_second_person_attacks(tokens)
    # De-duplicate: do not double-count tokens and phrases; take the stronger of the two
    core_hits = max(token_hits, phrase_hits)
    hits = core_hits + second_hits
    # Score ramp: min(1, hits/3) — phrases and single insults count but keep scale conservative
    return min(1.0, hits / 3.0)


def detect_thread(thread: Dict[str, Any]) -> Dict[str, Any]:
    comments = thread.get("comments", [])
    agg = 0.0
    max_c = 0.0
    per_scores: List[float] = []
    progressive_scores: List[float] = []
    targeted_comments = 0
    targeted_pairs = 0
    previous_targeted = False

    # Track prefix aggregates for progressive scoring
    agg_prefix = 0.0
    targeted_comments_prefix = 0
    targeted_pairs_prefix = 0
    prev_targeted_prefix = False

    for idx, c in enumerate(comments):
        text = str(c.get("text", ""))
        s = score_text(text)
        s_rounded = round(s, 3)
        per_scores.append(s_rounded)

        # Global aggregates
        agg += s
        max_c = max(max_c, s)
        is_targeted = s >= HEUR_TARGETED_THRESHOLD
        if is_targeted:
            targeted_comments += 1
            if previous_targeted:
                targeted_pairs += 1
        previous_targeted = is_targeted

        # Prefix aggregates for progressive score at position idx
        agg_prefix += s
        if is_targeted:
            targeted_comments_prefix += 1
            if prev_targeted_prefix:
                targeted_pairs_prefix += 1
        prev_targeted_prefix = is_targeted

        k = idx + 1
        len_factor_k = min(1.0, max(0.0, (k - 3) / 5.0))
        max_k = max(per_scores[:k]) if per_scores else 0.0
        avg_k = (agg_prefix / max(1, k))
        base_k = 0.6 * max_k + 0.3 * avg_k + HEUR_LENGTH_WEIGHT * len_factor_k
        sustained_k = min(HEUR_SUSTAINED_CAP, HEUR_SUSTAINED_COEFF * targeted_pairs_prefix)
        targeted_k = min(HEUR_TARGETED_CAP, HEUR_TARGETED_COEFF * targeted_comments_prefix)
        score_k = min(1.0, base_k + sustained_k + targeted_k)
        progressive_scores.append(round(score_k, 3))

    # Final/global score using full aggregates
    length_factor = min(1.0, max(0.0, (len(comments) - 3) / 5.0))
    base_score = 0.6 * max_c + 0.3 * (agg / max(1, len(comments))) + HEUR_LENGTH_WEIGHT * length_factor
    sustained_boost = min(HEUR_SUSTAINED_CAP, HEUR_SUSTAINED_COEFF * targeted_pairs)
    targeted_boost = min(HEUR_TARGETED_CAP, HEUR_TARGETED_COEFF * targeted_comments)
    score = min(1.0, base_score + sustained_boost + targeted_boost)

    return {
        "is_flame_war": score >= 0.5,
        "score": round(score, 3),
        "signals": {
            "max_comment": round(max_c, 3),
            "avg": round(agg / max(1, len(comments)), 3),
            "len_factor": round(length_factor, 3),
            "per_comment_scores": per_scores,
            "progressive_scores": progressive_scores,
            "targeted_comments": targeted_comments,
            "targeted_pairs": targeted_pairs,
        },
    }
